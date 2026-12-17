import { prisma } from "../config/prisma";

const COLOMBO_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_RANGE_DAYS = 366;

export type DailyProfitCostSource = "PURCHASE_AVG_TO_DATE" | "CURRENT_PURCHASE_PRICE_ASSUMED";

export type DailyProfitPartRow = {
  date: string;
  source: "DIRECT_SALE" | "REPAIR_JOB";
  reference: string;
  partCode: string;
  partName: string;
  condition: "BRAND_NEW" | "RECONDITIONED";
  quantity: number;
  sellingPrice: number;
  costPrice: number;
  totalSellingValue: number;
  totalCostValue: number;
  profit: number;
  costSource: DailyProfitCostSource;
};

export type DailyProfitRepairChargeRow = {
  date: string;
  jobId: string;
  invoiceCode: string;
  customer: string;
  vehicle: string;
  labourCharges: number;
  otherRepairCharges: number;
  totalRepairCharges: number;
};

export type DailyProfitExpenseRow = {
  date: string;
  expenseId: string;
  category: string;
  description: string;
  amount: number;
  status: string;
};

export type DailyProfitDayRow = {
  date: string;
  partProfit: number;
  repairCharges: number;
  expenses: number;
  netDailyProfit: number;
};

export type DailyProfitPayload = {
  from: string;
  to: string;
  generatedAt: string;
  basis: {
    partProfit: string;
    repairCharges: string;
    expenses: string;
    cost: string;
    note: string;
  };
  summary: {
    totalPartProfit: number;
    totalRepairCharges: number;
    totalExpenses: number;
    netDailyProfit: number;
    sparePartsSellingValue: number;
    sparePartsCostValue: number;
    totalLabourCharges: number;
    totalOtherRepairCharges: number;
    totalDiscountApplied: number;
    costFallbackCount: number;
  };
  partRows: DailyProfitPartRow[];
  repairChargeRows: DailyProfitRepairChargeRow[];
  expenseRows: DailyProfitExpenseRow[];
  dailyRows: DailyProfitDayRow[];
};

function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function money(value: unknown): number {
  const n = Number(value ?? 0);
  return Number.isFinite(n) ? n : 0;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** Converts any Date to a Sri Lanka (`Asia/Colombo`) business date key. */
export function toColomboDateKey(value: Date | string | number | null | undefined): string {
  if (value === null || value === undefined || value === "") return "";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const shifted = new Date(date.getTime() + COLOMBO_OFFSET_MS);
  const year = shifted.getUTCFullYear();
  const month = String(shifted.getUTCMonth() + 1).padStart(2, "0");
  const day = String(shifted.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/** Parses `YYYY-MM-DD` as the start of that business day in Sri Lanka (for DateTime columns). */
function parseDateOnly(value: unknown): Date | null {
  if (typeof value !== "string") return null;
  const text = value.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const instant = Date.UTC(year, month - 1, day) - COLOMBO_OFFSET_MS;
  const check = new Date(instant + COLOMBO_OFFSET_MS);
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null;
  }
  return new Date(instant);
}

/**
 * Parses `YYYY-MM-DD` as a UTC-midnight Date for `@db.Date` column filters.
 * DATE columns store calendar dates (no time); filtering them with
 * Colombo-offset timestamps binds the wrong calendar day.
 */
function parseDateOnlyUtc(value: unknown): Date | null {
  if (typeof value !== "string") return null;
  const text = value.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const d = new Date(Date.UTC(year, month - 1, day));
  if (d.getUTCFullYear() !== year || d.getUTCMonth() !== month - 1 || d.getUTCDate() !== day) return null;
  return d;
}

function startOfColomboDay(from: Date = new Date()): Date {
  return parseDateOnly(toColomboDateKey(from)) ?? from;
}

function inRange(key: string, fromKey: string, toKey: string): boolean {
  return Boolean(key) && key >= fromKey && key <= toKey;
}

export function resolveDailyProfitRange(fromInput?: unknown, toInput?: unknown) {
  const todayKey = toColomboDateKey(startOfColomboDay());
  const fromParsed = parseDateOnly(fromInput);
  const toParsed = parseDateOnly(toInput);

  // Default to today. A single supplied boundary means a single business day.
  const singleKey = toParsed ? toColomboDateKey(toParsed) : fromParsed ? toColomboDateKey(fromParsed) : todayKey;
  let fromKey = fromParsed ? toColomboDateKey(fromParsed) : singleKey;
  let toKey = toParsed ? toColomboDateKey(toParsed) : singleKey;
  if (fromKey > toKey) {
    const swap = fromKey;
    fromKey = toKey;
    toKey = swap;
  }

  const fromDate = parseDateOnly(fromKey)!;
  const toDate = parseDateOnly(toKey)!;
  const days = Math.floor((toDate.getTime() - fromDate.getTime()) / DAY_MS) + 1;
  if (days > MAX_RANGE_DAYS) {
    throw new Error(`Please select a date range of ${MAX_RANGE_DAYS} days or fewer.`);
  }

  return {
    fromKey,
    toKey,
    fromDate,
    // Exclusive upper bound: start of the business day after `toKey`.
    toExclusive: new Date(toDate.getTime() + DAY_MS),
    days,
    todayKey,
  };
}

type PurchaseLot = { dateKey: string; unitCost: number; quantity: number };

/**
 * Cost is recovered from received purchase items, not from invoice lines
 * (which store selling prices only). A weighted average of purchase lots
 * received on or before the transaction date is used because the schema does
 * not store a per-unit cost on sale/issue lines. If no historical purchase
 * exists, the part's current purchase price is used and explicitly flagged as
 * an assumption rather than presenting it as actual historical cost.
 */
function buildCostResolver(purchases: any[]) {
  const byCondition = new Map<string, PurchaseLot[]>();
  const byPart = new Map<string, PurchaseLot[]>();

  for (const purchase of purchases ?? []) {
    if (String(purchase.purchase_status ?? "").toUpperCase() !== "RECEIVED") continue;
    const dateKey = toColomboDateKey(purchase.purchase_date);
    for (const item of purchase.purchase_items ?? []) {
      const quantity = Number(item.quantity ?? 0);
      if (!Number.isFinite(quantity) || quantity <= 0) continue;
      const lot: PurchaseLot = { dateKey, unitCost: money(item.unit_cost), quantity };
      const partKey = String(item.part_id);
      const conditionKey = `${partKey}:${String(item.condition_type ?? "BRAND_NEW")}`;

      byCondition.set(conditionKey, [...(byCondition.get(conditionKey) ?? []), lot]);
      byPart.set(partKey, [...(byPart.get(partKey) ?? []), lot]);
    }
  }

  for (const lots of byCondition.values()) lots.sort((a, b) => a.dateKey.localeCompare(b.dateKey));
  for (const lots of byPart.values()) lots.sort((a, b) => a.dateKey.localeCompare(b.dateKey));

  const averageAsOf = (lots: PurchaseLot[] | undefined, asOfDateKey: string): number | null => {
    if (!lots?.length) return null;
    let totalCost = 0;
    let totalQuantity = 0;
    for (const lot of lots) {
      if (lot.dateKey > asOfDateKey) break;
      totalCost += lot.unitCost * lot.quantity;
      totalQuantity += lot.quantity;
    }
    if (totalQuantity <= 0) return null;
    return round2(totalCost / totalQuantity);
  };

  return function resolveCost(
    partId: any,
    condition: string,
    asOfDateKey: string,
    currentPurchasePrice: unknown,
  ): { cost: number; source: DailyProfitCostSource } {
    const partKey = String(partId);
    const conditionKey = `${partKey}:${condition}`;
    const historical =
      averageAsOf(byCondition.get(conditionKey), asOfDateKey) ??
      averageAsOf(byPart.get(partKey), asOfDateKey);
    if (historical !== null) {
      return { cost: historical, source: "PURCHASE_AVG_TO_DATE" };
    }
    return { cost: round2(money(currentPurchasePrice)), source: "CURRENT_PURCHASE_PRICE_ASSUMED" };
  };
}

export type DailyProfitOptions = { from?: unknown; to?: unknown };

export async function getDailyProfitReport(options: DailyProfitOptions = {}): Promise<DailyProfitPayload> {
  const { fromKey, toKey, fromDate, toExclusive, days } = resolveDailyProfitRange(options.from, options.to);

  const [sales, repairJobs, expenses, purchases, repairIssueMovements, repairReturnMovements] = await Promise.all([
    prisma.sales.findMany({
      where: { sale_status: "COMPLETED" },
      select: {
        id: true,
        sale_code: true,
        sale_date: true,
        subtotal: true,
        total_amount: true,
        sale_items: {
          select: {
            part_id: true,
            condition_type: true,
            quantity: true,
            unit_price: true,
            parts: { select: { part_code: true, part_name: true, purchase_price: true } },
          },
        },
        invoices: { select: { invoice_status: true } },
      },
      orderBy: { sale_date: "asc" },
    }),
    prisma.repair_jobs.findMany({
      where: { job_status: { not: "CANCELLED" } },
      select: {
        id: true,
        job_code: true,
        vehicle_number: true,
        customers: { select: { full_name: true } },
        vehicles: { select: { registration_number: true } },
        repair_job_parts: {
          where: { stock_status: { in: ["REQUESTED", "ISSUED", "RETURNED"] } },
          select: {
            id: true,
            part_id: true,
            condition_type: true,
            quantity: true,
            unit_price: true,
            stock_status: true,
            created_at: true,
            parts: { select: { part_code: true, part_name: true, purchase_price: true } },
          },
        },
        invoices: {
          where: { invoice_status: { not: "CANCELLED" } },
          select: {
            invoice_code: true,
            invoice_date: true,
            invoice_status: true,
            subtotal: true,
            discount: true,
            additional_charges: true,
            invoice_items: {
              select: { item_type: true, part_id: true, quantity: true, unit_price: true, subtotal: true },
            },
          },
          orderBy: { id: "asc" },
        },
      },
      orderBy: { created_at: "asc" },
    }),
    prisma.expenses.findMany({
      where: {
        // expense_date is a DATE column (no time). Use UTC-midnight bounds so the
        // calendar date matches the stored business date (avoids off-by-one).
        expense_date: {
          gte: parseDateOnlyUtc(fromKey)!,
          lt: new Date(parseDateOnlyUtc(toKey)!.getTime() + DAY_MS),
        },
        expense_status: { notIn: ["CANCELLED", "VOIDED"] },
      },
      select: {
        expense_code: true,
        expense_date: true,
        description: true,
        amount: true,
        expense_status: true,
        expense_categories: { select: { category_name: true } },
      },
      orderBy: [{ expense_date: "asc" }, { id: "asc" }],
    }),
    prisma.purchases.findMany({
      where: { purchase_status: "RECEIVED" },
      select: {
        purchase_date: true,
        purchase_status: true,
        purchase_items: {
          select: { part_id: true, condition_type: true, quantity: true, unit_cost: true },
        },
      },
      orderBy: { purchase_date: "asc" },
    }),
    prisma.stock_movements.findMany({
      where: {
        movement_type: "REPAIR_ISSUE",
        reference_type: { in: ["REPAIR_JOB_PART", "REPAIR_JOB"] },
      },
      select: { reference_id: true, reference_type: true, part_id: true, condition_type: true, created_at: true },
      orderBy: { created_at: "desc" },
    }),
    prisma.stock_movements.findMany({
      where: {
        movement_type: "REPAIR_RETURN",
        reference_type: "REPAIR_JOB_PART_RETURN",
      },
      select: { reference_id: true, created_at: true },
      orderBy: { created_at: "desc" },
    }),
  ]);

  const resolveCost = buildCostResolver(purchases);
  // Issue date is used as the business-date anchor for repair-part profit.
  // Prefer the line-specific movement (reference_type=REPAIR_JOB_PART), then
  // fall back to a job-level REPAIR_ISSUE movement for the same part/condition.
  const issueDateByLine = new Map<string, Date>();
  const issueDateByJobPart = new Map<string, Date>();
  for (const movement of repairIssueMovements) {
    if (!movement.reference_id) continue;
    if (movement.reference_type === "REPAIR_JOB_PART") {
      const key = String(movement.reference_id);
      if (!issueDateByLine.has(key)) issueDateByLine.set(key, movement.created_at);
    } else if (movement.reference_type === "REPAIR_JOB") {
      const key = `${String(movement.reference_id)}:${String(movement.part_id)}:${String(movement.condition_type)}`;
      if (!issueDateByJobPart.has(key)) issueDateByJobPart.set(key, movement.created_at);
    }
  }

  const partRows: DailyProfitPartRow[] = [];
  const repairChargeRows: DailyProfitRepairChargeRow[] = [];
  const expenseRows: DailyProfitExpenseRow[] = [];
  let totalDiscountApplied = 0;

  // Direct spare-parts sales. `sales`/`sale_items` are the stock-consuming
  // source of truth; direct-sale invoices merely mirror these lines, so using
  // both would double-count the same parts.
  for (const sale of sales) {
    if ((sale.invoices ?? []).some((invoice) => invoice.invoice_status === "CANCELLED")) continue;
    const dateKey = toColomboDateKey(sale.sale_date);
    if (!inRange(dateKey, fromKey, toKey)) continue;

    const subtotal = money(sale.subtotal);
    const total = money(sale.total_amount);
    const netFactor = subtotal > 0 ? clamp(total / subtotal, 0, 1) : 1;

    for (const item of sale.sale_items ?? []) {
      const quantity = Number(item.quantity ?? 0);
      if (!Number.isFinite(quantity) || quantity === 0) continue;
      const condition = (String(item.condition_type ?? "BRAND_NEW").toUpperCase() === "RECONDITIONED"
        ? "RECONDITIONED"
        : "BRAND_NEW") as "BRAND_NEW" | "RECONDITIONED";
      const cost = resolveCost(item.part_id, condition, dateKey, item.parts?.purchase_price);
      const grossSelling = round2(quantity * money(item.unit_price));
      const selling = round2(grossSelling * netFactor);
      const totalCost = round2(quantity * cost.cost);
      totalDiscountApplied = round2(totalDiscountApplied + (grossSelling - selling));
      partRows.push({
        date: dateKey,
        source: "DIRECT_SALE",
        reference: sale.sale_code,
        partCode: item.parts?.part_code ?? "",
        partName: item.parts?.part_name ?? "Unknown part",
        condition,
        quantity,
        sellingPrice: round2(money(item.unit_price) * netFactor),
        costPrice: cost.cost,
        totalSellingValue: selling,
        totalCostValue: totalCost,
        profit: round2(selling - totalCost),
        costSource: cost.source,
      });
    }
  }

  // Repair-job parts: profit is recognized when a part is ADDED/SAVED to a
  // repair job (REQUESTED or ISSUED), using the line's creation date as the
  // business-date anchor. The same DB line is never counted twice when its
  // status later changes from REQUESTED to ISSUED (same row/id, same created_at).
  // If a REQUESTED part is removed/cancelled before issue, its line is deleted
  // so it naturally drops out of the report.
  // If an ISSUED part is returned:
  //  - partial return: the ISSUED line's quantity is reduced in place (so net
  //    profit remains correct on the original add date) and a NEW RETURNED line
  //    is created for the returned qty. We skip that split RETURNED line to
  //    avoid double-reversal (net already correct).
  //  - full return: the existing line becomes RETURNED (same id/created_at). We
  //    reverse its profit on the actual return movement date when available.
  // Cancelled jobs are excluded. PART invoice items are deliberately ignored.
  const returnDateByLine = new Map<string, Date>();
  for (const movement of repairReturnMovements ?? []) {
    if (!movement.reference_id) continue;
    const key = String(movement.reference_id);
    if (!returnDateByLine.has(key)) returnDateByLine.set(key, movement.created_at);
  }

  for (const job of repairJobs) {
    const invoices = (job.invoices ?? []).filter((invoice) => invoice.invoice_status !== "CANCELLED");
    const primaryInvoice = invoices[0] ?? null;
    const invoiceFactor = primaryInvoice && money(primaryInvoice.subtotal) > 0
      ? clamp(1 - money(primaryInvoice.discount) / money(primaryInvoice.subtotal), 0, 1)
      : 1;

    for (const line of job.repair_job_parts ?? []) {
      const status = String(line.stock_status ?? "REQUESTED").toUpperCase();

      if (status === "RETURNED") {
        // Split artifact from a partial return: a NEW RETURNED row was created
        // for the returned qty while the original row stayed ISSUED (qty reduced).
        // The reduced ISSUED row already reflects net sold qty/profit on the
        // original add date, so skip this artifact to avoid double-reversal.
        // Artifact marker: no REPAIR_RETURN stock movement references this row id
        // (the movement references the original ISSUED line id).
        const hasReturnMovement = returnDateByLine.has(String(line.id));
        if (!hasReturnMovement) continue;

        // Full return (or final return of a previously-reduced line): the line
        // itself was marked RETURNED and has a return movement. Emit TWO entries:
        //  (1) +profit on the original add date (profit was recognized when added)
        //  (2) -profit on the return date (reversal/adjustment on return)
        // Net across all time = 0. This preserves the add-date recognition and
        // shows the return adjustment on the correct return date.
        const rawQty = Number(line.quantity ?? 0);
        if (!Number.isFinite(rawQty) || rawQty === 0) continue;
        const condition = (String(line.condition_type ?? "BRAND_NEW").toUpperCase() === "RECONDITIONED"
          ? "RECONDITIONED"
          : "BRAND_NEW") as "BRAND_NEW" | "RECONDITIONED";

        const addDateKey = toColomboDateKey(line.created_at);
        if (inRange(addDateKey, fromKey, toKey)) {
          const addQty = Math.abs(rawQty);
          const addCost = resolveCost(line.part_id, condition, addDateKey, line.parts?.purchase_price);
          const addGross = round2(addQty * money(line.unit_price));
          const addSelling = round2(addGross * invoiceFactor);
          const addCostTotal = round2(addQty * addCost.cost);
          totalDiscountApplied = round2(totalDiscountApplied + (addGross - addSelling));
          partRows.push({
            date: addDateKey,
            source: "REPAIR_JOB",
            reference: job.job_code,
            partCode: line.parts?.part_code ?? "",
            partName: line.parts?.part_name ?? "Unknown part",
            condition,
            quantity: addQty,
            sellingPrice: round2(money(line.unit_price) * invoiceFactor),
            costPrice: addCost.cost,
            totalSellingValue: addSelling,
            totalCostValue: addCostTotal,
            profit: round2(addSelling - addCostTotal),
            costSource: addCost.source,
          });
        }

        const returnAt = returnDateByLine.get(String(line.id)) ?? line.created_at;
        const returnDateKey = toColomboDateKey(returnAt);
        if (inRange(returnDateKey, fromKey, toKey)) {
          const retQty = -Math.abs(rawQty);
          const retCost = resolveCost(line.part_id, condition, returnDateKey, line.parts?.purchase_price);
          const retGross = round2(retQty * money(line.unit_price));
          const retSelling = round2(retGross * invoiceFactor);
          const retCostTotal = round2(retQty * retCost.cost);
          totalDiscountApplied = round2(totalDiscountApplied + (retGross - retSelling));
          partRows.push({
            date: returnDateKey,
            source: "REPAIR_JOB",
            reference: job.job_code,
            partCode: line.parts?.part_code ?? "",
            partName: line.parts?.part_name ?? "Unknown part",
            condition,
            quantity: retQty,
            sellingPrice: round2(money(line.unit_price) * invoiceFactor),
            costPrice: retCost.cost,
            totalSellingValue: retSelling,
            totalCostValue: retCostTotal,
            profit: round2(retSelling - retCostTotal),
            costSource: retCost.source,
          });
        }
        continue;
      }

      // REQUESTED or ISSUED: count profit on the date the part was added/saved.
      // (Same DB row keeps created_at when status changes REQUESTED -> ISSUED.)
      const dateKey = toColomboDateKey(line.created_at);
      if (!inRange(dateKey, fromKey, toKey)) continue;
      const rawQty = Number(line.quantity ?? 0);
      if (!Number.isFinite(rawQty) || rawQty === 0) continue;
      const quantity = Math.abs(rawQty);
      const condition = (String(line.condition_type ?? "BRAND_NEW").toUpperCase() === "RECONDITIONED"
        ? "RECONDITIONED"
        : "BRAND_NEW") as "BRAND_NEW" | "RECONDITIONED";
      const cost = resolveCost(line.part_id, condition, dateKey, line.parts?.purchase_price);
      const grossSelling = round2(quantity * money(line.unit_price));
      const selling = round2(grossSelling * invoiceFactor);
      const totalCost = round2(quantity * cost.cost);
      totalDiscountApplied = round2(totalDiscountApplied + (grossSelling - selling));
      partRows.push({
        date: dateKey,
        source: "REPAIR_JOB",
        reference: job.job_code,
        partCode: line.parts?.part_code ?? "",
        partName: line.parts?.part_name ?? "Unknown part",
        condition,
        quantity,
        sellingPrice: round2(money(line.unit_price) * invoiceFactor),
        costPrice: cost.cost,
        totalSellingValue: selling,
        totalCostValue: totalCost,
        profit: round2(selling - totalCost),
        costSource: cost.source,
      });
    }

    // Repair charges are billed labour/service/other items only. PART items are
    // excluded so part cost is not subtracted twice. Invoice discounts are
    // prorated across eligible part and charge lines; additional charges are
    // added after discount and belong to "other repair charges".
    for (const invoice of invoices) {
      const dateKey = toColomboDateKey(invoice.invoice_date);
      if (!inRange(dateKey, fromKey, toKey)) continue;

      const factor = money(invoice.subtotal) > 0
        ? clamp(1 - money(invoice.discount) / money(invoice.subtotal), 0, 1)
        : 1;
      const items = invoice.invoice_items ?? [];
      const labourGross = round2(
        items.filter((item) => item.item_type === "LABOUR").reduce((sum, item) => sum + money(item.subtotal), 0),
      );
      const otherGross = round2(
        items
          .filter((item) => item.item_type === "SERVICE" || item.item_type === "OTHER")
          .reduce((sum, item) => sum + money(item.subtotal), 0),
      );
      const additional = round2(money(invoice.additional_charges));
      const labourCharges = round2(labourGross * factor);
      const otherRepairCharges = round2(otherGross * factor + additional);
      const totalRepairCharges = round2(labourCharges + otherRepairCharges);
      if (totalRepairCharges === 0) continue;

      repairChargeRows.push({
        date: dateKey,
        jobId: job.job_code,
        invoiceCode: invoice.invoice_code,
        customer: job.customers?.full_name ?? "Walk-in Customer",
        vehicle: job.vehicle_number ?? job.vehicles?.registration_number ?? "",
        labourCharges,
        otherRepairCharges,
        totalRepairCharges,
      });
    }
  }

  // Expenses come only from the Expenses module. Supplier purchases are not
  // expenses here: their cost is already reflected in part cost/profit.
  for (const expense of expenses) {
    const dateKey = toColomboDateKey(expense.expense_date);
    if (!inRange(dateKey, fromKey, toKey)) continue;
    expenseRows.push({
      date: dateKey,
      expenseId: expense.expense_code,
      category: expense.expense_categories?.category_name ?? "",
      description: expense.description ?? "",
      amount: round2(money(expense.amount)),
      status: String(expense.expense_status ?? "PAID").toUpperCase(),
    });
  }

  const dayMap = new Map<string, DailyProfitDayRow>();
  const ensureDay = (date: string): DailyProfitDayRow => {
    let row = dayMap.get(date);
    if (!row) {
      row = { date, partProfit: 0, repairCharges: 0, expenses: 0, netDailyProfit: 0 };
      dayMap.set(date, row);
    }
    return row;
  };
  for (const row of partRows) {
    const day = ensureDay(row.date);
    day.partProfit = round2(day.partProfit + row.profit);
  }
  for (const row of repairChargeRows) ensureDay(row.date).repairCharges = round2(ensureDay(row.date).repairCharges + row.totalRepairCharges);
  for (const row of expenseRows) ensureDay(row.date).expenses = round2(ensureDay(row.date).expenses + row.amount);
  for (const day of dayMap.values()) {
    day.netDailyProfit = round2(day.partProfit + day.repairCharges - day.expenses);
  }

  const dailyRows: DailyProfitDayRow[] = [];
  for (let index = 0; index < days; index += 1) {
    const key = toColomboDateKey(new Date(fromDate.getTime() + index * DAY_MS));
    dailyRows.push(
      dayMap.get(key) ?? { date: key, partProfit: 0, repairCharges: 0, expenses: 0, netDailyProfit: 0 },
    );
  }

  const sparePartsSellingValue = round2(partRows.reduce((sum, row) => sum + row.totalSellingValue, 0));
  const sparePartsCostValue = round2(partRows.reduce((sum, row) => sum + row.totalCostValue, 0));
  const totalPartProfit = round2(partRows.reduce((sum, row) => sum + row.profit, 0));
  const totalLabourCharges = round2(repairChargeRows.reduce((sum, row) => sum + row.labourCharges, 0));
  const totalOtherRepairCharges = round2(repairChargeRows.reduce((sum, row) => sum + row.otherRepairCharges, 0));
  const totalRepairCharges = round2(repairChargeRows.reduce((sum, row) => sum + row.totalRepairCharges, 0));
  const totalExpenses = round2(expenseRows.reduce((sum, row) => sum + row.amount, 0));
  const costFallbackCount = partRows.filter((row) => row.costSource === "CURRENT_PURCHASE_PRICE_ASSUMED").length;

  partRows.sort((a, b) => (a.date === b.date ? a.reference.localeCompare(b.reference) : b.date.localeCompare(a.date)));
  repairChargeRows.sort((a, b) => (a.date === b.date ? a.invoiceCode.localeCompare(b.invoiceCode) : b.date.localeCompare(a.date)));
  expenseRows.sort((a, b) => (a.date === b.date ? a.expenseId.localeCompare(b.expenseId) : b.date.localeCompare(a.date)));

  return {
    from: fromKey,
    to: toKey,
    generatedAt: new Date().toISOString(),
    basis: {
      partProfit:
        "Part Profit = Qty × (actual unit selling price − historical unit cost). Direct sales use COMPLETED sales/sale_items (sale date); repair parts use ISSUED repair_job_parts (stock-issue date). REQUESTED, RETURNED and cancelled records are excluded. Direct-sale invoices and repair PART invoice lines are not counted again because they mirror these source lines.",
      repairCharges:
        "Repair charges are invoiced LABOUR + SERVICE/OTHER items plus invoice additional charges, with invoice discounts prorated across eligible lines. PART invoice items are excluded so part cost is not subtracted twice. Cancelled invoices/jobs are excluded.",
      expenses:
        "Daily expenses are recorded Expenses-module entries by business date. Cancelled/voided entries are excluded. Supplier purchases are never treated as daily expenses because their cost is already in part cost.",
      cost:
        "Historical unit cost is the quantity-weighted average of RECEIVED purchase items for the same part and condition on or before the transaction date. When no such purchase history exists, the part's current purchase price is used and flagged as an assumption.",
      note:
        "Profit is accrual-based: cash receipts, credit balances and payment refunds do not change profit. All dates are Asia/Colombo business dates. No records are created or modified by this report.",
    },
    summary: {
      totalPartProfit,
      totalRepairCharges,
      totalExpenses,
      netDailyProfit: round2(totalPartProfit + totalRepairCharges - totalExpenses),
      sparePartsSellingValue,
      sparePartsCostValue,
      totalLabourCharges,
      totalOtherRepairCharges,
      totalDiscountApplied,
      costFallbackCount,
    },
    partRows,
    repairChargeRows,
    expenseRows,
    dailyRows,
  };
}
