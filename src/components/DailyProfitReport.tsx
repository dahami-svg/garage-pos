import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  CalendarDays,
  RefreshCw,
  ReceiptText,
  TrendingUp,
  WalletCards,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import { apiRequest, type DailyProfitPayloadApi } from "../lib/api";

const TIME_ZONE = "Asia/Colombo";
const lkr = (value: number) => `LKR ${Number(value).toLocaleString("en-LK")}`;
const number = (value: number) => Number(value).toLocaleString("en-LK");

function todayKey(): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const part = (type: string) => parts.find((item) => item.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
}

function shiftDateKey(key: string, days: number): string {
  const [year, month, day] = key.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10);
}

function weekStartKey(key: string): string {
  const [year, month, day] = key.split("-").map(Number);
  const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  return shiftDateKey(key, weekday === 0 ? -6 : 1 - weekday);
}

function costSourceLabel(source: string): string {
  return source === "PURCHASE_AVG_TO_DATE" ? "Purchase avg to date" : "Current price (assumed)";
}

type TablePanelProps = {
  title: string;
  subtitle: string;
  headers: string[];
  rows: (string | number)[][];
  moneyColumns?: number[];
  codeColumn?: number;
  statusColumn?: number;
  total?: number;
  emptyText?: string;
};

function TablePanel({
  title,
  subtitle,
  headers,
  rows,
  moneyColumns = [],
  codeColumn = -1,
  statusColumn = -1,
  total,
  emptyText = "No records for this period.",
}: TablePanelProps) {
  return (
    <section className="panel report-detail daily-profit-table">
      <div className="repair-table-heading">
        <div>
          <h3>{title}</h3>
          <p>{subtitle}</p>
        </div>
      </div>
      <div className="table-scroll">
        <table className="customer-history-table report-table">
          <thead>
            <tr>{headers.map((header) => <th key={header}>{header}</th>)}</tr>
          </thead>
          <tbody>
            {rows.length ? (
              rows.map((row, rowIndex) => (
                <tr key={`${title}-${rowIndex}`}>
                  {row.map((cell, cellIndex) => {
                    if (typeof cell === "number") {
                      return <td key={cellIndex}><b>{moneyColumns.includes(cellIndex) ? lkr(cell) : number(cell)}</b></td>;
                    }
                    if (cellIndex === codeColumn) {
                      return <td key={cellIndex}><button className="inventory-code">{cell}</button></td>;
                    }
                    if (cellIndex === statusColumn) {
                      return (
                        <td key={cellIndex}>
                          <span className={`entity-status ${String(cell).toLowerCase().replace(/ /g, "-")}`}><i />{cell}</span>
                        </td>
                      );
                    }
                    return <td key={cellIndex}>{cell}</td>;
                  })}
                </tr>
              ))
            ) : (
              <tr>
                <td className="empty-table" colSpan={Math.max(headers.length, 1)}>{emptyText}</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <div className="report-table-footer">
        <span>{rows.length} records shown</span>
        {total !== undefined ? <b>Total: {lkr(total)}</b> : <span />}
      </div>
    </section>
  );
}

function SummaryCard({
  label,
  value,
  note,
  icon: Icon,
  tone,
  prominent = false,
}: {
  label: string;
  value: number;
  note: string;
  icon: LucideIcon;
  tone: string;
  prominent?: boolean;
}) {
  return (
    <article className={prominent ? "daily-profit-net" : undefined}>
      <span className={tone}><Icon size={19} /></span>
      <div>
        <small>{label}</small>
        <strong>{lkr(value)}</strong>
        <p>{note}</p>
      </div>
    </article>
  );
}

function DailyProfitChart({ rows }: { rows: DailyProfitPayloadApi["dailyRows"] }) {
  if (!rows.length) return <p className="chart-empty">No history for this range.</p>;
  const values = rows.map((row) => row.netDailyProfit);
  const peak = Math.max(1, ...values.map((value) => Math.abs(value))) * 1.1;
  const step = rows.length > 1 ? 610 / (rows.length - 1) : 0;
  const zeroY = 125;
  const scale = 75 / peak;
  const labelEvery = Math.max(1, Math.ceil(rows.length / 8));

  return (
    <div className="report-svg">
      <svg viewBox="0 0 690 210" role="img" aria-label="Daily net profit history">
        {[0, 1, 2, 3, 4].map((index) => (
          <line
            key={index}
            x1="42"
            x2="652"
            y1={40 + index * 37.5}
            y2={40 + index * 37.5}
            stroke="#e7ebf1"
            strokeDasharray="4 5"
          />
        ))}
        <line x1="42" x2="652" y1={zeroY} y2={zeroY} stroke="#94a3b8" strokeWidth="1" />
        {rows.map((row, index) => {
          const x = rows.length > 1 ? 42 + step * index : 347;
          const value = row.netDailyProfit;
          const top = value >= 0 ? zeroY - value * scale : zeroY;
          const height = Math.max(1, Math.abs(value) * scale);
          return (
            <g key={row.date}>
              <rect
                x={x - 7}
                y={top}
                width="14"
                height={height}
                rx="3"
                fill={value >= 0 ? "#059669" : "#dc3f4f"}
              >
                <title>{`${row.date}: ${lkr(value)}`}</title>
              </rect>
              {index % labelEvery === 0 || index === rows.length - 1 ? (
                <text x={x} y="198" textAnchor="middle">{row.date.slice(5)}</text>
              ) : null}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export default function DailyProfitReport({ notify }: { notify: (message: string) => void }) {
  const [from, setFrom] = useState(todayKey);
  const [to, setTo] = useState(todayKey);
  const [data, setData] = useState<DailyProfitPayloadApi | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [lastLoadedAt, setLastLoadedAt] = useState("");

  const load = useCallback(async (showToast = false) => {
    setLoading(true);
    try {
      const query = `?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`;
      const response = await apiRequest<{ data: DailyProfitPayloadApi }>(`/reports/daily-profit${query}`);
      setData(response.data);
      setError("");
      setLastLoadedAt(
        new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }),
      );
      if (showToast) notify("Daily profit report refreshed");
    } catch (err) {
      const message = (err as Error).message;
      setError(message);
      if (showToast) notify(message);
    } finally {
      setLoading(false);
    }
  }, [from, to, notify]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const timer = window.setInterval(() => void load(), 60_000);
    const onFocus = () => void load();
    window.addEventListener("focus", onFocus);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", onFocus);
    };
  }, [load]);

  const applyPreset = (preset: "today" | "yesterday" | "week" | "month") => {
    const today = todayKey();
    if (preset === "today") {
      setFrom(today);
      setTo(today);
    } else if (preset === "yesterday") {
      const yesterday = shiftDateKey(today, -1);
      setFrom(yesterday);
      setTo(yesterday);
    } else if (preset === "week") {
      setFrom(weekStartKey(today));
      setTo(today);
    } else {
      setFrom(`${today.slice(0, 7)}-01`);
      setTo(today);
    }
  };

  const summary = data?.summary;
  const partRows = data?.partRows ?? [];
  const chargeRows = data?.repairChargeRows ?? [];
  const expenseRows = data?.expenseRows ?? [];

  return (
    <>
      <section className="custom-range daily-profit-controls">
        <span><CalendarDays size={14} /> Sri Lanka business dates</span>
        <label>
          From
          <input type="date" value={from} onChange={(event) => setFrom(event.target.value)} />
        </label>
        <label>
          To
          <input type="date" value={to} onChange={(event) => setTo(event.target.value)} />
        </label>
        <button className="preset-button" type="button" onClick={() => applyPreset("today")}>Today</button>
        <button className="preset-button" type="button" onClick={() => applyPreset("yesterday")}>Yesterday</button>
        <button className="preset-button" type="button" onClick={() => applyPreset("week")}>This week</button>
        <button className="preset-button" type="button" onClick={() => applyPreset("month")}>This month</button>
        <button type="button" onClick={() => void load(true)}>
          <RefreshCw size={13} /> Refresh
        </button>
      </section>

      {error && <p className="panel-empty">{error}</p>}

      <section className="report-summary daily-profit-summary">
        <SummaryCard
          label="TOTAL PART PROFIT"
          value={summary?.totalPartProfit ?? 0}
          note={`Qty × (selling − historical cost)`}
          icon={ReceiptText}
          tone="green"
        />
        <SummaryCard
          label="TOTAL REPAIR CHARGES"
          value={summary?.totalRepairCharges ?? 0}
          note="Labour and service charges"
          icon={Wrench}
          tone="blue"
        />
        <SummaryCard
          label="TOTAL EXPENSES"
          value={summary?.totalExpenses ?? 0}
          note="Expenses module only"
          icon={WalletCards}
          tone="red"
        />
        <SummaryCard
          label="NET DAILY PROFIT"
          value={summary?.netDailyProfit ?? 0}
          note="Parts + charges − expenses"
          icon={TrendingUp}
          tone="violet"
          prominent
        />
      </section>

      {loading && !data ? (
        <p className="panel-empty">Loading daily profit data...</p>
      ) : (
        <>
          <section className="panel report-detail daily-profit-breakdown">
            <div className="repair-table-heading">
              <div>
                <h3>Profit Breakdown</h3>
                <p>
                  {data ? `${data.from} to ${data.to}${lastLoadedAt ? ` · Updated ${lastLoadedAt}` : ""}` : ""}
                </p>
              </div>
            </div>
            <div className="table-scroll">
              <table className="customer-history-table report-table">
                <tbody>
                  <tr><td>Spare-parts selling value</td><td><b>{lkr(summary?.sparePartsSellingValue ?? 0)}</b></td></tr>
                  <tr><td>Spare-parts cost value</td><td><b>{lkr(summary?.sparePartsCostValue ?? 0)}</b></td></tr>
                  <tr><td>Total Part Profit</td><td><b>{lkr(summary?.totalPartProfit ?? 0)}</b></td></tr>
                  <tr><td>Labour charges</td><td><b>{lkr(summary?.totalLabourCharges ?? 0)}</b></td></tr>
                  <tr><td>Other repair charges</td><td><b>{lkr(summary?.totalOtherRepairCharges ?? 0)}</b></td></tr>
                  <tr><td>Total Repair Charges</td><td><b>{lkr(summary?.totalRepairCharges ?? 0)}</b></td></tr>
                  <tr><td>Daily expenses</td><td><b>{lkr(summary?.totalExpenses ?? 0)}</b></td></tr>
                  <tr className="daily-profit-result"><td>Net Daily Profit</td><td><b>{lkr(summary?.netDailyProfit ?? 0)}</b></td></tr>
                </tbody>
              </table>
            </div>
            <div className="report-table-footer">
              <span>Part profit + repair charges − expenses</span>
              <span>Discount applied: {lkr(summary?.totalDiscountApplied ?? 0)}</span>
            </div>
          </section>

          <section className="report-chart-grid">
            <article className="panel report-line-panel">
              <div className="panel-header">
                <div>
                  <h3>Daily Profit History</h3>
                  <p>{data ? `${data.from} to ${data.to}` : ""}</p>
                </div>
                <div className="report-legend">
                  <span><i className="revenue" />Net profit</span>
                </div>
              </div>
              <DailyProfitChart rows={data?.dailyRows ?? []} />
            </article>
            <article className="panel daily-profit-basis">
              <div className="panel-header">
                <div>
                  <h3>Calculation basis</h3>
                  <p>Read-only figures from live records</p>
                </div>
              </div>
              {(summary?.costFallbackCount ?? 0) > 0 && (
                <p className="daily-profit-warning">
                  <AlertTriangle size={13} /> {summary?.costFallbackCount} line(s) had no earlier purchase cost and use the current purchase price. These are marked “assumed” below.
                </p>
              )}
              <div className="daily-profit-notes">
                <p><b>Part profit</b>{data?.basis.partProfit}</p>
                <p><b>Repair charges</b>{data?.basis.repairCharges}</p>
                <p><b>Expenses</b>{data?.basis.expenses}</p>
                <p><b>Cost source</b>{data?.basis.cost}</p>
                <p><b>Note</b>{data?.basis.note}</p>
              </div>
            </article>
          </section>

          <TablePanel
            title="Spare Parts Profit Table"
            subtitle="Direct sales and issued repair-job parts"
            headers={["Date", "Ref", "Source", "Part", "Condition", "Qty", "Sell/unit", "Cost/unit", "Sell value", "Cost value", "Profit", "Cost source"]}
            rows={partRows.map((row) => [
              row.date,
              row.reference,
              row.source === "DIRECT_SALE" ? "Direct sale" : "Repair job",
              `${row.partCode} ${row.partName}`.trim(),
              row.condition === "RECONDITIONED" ? "Reconditioned" : "Brand New",
              row.quantity,
              row.sellingPrice,
              row.costPrice,
              row.totalSellingValue,
              row.totalCostValue,
              row.profit,
              costSourceLabel(row.costSource),
            ])}
            moneyColumns={[6, 7, 8, 9, 10]}
            codeColumn={1}
            total={summary?.totalPartProfit}
          />

          <TablePanel
            title="Repair Charges Table"
            subtitle="Billed labour, service and other charges (parts excluded)"
            headers={["Date", "Invoice", "Job", "Customer", "Vehicle", "Labour", "Other", "Total"]}
            rows={chargeRows.map((row) => [
              row.date,
              row.invoiceCode,
              row.jobId,
              row.customer,
              row.vehicle || "-",
              row.labourCharges,
              row.otherRepairCharges,
              row.totalRepairCharges,
            ])}
            moneyColumns={[5, 6, 7]}
            codeColumn={1}
            total={summary?.totalRepairCharges}
          />

          <TablePanel
            title="Daily Expenses Table"
            subtitle="Expenses recorded in the Expenses module"
            headers={["Date", "Expense ID", "Category", "Description", "Amount", "Status"]}
            rows={expenseRows.map((row) => [
              row.date,
              row.expenseId,
              row.category,
              row.description,
              row.amount,
              row.status === "PENDING" ? "Pending" : "Paid",
            ])}
            moneyColumns={[4]}
            codeColumn={1}
            statusColumn={5}
            total={summary?.totalExpenses}
          />

          <TablePanel
            title="Daily Profit History"
            subtitle="Every business day in the selected range"
            headers={["Date", "Part Profit", "Repair Charges", "Expenses", "Net Profit", "Result"]}
            rows={(data?.dailyRows ?? []).map((row) => [
              row.date,
              row.partProfit,
              row.repairCharges,
              row.expenses,
              row.netDailyProfit,
              row.netDailyProfit >= 0 ? "Profit" : "Loss",
            ])}
            moneyColumns={[1, 2, 3, 4]}
            total={summary?.netDailyProfit}
          />
        </>
      )}
    </>
  );
}
