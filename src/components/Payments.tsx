import { FormEvent, useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  Banknote,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleDollarSign,
  CreditCard,
  Download,
  Eye,
  FileText,
  Filter,
  Landmark,
  MoreHorizontal,
  Printer,
  ReceiptText,
  Search,
  WalletCards,
  X,
} from "lucide-react";
import {
  apiRequest,
  type OutstandingInvoiceApi,
  type PaymentApi,
  type PaymentMethodCode,
  type PaymentsSummaryApi,
} from "../lib/api";
import { DateInput } from "./DateInput";

type Mode = "list" | "form" | "details";

const lkr = (n: number) =>
  `LKR ${Number(n || 0).toLocaleString("en-LK", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;

const PAYMENT_METHODS: { value: PaymentMethodCode; label: string }[] = [
  { value: "CASH", label: "Cash" },
  { value: "CARD", label: "Card" },
  { value: "BANK_TRANSFER", label: "Bank Transfer" },
  { value: "CHEQUE", label: "Cheque" },
  { value: "OTHER", label: "Other" },
];

function todayInSriLanka() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Colombo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function dateMatchesFilter(value: string, filter: string) {
  if (!value) return false;
  const [year, month, day] = value.slice(0, 10).split("-").map(Number);
  const target = new Date(Date.UTC(year, month - 1, day));
  const today = todayInSriLanka();
  const [ty, tm, td] = today.split("-").map(Number);
  const todayDate = new Date(Date.UTC(ty, tm - 1, td));
  if (filter === "Today") return value.slice(0, 10) === today;
  if (filter === "All Dates") return true;
  if (filter === "This Week") {
    const diff = (todayDate.getTime() - target.getTime()) / 86_400_000;
    return diff >= 0 && diff < 7;
  }
  if (filter === "Last Month") {
    const lastMonth = new Date(Date.UTC(ty, tm - 2, 1));
    return (
      target.getUTCFullYear() === lastMonth.getUTCFullYear() &&
      target.getUTCMonth() === lastMonth.getUTCMonth()
    );
  }
  return target.getUTCFullYear() === ty && target.getUTCMonth() === tm - 1;
}

export default function Payments({
  notify,
  systemLogo = "",
  businessName = "CHAMAL AUTO PARTS",
}: {
  notify: (m: string) => void;
  systemLogo?: string;
  businessName?: string;
}) {
  const [payments, setPayments] = useState<PaymentApi[]>([]);
  const [outstanding, setOutstanding] = useState<OutstandingInvoiceApi[]>([]);
  const [summary, setSummary] = useState<PaymentsSummaryApi | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [saving, setSaving] = useState(false);

  const [mode, setMode] = useState<Mode>("list");
  const [selectedId, setSelectedId] = useState("");
  const [search, setSearch] = useState("");
  const [date, setDate] = useState("All Dates");
  const [customer, setCustomer] = useState("All Customers");
  const [method, setMethod] = useState("All Methods");
  const [status, setStatus] = useState("All Statuses");
  const [menu, setMenu] = useState<string | null>(null);

  const [invoiceId, setInvoiceId] = useState("");
  const [formDate, setFormDate] = useState(todayInSriLanka());
  const [amount, setAmount] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodCode>("CASH");
  const [reference, setReference] = useState("");
  const [notes, setNotes] = useState("");
  const [confirm, setConfirm] = useState(false);

  const selected = payments.find((x) => x.numericId === selectedId) ?? payments[0];
  const chosenInvoice = outstanding.find((x) => x.numericId === invoiceId);
  const remaining = chosenInvoice?.balance ?? 0;

  const customers = useMemo(() => {
    const map = new Map<string, string>();
    for (const invoice of outstanding) {
      if (!map.has(invoice.customerId)) map.set(invoice.customerId, invoice.customer);
    }
    return Array.from(map, ([id, name]) => ({ id, name }));
  }, [outstanding]);

  const filtered = useMemo(
    () =>
      payments.filter(
        (x) =>
          [x.id, x.customer, x.invoice, x.reference, x.phone, x.methodLabel].some((v) =>
            String(v ?? "")
              .toLowerCase()
              .includes(search.toLowerCase()),
          ) &&
          dateMatchesFilter(x.dateInput, date) &&
          (customer === "All Customers" || x.customer === customer) &&
          (method === "All Methods" || x.methodLabel === method) &&
          (status === "All Statuses" || x.statusLabel === status),
      ),
    [payments, search, date, customer, method, status],
  );

  async function loadPayments(preferredId?: string) {
    try {
      const res = await apiRequest<{ data: PaymentApi[] }>("/payments");
      const rows = res.data ?? [];
      setPayments(rows);
      setSelectedId((current) => {
        if (preferredId && rows.some((row) => row.numericId === preferredId)) return preferredId;
        if (current && rows.some((row) => row.numericId === current)) return current;
        return rows[0]?.numericId ?? "";
      });
      setLoadError("");
    } catch (error) {
      setLoadError((error as Error).message);
    }
  }

  async function loadOutstandingInvoices() {
    try {
      const res = await apiRequest<{ data: OutstandingInvoiceApi[] }>(
        "/payments/outstanding-invoices",
      );
      setOutstanding(res.data ?? []);
    } catch (error) {
      notify((error as Error).message);
    }
  }

  async function loadSummary() {
    try {
      const res = await apiRequest<{ data: PaymentsSummaryApi }>("/payments/summary");
      setSummary(res.data);
    } catch {
      /* the cards fall back to zero when the summary cannot be loaded */
    }
  }

  useEffect(() => {
    setLoading(true);
    void Promise.all([loadPayments(), loadOutstandingInvoices(), loadSummary()]).finally(() =>
      setLoading(false),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep the selected invoice valid if the outstanding list is refreshed.
  useEffect(() => {
    if (mode !== "form") return;
    if (!outstanding.length) {
      if (invoiceId) setInvoiceId("");
      return;
    }
    if (!outstanding.some((x) => x.numericId === invoiceId)) {
      setInvoiceId(outstanding[0].numericId);
      setAmount(outstanding[0].balance);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, outstanding, invoiceId]);

  const openForm = () => {
    const first = outstanding[0];
    setInvoiceId(first?.numericId ?? "");
    setAmount(first?.balance ?? 0);
    setFormDate(todayInSriLanka());
    setPaymentMethod("CASH");
    setReference("");
    setNotes("");
    setConfirm(false);
    setMode("form");
    window.scrollTo(0, 0);
  };

  const openDetails = (payment: PaymentApi) => {
    setSelectedId(payment.numericId);
    setMenu(null);
    setMode("details");
    window.scrollTo(0, 0);
  };

  const chooseInvoice = (id: string) => {
    setInvoiceId(id);
    const match = outstanding.find((x) => x.numericId === id);
    setAmount(match?.balance ?? 0);
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!chosenInvoice) {
      notify("Select an outstanding invoice to record a payment");
      return;
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      notify("Amount must be greater than zero");
      return;
    }
    if (amount > remaining + 0.001) {
      notify(`Amount must be between LKR 1 and ${lkr(remaining)}`);
      return;
    }
    if (!formDate) {
      notify("Payment date is required");
      return;
    }
    setConfirm(true);
  };

  const save = async () => {
    if (!chosenInvoice || saving) return;
    setSaving(true);
    try {
      const res = await apiRequest<{ data: PaymentApi }>("/payments", {
        method: "POST",
        body: {
          invoiceId: chosenInvoice.numericId,
          amount,
          method: paymentMethod,
          date: formDate,
          reference: reference.trim(),
          notes: notes.trim(),
        },
      });
      await Promise.all([
        loadPayments(res.data.numericId),
        loadOutstandingInvoices(),
        loadSummary(),
      ]);
      setSelectedId(res.data.numericId);
      setConfirm(false);
      setMode("details");
      notify(`${lkr(amount)} payment recorded successfully`);
    } catch (error) {
      notify((error as Error).message);
    } finally {
      setSaving(false);
    }
  };

  if (mode === "form")
    return (
      <main className="dashboard repair-page finance-page">
        <div className="repair-subheader">
          <button className="back-button" onClick={() => setMode("list")}>
            <ArrowLeft size={17} />
          </button>
          <div>
            <span>Payments / New Payment</span>
            <h2>Record Customer Payment</h2>
            <p>Allocate a full or partial payment against an outstanding invoice.</p>
          </div>
          <span className="draft-indicator">Payment code auto-generated</span>
        </div>
        <form className="job-form payment-form" onSubmit={submit}>
          <section className="form-card">
            <div className="form-card-title">
              <span>
                <ReceiptText size={19} />
              </span>
              <div>
                <h3>Invoice Selection</h3>
                <p>Select the customer and outstanding invoice.</p>
              </div>
            </div>
            {!loading && !outstanding.length ? (
              <div className="partial-payment-note">
                <CheckCircle2 size={14} /> No outstanding invoices — every invoice is fully paid.
              </div>
            ) : (
              <>
                <div className="form-grid">
                  <Field label="Customer" required>
                    <Select
                      value={chosenInvoice?.customerId ?? ""}
                      disabled={!outstanding.length}
                      change={(e) => {
                        const match = outstanding.find((x) => x.customerId === e.target.value);
                        if (match) chooseInvoice(match.numericId);
                      }}
                    >
                      {!customers.length && <option value="">No outstanding invoices</option>}
                      {customers.map((x) => (
                        <option value={x.id} key={x.id}>
                          {x.name}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="Invoice" required>
                    <Select
                      value={chosenInvoice?.numericId ?? ""}
                      disabled={!outstanding.length}
                      change={(e) => chooseInvoice(e.target.value)}
                    >
                      {!outstanding.length && <option value="">No outstanding invoices</option>}
                      {outstanding.map((x) => (
                        <option value={x.numericId} key={x.numericId}>
                          {x.id} — {x.customer} ({lkr(x.balance)} due)
                        </option>
                      ))}
                    </Select>
                  </Field>
                </div>
                {chosenInvoice && (
                  <div className="invoice-balance-strip">
                    <div>
                      <span>Invoice Total</span>
                      <b>{lkr(chosenInvoice.total)}</b>
                    </div>
                    <div>
                      <span>Amount Paid</span>
                      <b className="paid-copy">{lkr(chosenInvoice.paid)}</b>
                    </div>
                    <div>
                      <span>Remaining Balance</span>
                      <strong>{lkr(chosenInvoice.balance)}</strong>
                    </div>
                  </div>
                )}
              </>
            )}
          </section>
          {chosenInvoice && (
            <section className="form-card">
              <div className="form-card-title">
                <span>
                  <Banknote size={19} />
                </span>
                <div>
                  <h3>Payment Information</h3>
                  <p>Enter the amount, method and transaction details.</p>
                </div>
              </div>
              <div className="form-grid form-grid-3">
                <Field label="Payment Date" required>
                  <DateInput required value={formDate} onChange={setFormDate} />
                </Field>
                <Field label="Amount Paid (LKR)" required>
                  <input
                    required
                    type="number"
                    min="0.01"
                    step="0.01"
                    max={remaining}
                    value={amount}
                    onChange={(e) => setAmount(Number(e.target.value))}
                  />
                </Field>
                <Field label="Payment Method" required>
                  <Select
                    value={paymentMethod}
                    change={(e) => setPaymentMethod(e.target.value as PaymentMethodCode)}
                  >
                    {PAYMENT_METHODS.map((x) => (
                      <option value={x.value} key={x.value}>
                        {x.label}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="Transaction Reference">
                  <input
                    value={reference}
                    onChange={(e) => setReference(e.target.value)}
                    placeholder="Receipt, card or bank reference"
                  />
                </Field>
                <Field label="Notes" wide>
                  <textarea
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Optional payment notes..."
                  />
                </Field>
              </div>
              {amount > 0 && amount < remaining && (
                <div className="partial-payment-note">
                  <CircleDollarSign size={14} /> Partial payment: {lkr(remaining - amount)} will
                  remain outstanding.
                </div>
              )}
              {amount > 0 && amount >= remaining && (
                <div className="inline-success">
                  <CheckCircle2 size={14} /> This payment will fully settle the invoice.
                </div>
              )}
            </section>
          )}
          <div className="form-actions">
            <button type="button" onClick={() => setMode("list")}>
              Cancel
            </button>
            {chosenInvoice && (
              <button className="primary-action" type="submit" disabled={saving}>
                <Banknote size={15} /> Record Payment
              </button>
            )}
          </div>
        </form>
        {confirm && chosenInvoice && (
          <PaymentConfirm
            invoice={chosenInvoice}
            amount={amount}
            method={PAYMENT_METHODS.find((x) => x.value === paymentMethod)?.label ?? "Cash"}
            saving={saving}
            close={() => setConfirm(false)}
            save={save}
          />
        )}
      </main>
    );

  if (mode === "details" && selected) {
    const history = selected.invoice
      ? payments.filter((p) => p.invoices.some((i) => i.id === selected.invoice))
      : [selected];
    return (
      <main className="dashboard repair-page finance-page">
        <div className="repair-subheader detail-header no-print">
          <button className="back-button" onClick={() => setMode("list")}>
            <ArrowLeft size={17} />
          </button>
          <div>
            <span>Payments / {selected.id}</span>
            <h2>
              {selected.id} <PaymentStatus status={selected.status} label={selected.statusLabel} />
            </h2>
            <p>
              Received {selected.date} · {selected.customer}
            </p>
          </div>
          <div className="detail-actions">
            <button onClick={() => notify("Payment receipt PDF downloaded")}>
              <Download size={15} /> Download
            </button>
            <button className="primary-action" onClick={() => window.print()}>
              <Printer size={15} /> Print Receipt
            </button>
          </div>
        </div>
        <article className="payment-receipt">
          <header>
            <div>
              <span className={systemLogo ? "receipt-logo has-logo" : "receipt-logo"}>
                {systemLogo ? (
                  <img src={systemLogo} alt="Garage logo" className="receipt-logo-img" />
                ) : (
                  <ReceiptText size={23} />
                )}
              </span>
              <div>
                <h3>{businessName}</h3>
                <p>wakwella, Sri Lanka · 011 281 4500</p>
              </div>
            </div>
            <div>
              <small>PAYMENT RECEIPT</small>
              <strong>{selected.id}</strong>
            </div>
          </header>
          <div className="receipt-paid">
            <CheckCircle2 size={26} />
            <span>Payment Received</span>
            <strong>{lkr(selected.amount)}</strong>
            <p>Thank you for your payment</p>
          </div>
          <section className="receipt-grid">
            <div>
              <span>Received From</span>
              <b>{selected.customer}</b>
              <small>{selected.phone}</small>
            </div>
            <div>
              <span>Payment Date</span>
              <b>{selected.date}</b>
              <small>Recorded by {selected.receivedBy || businessName}</small>
            </div>
            <div>
              <span>Invoice Number</span>
              <b>{selected.invoice || "Unallocated"}</b>
              <small>
                {selected.invoiceType || "Customer invoice"}
                {selected.invoiceStatusLabel ? ` · ${selected.invoiceStatusLabel}` : ""}
              </small>
            </div>
            <div>
              <span>Payment Method</span>
              <b>{selected.methodLabel}</b>
              <small>
                {selected.paymentTypeLabel} · {selected.reference || "No reference"}
              </small>
            </div>
          </section>
          <div className="receipt-summary">
            <div>
              <span>Invoice Total</span>
              <b>{lkr(selected.invoiceTotal)}</b>
            </div>
            <div>
              <span>Payment Amount</span>
              <b className="paid-copy">{lkr(selected.amount)}</b>
            </div>
            <div>
              <span>Remaining Balance</span>
              <strong>{lkr(selected.invoiceBalance)}</strong>
            </div>
          </div>
          <footer>
            <div>
              <span />
              <b>Customer Signature</b>
            </div>
            <div>
              <span />
              <b>Authorized Signature</b>
            </div>
            <p>This receipt confirms payment received by {businessName}.</p>
          </footer>
        </article>
        <section className="panel payment-history-panel no-print">
          <div className="repair-table-heading">
            <div>
              <h3>Invoice Payment History</h3>
              <p>All payments recorded against {selected.invoice || selected.id}</p>
            </div>
          </div>
          <table className="customer-history-table">
            <thead>
              <tr>
                <th>Payment ID</th>
                <th>Date</th>
                <th>Method</th>
                <th>Reference</th>
                <th>Amount</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {history.map((payment) => (
                <tr key={payment.numericId}>
                  <td>
                    <button className="inventory-code" onClick={() => openDetails(payment)}>
                      {payment.id}
                    </button>
                  </td>
                  <td>{payment.date}</td>
                  <td>{payment.methodLabel}</td>
                  <td>{payment.reference || "—"}</td>
                  <td>
                    <b className="paid-copy">{lkr(payment.amount)}</b>
                  </td>
                  <td>
                    <PaymentStatus status={payment.status} label={payment.statusLabel} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </main>
    );
  }

  return (
    <main className="dashboard repair-page finance-page">
      <div className="repair-header">
        <div>
          <h2>Payments Management</h2>
          <p>Record customer collections and review invoice payment history.</p>
        </div>
        <button className="new-job-button" onClick={openForm}>
          <Banknote size={16} /> Record Payment
        </button>
      </div>
      <section className="repair-summary">
        {[
          [
            "Total Payments Received",
            lkr(summary?.totalReceived ?? 0),
            `${summary?.monthPaymentCount ?? 0} payments this month · ${summary?.directSaleCount ?? 0} direct sale`,
            CircleDollarSign,
            "blue",
          ],
          [
            "Outstanding Amount",
            lkr(summary?.outstandingAmount ?? 0),
            `${summary?.outstandingInvoiceCount ?? 0} invoices with balances`,
            CreditCard,
            "orange",
          ],
          [
            "Partial Payments",
            summary?.partialPaymentCount ?? 0,
            `${summary?.partialInvoiceCount ?? 0} invoices still carrying a balance`,
            WalletCards,
            "violet",
          ],
          [
            "Today's Collections",
            lkr(summary?.todayCollections ?? 0),
            `${summary?.todayCount ?? 0} payments today`,
            Banknote,
            "green",
          ],
        ].map(([a, b, c, I, t]) => {
          const Icon = I as typeof Banknote;
          return (
            <article key={a as string}>
              <span className={t as string}>
                <Icon size={20} />
              </span>
              <div>
                <small>{a as string}</small>
                <strong>{b as string | number}</strong>
                <p>{c as string}</p>
              </div>
            </article>
          );
        })}
      </section>
      <section className="panel entity-panel">
        <div className="payment-filters">
          <label className="job-search">
            <Search size={15} />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search payment, customer, invoice or reference..."
            />
          </label>
          <FilterSelect
            label="Date"
            value={date}
            set={setDate}
            options={["All Dates", "This Month", "Today", "This Week", "Last Month"]}
          />
          <FilterSelect
            label="Customer"
            value={customer}
            set={setCustomer}
            options={["All Customers", ...new Set(payments.map((x) => x.customer))]}
          />
          <FilterSelect
            label="Payment Method"
            value={method}
            set={setMethod}
            options={["All Methods", ...PAYMENT_METHODS.map((x) => x.label)]}
          />
          <FilterSelect
            label="Status"
            value={status}
            set={setStatus}
            options={["All Statuses", "Completed", "Pending", "Reversed"]}
          />
          <button
            className="filter-button"
            onClick={() => {
              setSearch("");
              setDate("All Dates");
              setCustomer("All Customers");
              setMethod("All Methods");
              setStatus("All Statuses");
            }}
          >
            <Filter size={15} />
          </button>
        </div>
        <div className="payment-method-strip">
          <div className="payment-method-strip-head">
            <span>
              <WalletCards size={14} /> All Payment Methods
            </span>
            <small>All-time collections across every payment source</small>
          </div>
          <div className="payment-method-chips">
            {(
              summary?.methods ??
              PAYMENT_METHODS.map((x) => ({
                method: x.value,
                label: x.label,
                amount: 0,
                count: 0,
              }))
            ).map((item) => (
              <button
                key={item.method}
                type="button"
                className={method === item.label ? "payment-method-chip active" : "payment-method-chip"}
                onClick={() => setMethod(method === item.label ? "All Methods" : item.label)}
              >
                <PaymentMethodIcon method={item.method} />
                <span>
                  <b>{item.label}</b>
                  <small>{item.count} payments</small>
                </span>
                <strong>{lkr(item.amount)}</strong>
              </button>
            ))}
          </div>
        </div>
        <div className="repair-table-heading">
          <div>
            <h3>Payment Register</h3>
            <p>
              Showing {filtered.length} of {payments.length} payments
              {customer !== "All Customers" || method !== "All Methods"
                ? " after filters"
                : ""}
            </p>
          </div>
        </div>
        <div className="table-scroll">
          <table className="repair-table payment-table">
            <thead>
              <tr>
                <th>Payment ID</th>
                <th>Date</th>
                <th>Customer</th>
                <th>Invoice ID</th>
                <th>Payment Method</th>
                <th>Amount</th>
                <th>Reference</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {filtered.map((p) => (
                <tr key={p.numericId}>
                  <td>
                    <button className="inventory-code" onClick={() => openDetails(p)}>
                      {p.id}
                    </button>
                  </td>
                  <td>{p.date}</td>
                  <td>
                    <b>{p.customer}</b>
                    <small>{p.phone}</small>
                  </td>
                  <td>
                    <button className="inventory-code">{p.invoice || "—"}</button>
                    {p.invoiceType && <small className="payment-source">{p.invoiceType}</small>}
                  </td>
                  <td>
                    <PaymentMethodBadge method={p.method} label={p.methodLabel} />
                  </td>
                  <td>
                    <b className="paid-copy">{lkr(p.amount)}</b>
                    <small className={`payment-type ${p.paymentType.toLowerCase()}`}>
                      {p.paymentTypeLabel}
                    </small>
                  </td>
                  <td>{p.reference || "—"}</td>
                  <td>
                    <PaymentStatus status={p.status} label={p.statusLabel} />
                  </td>
                  <td className="action-cell">
                    <button
                      className="row-menu"
                      onClick={() => setMenu(menu === p.numericId ? null : p.numericId)}
                    >
                      <MoreHorizontal size={17} />
                    </button>
                    {menu === p.numericId && (
                      <div className="job-actions-menu">
                        <button onClick={() => openDetails(p)}>
                          <Eye size={14} /> View Payment
                        </button>
                        <button onClick={() => notify("Receipt sent to printer")}>
                          <Printer size={14} /> Print Receipt
                        </button>
                        <button onClick={() => notify("Receipt downloaded")}>
                          <Download size={14} /> Download
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
              {!filtered.length && (
                <tr>
                  <td colSpan={9} className="no-jobs">
                    <ReceiptText size={24} />
                    <b>
                      {loading
                        ? "Loading payments…"
                        : loadError
                          ? "Unable to load payments"
                          : "No payments found"}
                    </b>
                    <span>{loadError || "Try changing or resetting the filters."}</span>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="repair-pagination">
          <span>
            Showing 1–{filtered.length} of {filtered.length} payments
          </span>
          <div>
            <button disabled aria-label="Previous page"><ChevronLeft size={14} /></button>
            <button className="active">1</button>
            <button disabled aria-label="Next page"><ChevronRight size={14} /></button>
          </div>
        </div>
      </section>
    </main>
  );
}

function PaymentMethodIcon({ method }: { method: PaymentMethodCode }) {
  switch (method) {
    case "CASH":
      return <Banknote size={13} />;
    case "CARD":
      return <CreditCard size={13} />;
    case "BANK_TRANSFER":
      return <Landmark size={13} />;
    case "CHEQUE":
      return <FileText size={13} />;
    default:
      return <WalletCards size={13} />;
  }
}

function PaymentMethodBadge({
  method,
  label,
}: {
  method: PaymentMethodCode;
  label: string;
}) {
  return (
    <span className="method-badge">
      <PaymentMethodIcon method={method} />
      {label}
    </span>
  );
}

function Field({
  label,
  required,
  wide,
  children,
}: {
  label: string;
  required?: boolean;
  wide?: boolean;
  children: React.ReactNode;
}) {
  return (
    <label className={`job-field ${wide ? "wide" : ""}`}>
      <span>
        {label} {required && <em>*</em>}
      </span>
      {children}
    </label>
  );
}

function Select({
  value,
  change,
  disabled,
  children,
}: {
  value: string;
  change: React.ChangeEventHandler<HTMLSelectElement>;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <span className="job-select-wrap">
      <select value={value} onChange={change} disabled={disabled}>
        {children}
      </select>
      <ChevronDown size={14} />
    </span>
  );
}

function FilterSelect({
  label,
  value,
  set,
  options,
}: {
  label: string;
  value: string;
  set: (x: string) => void;
  options: string[];
}) {
  return (
    <label>
      <span>{label}</span>
      <select value={value} onChange={(e) => set(e.target.value)}>
        {options.map((x) => (
          <option key={x}>{x}</option>
        ))}
      </select>
      <ChevronDown size={13} />
    </label>
  );
}

function PaymentStatus({ status, label }: { status: string; label?: string }) {
  const tone = status === "COMPLETED" ? "active" : status === "PENDING" ? "pending" : "rejected";
  return (
    <span className={`entity-status ${tone}`}>
      <i />
      {label ?? status}
    </span>
  );
}

function PaymentConfirm({
  invoice,
  amount,
  method,
  saving,
  close,
  save,
}: {
  invoice: OutstandingInvoiceApi;
  amount: number;
  method: string;
  saving: boolean;
  close: () => void;
  save: () => void;
}) {
  return (
    <div className="modal-backdrop" onMouseDown={close}>
      <div className="modal-card" onMouseDown={(e) => e.stopPropagation()}>
        <button className="modal-close" onClick={close}>
          <X size={18} />
        </button>
        <span className="modal-icon">
          <Banknote size={22} />
        </span>
        <h3>Confirm Payment</h3>
        <p>
          Record {lkr(amount)} against {invoice.id} using {method}?
        </p>
        <div className="confirm-total">
          <span>Balance after payment</span>
          <strong>{lkr(invoice.balance - amount)}</strong>
        </div>
        <div className="modal-actions">
          <button onClick={close} disabled={saving}>
            Review
          </button>
          <button onClick={save} disabled={saving}>
            {saving ? "Saving…" : "Confirm Payment"}
          </button>
        </div>
      </div>
    </div>
  );
}
