import type { RequestHandler } from "express";
import {
  emptyTables,
  getReport,
  type ReportPayload,
  type ReportVisibility,
} from "../services/report.service";
import { getReportHub, getReportDetail, normaliseKind } from "../services/reportDetail.service";
import { normalisePeriod } from "../services/report.service";
import { getDailyProfitReport } from "../services/dailyProfit.service";

type AuthUser = {
  id: string;
  roles?: string[];
  permissions?: string[];
};

function canSee(user: AuthUser, permissionKey: string): boolean {
  if ((user.roles ?? []).includes("Administrator")) return true;
  return (user.permissions ?? []).includes(permissionKey);
}

/**
 * Returns every report block (summary, trend, charts and the six detail
 * tables) for the requested period in a single request.
 *
 * The route already requires `reports.view`. Individual blocks are then limited
 * to the modules the signed-in user can actually see, so a Storekeeper gets
 * inventory/purchase reporting without customer sales or expense detail. The
 * `visibility` flags tell the screen which cards and tabs to hide.
 */
export const getReportHandler: RequestHandler = async (req, res) => {
  try {
    const user = (res.locals.authUser as AuthUser | undefined) ?? {
      id: "",
      roles: [],
      permissions: [],
    };

    const data = await getReport(req.query.range, req.query.from, req.query.to);

    const visibility: ReportVisibility = {
      // Aggregate revenue is part of the reporting module itself (the dashboard
      // shows it to the same audience); itemised sales need the Sales module.
      revenue: canSee(user, "sales.view") || canSee(user, "reports.view"),
      sales: canSee(user, "sales.view"),
      repairs: canSee(user, "repairs.view"),
      inventory: canSee(user, "inventory.view"),
      purchases: canSee(user, "purchases.view"),
      payments: canSee(user, "payments.view") || canSee(user, "sales.view"),
      expenses: canSee(user, "expenses.view"),
    };

    const tables = emptyTables();
    if (visibility.sales) tables.sales = data.tables.sales;
    if (visibility.repairs) tables.repairs = data.tables.repairs;
    if (visibility.inventory) tables.inventory = data.tables.inventory;
    if (visibility.purchases) tables.purchases = data.tables.purchases;
    if (visibility.payments) tables.payments = data.tables.payments;
    if (visibility.expenses) tables.expenses = data.tables.expenses;

    const payload: ReportPayload = {
      ...data,
      summary: {
        ...data.summary,
        ...(visibility.revenue
          ? {}
          : { revenue: 0, netProfit: 0, marginPct: 0, invoiceCount: 0, revenueChangePct: null }),
        ...(visibility.expenses ? {} : { expenses: 0, netProfit: 0, marginPct: 0, expensesChangePct: null }),
        ...(visibility.repairs ? {} : { repairs: 0, partsSold: 0 }),
        ...(visibility.payments ? {} : { paymentsReceived: 0, outstanding: 0 }),
        ...(visibility.purchases ? {} : { purchasesValue: 0 }),
      },
      trend: {
        labels: data.trend.labels,
        revenue: visibility.revenue ? data.trend.revenue : data.trend.labels.map(() => 0),
        expenses: visibility.expenses ? data.trend.expenses : data.trend.labels.map(() => 0),
      },
      jobStatus: visibility.repairs ? data.jobStatus : { total: 0, items: [] },
      topParts: visibility.inventory || visibility.repairs ? data.topParts : [],
      serviceRevenue: visibility.revenue ? data.serviceRevenue : [],
      tables,
      visibility,
    };

    res.status(200).json({ success: true, data: payload });
  } catch (error) {
    console.error("Reports aggregation error:", error);
    res.status(500).json({ success: false, message: "Unable to load report data." });
  }
};

/** Dedicated Daily Profit Report (custom date range, margins and detail tables). */
export const getDailyProfitHandler: RequestHandler = async (req, res) => {
  try {
    const user = (res.locals.authUser as AuthUser | undefined) ?? { id: "", roles: [], permissions: [] };
    if (!canSeeReportKind(user, "daily-profit")) {
      res.status(403).json({ success: false, message: "You do not have permission to view this report." });
      return;
    }
    const data = await getDailyProfitReport({ from: req.query.from, to: req.query.to });
    res.status(200).json({ success: true, data });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to load daily profit report.";
    const invalidInput = /date range|please select/i.test(message);
    console.error("Daily profit report error:", error);
    res.status(invalidInput ? 400 : 500).json({
      success: false,
      message: invalidInput ? message : "Unable to load daily profit report.",
    });
  }
};

function canSeeReportKind(user: AuthUser, kind: string): boolean {
  if ((user.roles ?? []).includes("Administrator")) return true;
  const perms = user.permissions ?? [];
  const has = (p: string) => perms.includes(p);
  switch (kind) {
    case "profit": return has("reports.view") || has("sales.view") || has("expenses.view");
    // Daily profit reveals part margins. Keep it inside the Reports module
    // rather than exposing it to every sales/expense viewer.
    case "daily-profit": return has("reports.view");
    case "direct-sales": return has("sales.view") || has("reports.view");
    case "repair-jobs": return has("repairs.view") || has("reports.view");
    case "payments": return has("payments.view") || has("sales.view") || has("reports.view");
    case "expenses": return has("expenses.view") || has("reports.view");
    case "sales-repairs": return has("sales.view") || has("repairs.view") || has("reports.view");
    case "attendance": return has("attendance.view") || has("employees.view") || has("reports.view");
    default: return false;
  }
}

export const getReportHubHandler: RequestHandler = async (req, res) => {
  try {
    const user = (res.locals.authUser as AuthUser | undefined) ?? { id: "", roles: [], permissions: [] };
    const hub = await getReportHub(req.query.period);
    const cards = hub.cards.filter((c) => canSeeReportKind(user, c.kind));
    res.status(200).json({ success: true, data: { ...hub, cards } });
  } catch (error) {
    console.error("Report hub error:", error);
    res.status(500).json({ success: false, message: "Unable to load reports." });
  }
};

export const getReportDetailHandler: RequestHandler = async (req, res) => {
  try {
    const user = (res.locals.authUser as AuthUser | undefined) ?? { id: "", roles: [], permissions: [] };
    const kind = normaliseKind(req.params.kind);
    if (!kind) {
      res.status(404).json({ success: false, message: "Report not found." });
      return;
    }
    if (!canSeeReportKind(user, kind)) {
      res.status(403).json({ success: false, message: "You do not have permission to view this report." });
      return;
    }
    const detail = await getReportDetail(kind, req.query.period);
    res.status(200).json({ success: true, data: detail });
  } catch (error) {
    console.error("Report detail error:", error);
    res.status(500).json({ success: false, message: "Unable to load report." });
  }
};
