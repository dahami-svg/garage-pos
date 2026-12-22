import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  CalendarDays,
  ChevronDown,
  ClipboardCheck,
  CreditCard,
  Download,
  FileSpreadsheet,
  FileText,
  Layers3,
  Printer,
  ReceiptText,
  TrendingUp,
  WalletCards,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import {
  apiRequest,
  type ReportDetailPayloadApi,
  type ReportHubCardApi,
  type ReportHubPayloadApi,
  type ReportKind,
  type ReportPeriod,
} from "../lib/api";
import DailyProfitReport from "./DailyProfitReport";

const PERIODS: ReportPeriod[] = ["Daily", "Weekly", "Monthly"];

const KIND_ICON: Record<ReportKind, LucideIcon> = {
  "profit": TrendingUp,
  "daily-profit": TrendingUp,
  "direct-sales": ReceiptText,
  "repair-jobs": Wrench,
  "payments": CreditCard,
  "expenses": WalletCards,
  "sales-repairs": Layers3,
  "attendance": ClipboardCheck,
};

const KIND_TONE: Record<ReportKind, string> = {
  "profit": "green",
  "daily-profit": "violet",
  "direct-sales": "blue",
  "repair-jobs": "violet",
  "payments": "cyan",
  "expenses": "red",
  "sales-repairs": "orange",
  "attendance": "blue",
};

const lkr = (n: number) => `LKR ${Number(n).toLocaleString("en-LK")}`;

function fmt(value: number, kind: "money" | "number" | "percent") {
  if (kind === "money") return lkr(value);
  if (kind === "percent") return `${value}%`;
  return Number(value).toLocaleString("en-LK");
}

export default function Reports({ notify }: { notify: (m: string) => void }) {
  const [period, setPeriod] = useState<ReportPeriod>("Monthly");
  const [hub, setHub] = useState<ReportHubPayloadApi | null>(null);
  const [hubLoading, setHubLoading] = useState(true);
  const [hubError, setHubError] = useState("");

  const [openKind, setOpenKind] = useState<ReportKind | null>(null);
  const [detail, setDetail] = useState<ReportDetailPayloadApi | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState("");

  const [exportOpen, setExportOpen] = useState(false);
  const [lastLoadedAt, setLastLoadedAt] = useState("");

  async function loadHub(showToast = false) {
    setHubLoading(true);
    try {
      const res = await apiRequest<{ data: ReportHubPayloadApi }>(`/reports/hub?period=${encodeURIComponent(period)}`);
      setHub(res.data);
      setHubError("");
      setLastLoadedAt(new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }));
      if (showToast) notify("Report data refreshed");
    } catch (err) {
      const message = (err as Error).message;
      setHubError(message);
      if (showToast) notify(message);
    } finally {
      setHubLoading(false);
    }
  }

  async function loadDetail(kind: ReportKind, showToast = false) {
    setDetailLoading(true);
    try {
      const res = await apiRequest<{ data: ReportDetailPayloadApi }>(
        `/reports/detail/${encodeURIComponent(kind)}?period=${encodeURIComponent(period)}`,
      );
      setDetail(res.data);
      setDetailError("");
      if (showToast) notify("Report refreshed");
    } catch (err) {
      const message = (err as Error).message;
      setDetailError(message);
      if (showToast) notify(message);
    } finally {
      setDetailLoading(false);
    }
  }

  useEffect(() => {
    void loadHub();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [period]);

  useEffect(() => {
    if (openKind && openKind !== "daily-profit") void loadDetail(openKind);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openKind, period]);

  // Keep data in step with the rest of the app.
  useEffect(() => {
    const timer = window.setInterval(() => {
      void loadHub();
      if (openKind && openKind !== "daily-profit") void loadDetail(openKind);
    }, 60_000);
    const onFocus = () => {
      void loadHub();
      if (openKind && openKind !== "daily-profit") void loadDetail(openKind);
    };
    window.addEventListener("focus", onFocus);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", onFocus);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openKind, period]);

  const openCard = (kind: ReportKind) => {
    setExportOpen(false);
    setDetail(null);
    setDetailError("");
    setOpenKind(kind);
  };

  const back = () => {
    setOpenKind(null);
    setDetail(null);
    setDetailError("");
  };

  const exportReport = (type: string) => {
    setExportOpen(false);
    const title = openKind === "daily-profit" ? "Daily Profit Report" : detail?.title ?? "Report";
    notify(`${title} exported as ${type}`);
  };

  const periodLabel = hub?.range.label ?? period;
  const isDailyProfit = openKind === "daily-profit";
  const isAttendanceDetail = openKind === "attendance";

  if (openKind) {
    return (
      <main className="dashboard repair-page reports-page">
        <div className="repair-header reports-header">
          <div>
            <button className="secondary-button report-back" onClick={back}>
              <ArrowLeft size={14} /> Back to reports
            </button>
            <h2>
              {isDailyProfit
                ? "Daily Profit Report"
                : detail?.title ?? "Report"}
            </h2>
            <p>
              {isDailyProfit
                ? "Spare-parts profit plus repair charges minus expenses, using Sri Lanka business dates."
                : detail?.description ?? "Loading report details..."}
              {!isDailyProfit && detail ? ` · ${detail.range.label}` : ""}
            </p>
          </div>
          <div className="report-controls">
            {!isDailyProfit && <PeriodPicker period={period} onChange={setPeriod} />}
            <div className="menu-anchor">
              <button className="export-button" onClick={() => setExportOpen(!exportOpen)}>
                <Download size={15} /> Export <ChevronDown size={13} />
              </button>
              {exportOpen && (
                <div className="dropdown report-export">
                  <button onClick={() => exportReport("PDF")}><FileText size={15} /> Export PDF</button>
                  <button onClick={() => exportReport("Excel")}><FileSpreadsheet size={15} /> Export Excel</button>
                  <button onClick={() => { setExportOpen(false); window.print(); }}><Printer size={15} /> Print</button>
                </div>
              )}
            </div>
          </div>
        </div>

        {isDailyProfit ? (
          <DailyProfitReport notify={notify} />
        ) : (
          <>
            {detailError && <p className="panel-empty">{detailError}</p>}

        <section className="report-summary">
          {(detail?.cards ?? []).map((card) => {
            const Icon = KIND_ICON[openKind];
            return (
              <article key={card.label}>
                <span className={KIND_TONE[openKind]}>
                  <Icon size={19} />
                </span>
                <div>
                  <small>{card.label}</small>
                  <strong>{fmt(card.value, card.kind)}</strong>
                  <p className="">{card.note}</p>
                </div>
              </article>
            );
          })}
        </section>

        {!isAttendanceDetail && (
          <section className="report-chart-grid">
            <article className="panel report-line-panel">
              <div className="panel-header">
                <div>
                  <h3>{detail?.trend.primaryLabel ?? "Trend"}</h3>
                  <p>{detail ? `${detail.range.label} · ${detail.range.bucket}` : periodLabel}</p>
                </div>
                <div className="report-legend">
                  <span><i className="revenue" />{detail?.trend.primaryLabel ?? "Value"}</span>
                  {detail?.trend.secondaryLabel ? <span><i className="expenses" />{detail.trend.secondaryLabel}</span> : null}
                </div>
              </div>
              {detail && detail.trend.labels.length ? (
                <DetailChart trend={detail.trend} />
              ) : (
                <p className="chart-empty">{detailLoading ? "Loading report data..." : "No data for this period."}</p>
              )}
            </article>
          </section>
        )}

        {(detail?.sections?.length ? detail.sections : [{ title: detail?.title ?? "Details", headers: detail?.table.headers ?? [], rows: detail?.table.rows ?? [] }]).map((section, idx) => {
          const isAttendance = detail?.kind === "attendance";
          const amountHeader = section.headers[4] ?? "";
          const amountIsMoney = !isAttendance && /amount|revenue|expense|profit|sales|total|value/i.test(String(amountHeader));
          const showTotal = amountIsMoney;
          return (
          <section className="panel report-detail" key={`${section.title}-${idx}`}>
            <div className="repair-table-heading">
              <div>
                <h3>{section.title}</h3>
                <p>Detailed records for {detail?.range.label ?? periodLabel}</p>
              </div>
            </div>
            <div className="table-scroll">
              <table className="customer-history-table report-table">
                <thead>
                  <tr>{section.headers.map((h) => <th key={h}>{h}</th>)}</tr>
                </thead>
                <tbody>
                  {section.rows.length ? (
                    section.rows.map((row, i) => (
                      <tr key={i}>
                        {row.map((cell, j) => (
                          <td key={j}>
                            {j === 1 ? (
                              <button className="inventory-code">{cell}</button>
                            ) : typeof cell === "number" ? (
                              <b>{amountIsMoney && j === 4 ? lkr(cell) : Number(cell).toLocaleString("en-LK")}</b>
                            ) : j === row.length - 1 ? (
                              <span className={`entity-status ${String(cell).toLowerCase().replace(/ /g, "-")}`}><i />{cell}</span>
                            ) : (
                              cell
                            )}
                          </td>
                        ))}
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td className="empty-table" colSpan={Math.max(section.headers.length, 1)}>
                        {detailLoading ? "Loading report data..." : "No records for this period."}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <div className="report-table-footer">
              <span>{section.rows.length} records shown</span>
              {showTotal ? <b>Total: {lkr(section.rows.reduce((s, row) => s + (typeof row[4] === "number" ? (row[4] as number) : 0), 0))}</b> : <span />}
            </div>
          </section>
        ); })}
          </>
        )}
      </main>
    );
  }

  // Hub view
  return (
    <main className="dashboard repair-page reports-page">
      <div className="repair-header reports-header">
        <div>
          <h2>Reports & Analytics</h2>
          <p>Choose a report to view daily, weekly or monthly details.{lastLoadedAt ? ` Updated ${lastLoadedAt}.` : ""}</p>
        </div>
        <div className="report-controls">
          <PeriodPicker period={period} onChange={setPeriod} />
        </div>
      </div>

      {hubError && <p className="panel-empty">{hubError}</p>}

      <section className="report-hub-grid">
        {(hub?.cards ?? []).map((card) => (
          <ReportBox key={card.kind} card={card} periodLabel={periodLabel} onOpen={() => openCard(card.kind)} />
        ))}
        {hubLoading && !hub && (
          <p className="panel-empty">Loading reports...</p>
        )}
        {!hubLoading && hub && hub.cards.length === 0 && (
          <p className="panel-empty">No reports available for your account.</p>
        )}
      </section>
    </main>
  );
}

function PeriodPicker({ period, onChange }: { period: ReportPeriod; onChange: (p: ReportPeriod) => void }) {
  return (
    <div className="report-range">
      <CalendarDays size={15} />
      <select value={period} onChange={(e) => onChange(e.target.value as ReportPeriod)}>
        {PERIODS.map((p) => (
          <option key={p} value={p}>{p}</option>
        ))}
      </select>
      <ChevronDown size={13} />
    </div>
  );
}

function ReportBox({ card, periodLabel, onOpen }: { card: ReportHubCardApi; periodLabel: string; onOpen: () => void }) {
  const Icon = KIND_ICON[card.kind];
  return (
    <button className={`report-hub-card tone-${KIND_TONE[card.kind]}`} onClick={onOpen}>
      <div className="report-hub-card-top">
        <span className={`report-hub-icon ${KIND_TONE[card.kind]}`}><Icon size={20} /></span>
        <span className="report-hub-period">{periodLabel}</span>
      </div>
      <h3>{card.title}</h3>
      <p className="report-hub-desc">{card.description}</p>
      <div className="report-hub-metrics">
        <div>
          <small>{card.primary.label}</small>
          <strong>{fmt(card.primary.value, card.primary.kind)}</strong>
        </div>
        <div>
          <small>{card.secondary.label}</small>
          <strong>{fmt(card.secondary.value, card.secondary.kind)}</strong>
        </div>
      </div>
      <span className="report-hub-open">Open report</span>
    </button>
  );
}

function DetailChart({ trend }: { trend: ReportDetailPayloadApi["trend"] }) {
  const hasSecondary = trend.secondaryLabel && trend.secondary.some((v) => v !== 0);
  const series = hasSecondary ? [trend.primary, trend.secondary] : [trend.primary];
  const max = Math.max(1, ...series.flat()) * 1.15;
  const toPoints = (values: number[]) => {
    const step = values.length > 1 ? values.length - 1 : 1;
    return values.map((v, i) => [42 + (i * 610) / step, 190 - (v / max) * 150]);
  };
  const path = (pts: number[][]) => pts.map(([x, y], i) => `${i ? "L" : "M"} ${x},${y}`).join(" ");
  const p1 = toPoints(trend.primary);
  const p2 = toPoints(trend.secondary);
  const fmtTip = (label: string, value: number) => {
    // Counts/hours are plain numbers; money-based series use LKR.
    const lower = label.toLowerCase();
    if (lower.includes("job count") || lower === "jobs" || lower.includes("present") || lower.includes("hour") || lower.includes("record") || lower.includes("count")) {
      return `${Number(value).toLocaleString("en-LK")}`;
    }
    return lkr(value);
  };
  return (
    <div className="report-svg">
      <svg viewBox="0 0 690 225" role="img" aria-label={`${trend.primaryLabel} trend`}>
        {[0, 1, 2, 3, 4].map((i) => (
          <line key={i} x1="42" x2="652" y1={40 + i * 37.5} y2={40 + i * 37.5} stroke="#e7ebf1" strokeDasharray="4 5" />
        ))}
        <path d={path(p1)} fill="none" stroke="#2563eb" strokeWidth="3" />
        {p1.map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r="4" fill="white" stroke="#2563eb" strokeWidth="2">
            <title>{fmtTip(trend.primaryLabel, trend.primary[i])}</title>
          </circle>
        ))}
        {hasSecondary && (
          <>
            <path d={path(p2)} fill="none" stroke="#ef4444" strokeWidth="3" />
            {p2.map(([x, y], i) => (
              <circle key={i} cx={x} cy={y} r="4" fill="white" stroke="#ef4444" strokeWidth="2">
                <title>{fmtTip(trend.secondaryLabel, trend.secondary[i])}</title>
              </circle>
            ))}
          </>
        )}
        {trend.labels.map((label, i) => (
          <text key={`${label}-${i}`} x={42 + (i * 610) / (trend.labels.length > 1 ? trend.labels.length - 1 : 1)} y="215" textAnchor="middle">
            {label}
          </text>
        ))}
      </svg>
    </div>
  );
}
