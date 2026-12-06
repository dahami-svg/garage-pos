import { FormEvent, useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  CalendarDays,
  Car,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleDollarSign,
  ClipboardCheck,
  ClipboardList,
  Clock3,
  Edit3,
  Eye,
  FilePlus2,
  FileText,
  Filter,
  Mail,
  MapPin,
  MoreHorizontal,
  Package,
  Phone,
  Plus,
  Printer,
  Receipt,
  RotateCcw,
  Save,
  Search,
  Settings2,
  Tag,
  Trash2,
  User,
  UserCheck,
  Wrench,
  X,
} from "lucide-react";

const API_URL = "http://localhost:5000/api";

type RepairJobsProps = {
  notify: (message: string) => void;
  can?: (permissionKey: string) => boolean;
  roles?: string[];
};

type PageMode = "list" | "create" | "details";

type Priority = "Low" | "Medium" | "High" | "Urgent";

const STATUS_OPTIONS = [
  "Received",
  "Inspection",
  "Waiting for Approval",
  "In Progress",
  "Waiting for Parts",
  "Quality Check",
  "Completed",
  "Delivered",
];

const PRIORITY_OPTIONS: Priority[] = ["Low", "Medium", "High", "Urgent"];

const SERVICE_OPTIONS = [
  "General Repair",
  "Full Service",
  "Engine Repair",
  "Electrical Repair",
  "Body Repair",
  "Other",
];

const TIMELINE_STAGES = [
  "Received",
  "Inspection",
  "Waiting for Approval",
  "In Progress",
  "Quality Check",
  "Completed",
  "Delivered",
];

type RepairJob = {
  numericId: string;
  id: string;
  date: string;
  receivedAt: string;
  customerId: string | null;
  customer: string;
  phone: string;
  vehicleId: string | null;
  reg: string;
  type: string;
  model: string;
  mechanicId: string | null;
  mechanic: string;
  initials: string;
  priority: Priority;
  status: string;
  statusCode: string;
  cost: number;
  expectedCompletion: string | null;
  createdAt: string;
};

type RepairJobPart = {
  id: string;
  partId?: string;
  code: string;
  name: string;
  condition: string;
  conditionCode?: "BRAND_NEW" | "RECONDITIONED";
  quantity: number;
  unitPrice: number;
  subtotal: number;
  stockStatus: "REQUESTED" | "ISSUED" | "RETURNED" | string;
  availableStock?: number;
};

type RepairInvoiceSummary = {
  id: string;
  code: string;
  status: string;
  subtotal: number;
  discount: number;
  additionalCharges: number;
  total: number;
  paid: number;
  balance: number;
  notes: string;
  items: Array<{ id: string; description: string; type: string; quantity: number; unitPrice: number; subtotal: number }>;
  payments: Array<{ id: string; code: string; date: string; amount: number; method: string; status: string }>;
} | null;

type RepairJobLabour = {
  id: string;
  description: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
};

type RepairJobHistoryItem = {
  id: string;
  status: string;
  oldStatus: string | null;
  notes: string;
  changedBy: string;
  changedAt: string;
};

type RepairJobDetail = RepairJob & {
  email: string;
  address: string;
  complaint: string;
  inspectionNotes: string;
  additionalNotes: string;
  make: string;
  year: number | null;
  colour: string;
  chassis: string;
  engine: string;
  services: string;
  parts: RepairJobPart[];
  labour: RepairJobLabour[];
  history: RepairJobHistoryItem[];
  partsTotal: number;
  labourTotal: number;
  estimatedTotal: number;
  invoice?: RepairInvoiceSummary;
};

type CustomerOption = {
  id: string;
  name: string;
  phone: string;
  email: string;
  address: string;
};

type VehicleOption = {
  id: string;
  reg: string;
  model: string;
  make: string;
  type: string;
  customerId: string;
  customerName: string;
};

type MechanicOption = {
  id: string;
  name: string;
  designation: string;
};

type PartOption = {
  id: string;
  code: string;
  name: string;
  sellingPrice: number;
  newQty: number;
  reconQty: number;
  active: boolean;
};

type Options = {
  walkInCustomerId?: string;
  customers: CustomerOption[];
  vehicles: VehicleOption[];
  mechanics: MechanicOption[];
  parts: PartOption[];
  vehicleTypes: string[];
};

const EMPTY_OPTIONS: Options = {
  walkInCustomerId: "",
  customers: [],
  vehicles: [],
  mechanics: [],
  parts: [],
  vehicleTypes: [],
};

type PartDraft = {
  partId: string;
  condition: "BRAND_NEW" | "RECONDITIONED";
  quantity: string;
  unitPrice: string;
  reason: string;
};

function emptyPartDraft(): PartDraft {
  return { partId: "", condition: "BRAND_NEW", quantity: "1", unitPrice: "", reason: "" };
}

type JobForm = {
  customerMode: "existing" | "new";
  customerId: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  customerAddress: string;
  vehicleMode: "existing" | "new";
  vehicleId: string;
  registration: string;
  model: string;
  make: string;
  vehicleType: string;
  year: string;
  colour: string;
  receivedDate: string;
  expectedCompletion: string;
  priority: Priority;
  mechanicId: string;
  services: string;
  complaint: string;
  inspectionNotes: string;
  additionalNotes: string;
  estimatedCost: string;
};

function pad(value: number) {
  return String(value).padStart(2, "0");
}

function nowDateTimeLocal() {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function dateInDays(days: number) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function emptyForm(): JobForm {
  return {
    customerMode: "existing",
    customerId: "",
    customerName: "",
    customerPhone: "",
    customerEmail: "",
    customerAddress: "",
    vehicleMode: "new",
    vehicleId: "",
    registration: "",
    model: "",
    make: "",
    vehicleType: "Car",
    year: "",
    colour: "",
    receivedDate: nowDateTimeLocal(),
    expectedCompletion: dateInDays(3),
    priority: "Medium",
    mechanicId: "",
    services: "General Repair",
    complaint: "",
    inspectionNotes: "",
    additionalNotes: "",
    estimatedCost: "",
  };
}

const lkr = (n: number) => `LKR ${Math.round(n).toLocaleString("en-LK")}`;

function formatHistoryDate(iso: string) {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Colombo",
  });
}

function JobBadge({ status }: { status: string }) {
  const tone =
    status === "Completed" || status === "Delivered"
      ? "success"
      : status === "In Progress" || status === "Inspection" || status === "Quality Check"
        ? "info"
        : status === "Waiting for Parts"
          ? "danger"
          : status === "Waiting for Approval"
            ? "warning"
            : "neutral";
  return (
    <span className={`job-status ${tone}`}>
      <span />
      {status}
    </span>
  );
}

function Field({
  label,
  required,
  children,
  wide,
}: {
  label: string;
  required?: boolean;
  children: React.ReactNode;
  wide?: boolean;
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
  onChange,
  disabled,
  children,
}: {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <span className="job-select-wrap">
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        disabled={disabled}
      >
        {children}
      </select>
      <ChevronDown size={14} />
    </span>
  );
}

export default function RepairJobs({ notify, can, roles }: RepairJobsProps) {
  const [mode, setMode] = useState<PageMode>("list");
  const [jobs, setJobs] = useState<RepairJob[]>([]);
  const [options, setOptions] = useState<Options>(EMPTY_OPTIONS);
  const [detail, setDetail] = useState<RepairJobDetail | null>(null);
  const [form, setForm] = useState<JobForm>(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingCode, setEditingCode] = useState<string | null>(null);
  const [nextJobCode, setNextJobCode] = useState("");
  const [formError, setFormError] = useState("");
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("All Statuses");
  const [mechanic, setMechanic] = useState("All Mechanics");
  const [date, setDate] = useState("This Month");
  const [actionJob, setActionJob] = useState<string | null>(null);
  const [statusUpdate, setStatusUpdate] = useState("");
  const [assignMechanicId, setAssignMechanicId] = useState("");
  const [savingStatus, setSavingStatus] = useState(false);
  const [savingMechanic, setSavingMechanic] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [partDraft, setPartDraft] = useState<PartDraft>(emptyPartDraft);
  const [editingPartId, setEditingPartId] = useState<string | null>(null);
  const [savingPart, setSavingPart] = useState(false);
  const [savingInvoice, setSavingInvoice] = useState(false);
  const [invoiceDraft, setInvoiceDraft] = useState({ discount: "", additionalCharges: "", notes: "" });

  // Action-level permissions. Module access is already enforced by the page
  // gate in App.tsx; these flags additionally hide destructive actions that
  // the backend restricts to Administrators and Managers.
  const canEditJob =
    typeof can === "function" && (can("repairs.view") || can("sales.view"));
  const canEditParts =
    canEditJob ||
    (typeof can === "function" && can("inventory.view"));
  const canIssueStock =
    typeof can === "function" && (can("sales.view") || can("inventory.view"));
  // Selling prices belong to the cashier; mechanics may only request parts.
  const canSetPrice =
    typeof can === "function" && (can("sales.view") || can("repairs.manage"));
  // Invoice amendments are restricted to the sales/cashier module.
  const canManageInvoice = typeof can === "function" && can("sales.view");
  const canAmendInvoice =
    canEditParts &&
    Array.isArray(roles) &&
    (roles.includes("Administrator") || roles.includes("Manager"));
  const canDeleteRepairs =
    canEditJob &&
    Array.isArray(roles) &&
    (roles.includes("Administrator") || roles.includes("Manager"));
  const invoiceLocked =
    detail?.invoice?.status === "PAID" || detail?.invoice?.status === "CANCELLED";

  async function loadJobs() {
    try {
      const res = await fetch(`${API_URL}/repair-jobs`, { credentials: "include" });
      const data = await res.json();
      if (res.ok && data.success) {
        setJobs(Array.isArray(data.data) ? data.data : []);
      } else if (res.status === 401) {
        notify("Please sign in to view repair jobs.");
      } else {
        notify(data.message || "Unable to load repair jobs.");
      }
    } catch {
      notify("Unable to reach the server. Please check the backend.");
    } finally {
      setLoaded(true);
    }
  }

  async function loadOptions() {
    try {
      const res = await fetch(`${API_URL}/repair-jobs/options`, { credentials: "include" });
      const data = await res.json();
      if (res.ok && data.success) {
        setOptions({
          walkInCustomerId: data.data.walkInCustomerId ?? "",
          customers: data.data.customers ?? [],
          vehicles: data.data.vehicles ?? [],
          mechanics: data.data.mechanics ?? [],
          parts: data.data.parts ?? [],
          vehicleTypes: data.data.vehicleTypes ?? [],
        });
      }
    } catch {
      /* options stay empty; user can still create new records */
    }
  }

  async function loadNextJobCode() {
    try {
      const res = await fetch(`${API_URL}/repair-jobs/next-code`, { credentials: "include" });
      const data = await res.json();
      if (res.ok && data.success) {
        setNextJobCode(data.data.jobCode ?? "");
      }
    } catch {
      /* keep the placeholder when the preview is unavailable */
    }
  }

  useEffect(() => {
    loadJobs();
    loadOptions();
    loadNextJobCode();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filteredJobs = useMemo(() => {
    const term = search.trim().toLowerCase();
    return jobs.filter((job) => {
      const matchesSearch =
        !term ||
        [job.id, job.customer, job.reg, job.model, job.mechanic].some((value) =>
          value?.toLowerCase().includes(term),
        );
      const matchesStatus = status === "All Statuses" || job.status === status;
      const matchesMechanic = mechanic === "All Mechanics" || job.mechanic === mechanic;
      return matchesSearch && matchesStatus && matchesMechanic && matchesDate(job, date);
    });
  }, [jobs, search, status, mechanic, date]);

  const summary = useMemo(() => {
    const total = jobs.length;
    const active = jobs.filter((job) => job.status !== "Completed" && job.status !== "Delivered")
      .length;
    const waiting = jobs.filter((job) => job.status === "Waiting for Approval").length;
    const completed = jobs.filter(
      (job) => job.status === "Completed" || job.status === "Delivered",
    ).length;

    return [
      {
        label: "Total Jobs",
        value: String(total),
        note: "All recorded jobs",
        icon: ClipboardList,
        tone: "blue",
      },
      {
        label: "Active Jobs",
        value: String(active),
        note: `${active} in workshop`,
        icon: Wrench,
        tone: "violet",
      },
      {
        label: "Waiting for Approval",
        value: String(waiting),
        note: "Needs customer approval",
        icon: Clock3,
        tone: "orange",
      },
      {
        label: "Completed Jobs",
        value: String(completed),
        note: "Completed or delivered",
        icon: ClipboardCheck,
        tone: "green",
      },
    ];
  }, [jobs]);

  const mechanicOptions = useMemo(
    () => Array.from(new Set(jobs.map((job) => job.mechanic))).sort(),
    [jobs],
  );

  function updateForm(patch: Partial<JobForm>) {
    setForm((current) => ({ ...current, ...patch }));
  }

  function openForm() {
    const walkIn = options.customers.find((item) => item.id === options.walkInCustomerId);
    const blank = emptyForm();
    setForm(
      walkIn
        ? {
            ...blank,
            customerMode: "existing",
            customerId: walkIn.id,
            customerName: walkIn.name,
            customerPhone: walkIn.phone,
            customerEmail: walkIn.email,
            customerAddress: walkIn.address,
          }
        : { ...blank, customerMode: "new" },
    );
    setEditingId(null);
    setEditingCode(null);
    setFormError("");
    setMode("create");
    setActionJob(null);
    void loadNextJobCode();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function startEdit(job: RepairJobDetail) {
    setForm({
      customerMode: "existing",
      customerId: job.customerId ?? "",
      customerName: job.customer,
      customerPhone: job.phone,
      customerEmail: job.email,
      customerAddress: job.address,
      vehicleMode: "existing",
      vehicleId: job.vehicleId ?? "",
      registration: job.reg,
      model: job.model,
      make: job.make,
      vehicleType: job.type,
      year: job.year ? String(job.year) : "",
      colour: job.colour,
      receivedDate: job.receivedAt || nowDateTimeLocal(),
      expectedCompletion: job.expectedCompletion ?? "",
      priority: job.priority,
      mechanicId: job.mechanicId ?? "",
      services: job.services || "General Repair",
      complaint: job.complaint,
      inspectionNotes: job.inspectionNotes,
      additionalNotes: job.additionalNotes,
      estimatedCost: job.cost ? String(job.cost) : "",
    });
    setEditingId(job.numericId);
    setEditingCode(job.id);
    setFormError("");
    setMode("create");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function selectCustomer(id: string) {
    const customer = options.customers.find((item) => item.id === id);
    updateForm({
      customerId: id,
      customerName: customer?.name ?? "",
      customerPhone: customer?.phone ?? "",
      customerEmail: customer?.email ?? "",
      customerAddress: customer?.address ?? "",
    });
  }

  function selectVehicle(id: string) {
    const vehicle = options.vehicles.find((item) => item.id === id);
    if (!vehicle) {
      updateForm({ vehicleId: id });
      return;
    }
    const customer = options.customers.find((item) => item.id === vehicle.customerId);
    updateForm({
      vehicleId: id,
      registration: vehicle.reg,
      model: vehicle.model,
      make: vehicle.make,
      vehicleType: vehicle.type,
      customerMode: customer ? "existing" : form.customerMode,
      customerId: customer ? customer.id : form.customerId,
      customerName: customer ? customer.name : vehicle.customerName || form.customerName,
      customerPhone: customer ? customer.phone : form.customerPhone,
      customerEmail: customer ? customer.email : form.customerEmail,
      customerAddress: customer ? customer.address : form.customerAddress,
    });
  }

  async function handleSubmit(event: FormEvent, draft = false) {
    event.preventDefault();
    setFormError("");

    if (!editingId) {
      if (form.customerMode === "existing") {
        if (!form.customerId) {
          setFormError("Please select a customer.");
          return;
        }
      } else {
        if (!form.customerName.trim()) {
          setFormError("Customer name is required.");
          return;
        }
        if (!form.customerPhone.trim()) {
          setFormError("Customer phone number is required.");
          return;
        }
      }

      if (form.vehicleMode === "existing") {
        if (!form.vehicleId) {
          setFormError("Please select a vehicle.");
          return;
        }
      } else if (!form.registration.trim()) {
        setFormError("Vehicle registration number is required.");
        return;
      }

      // Customer complaint is optional.
    }

    setLoading(true);

    try {
      const repairFields = {
        expectedCompletion: form.expectedCompletion,
        priority: form.priority,
        mechanicId: form.mechanicId || undefined,
        services: form.services,
        complaint: form.complaint,
        inspectionNotes: form.inspectionNotes,
        additionalNotes: form.additionalNotes,
        estimatedCost: form.estimatedCost ? Number(form.estimatedCost) : 0,
      };

      const body = editingId
        ? repairFields
        : {
          customer:
            form.customerMode === "existing"
              ? { id: form.customerId }
              : {
                fullName: form.customerName,
                phone: form.customerPhone,
                email: form.customerEmail,
                address: form.customerAddress,
              },
          vehicle:
            form.vehicleMode === "existing"
              ? { id: form.vehicleId }
              : {
                registrationNumber: form.registration,
                model: form.model,
                make: form.make,
                typeName: form.vehicleType,
                year: form.year ? Number(form.year) : null,
                colour: form.colour,
              },
          receivedAt: form.receivedDate,
          ...repairFields,
        };

      const res = await fetch(
        editingId ? `${API_URL}/repair-jobs/${editingId}` : `${API_URL}/repair-jobs`,
        {
          method: editingId ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify(body),
        },
      );

      const data = await res.json();
      if (!res.ok || !data.success) {
        setFormError(data.message || "Unable to save the repair job.");
        return;
      }

      notify(
        editingId
          ? `${data.data.id} updated successfully`
          : draft
            ? `${data.data.id} saved as draft`
            : `${data.data.id} created successfully`,
      );
      await loadJobs();
      await loadOptions();
      setForm(emptyForm());
      setEditingId(null);
      setEditingCode(null);
      void loadNextJobCode();
      setMode("list");
    } catch {
      setFormError("Unable to reach the server. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  function applyDetail(data: RepairJobDetail) {
    setDetail(data);
    setStatusUpdate(data.status);
    setAssignMechanicId(data.mechanicId ?? "");
    setInvoiceDraft({
      discount: data.invoice ? String(data.invoice.discount) : "",
      additionalCharges: data.invoice ? String(data.invoice.additionalCharges) : "",
      notes: data.invoice?.notes ?? "",
    });
    setPartDraft(emptyPartDraft());
    setEditingPartId(null);
  }

  async function openDetails(job: RepairJob, thenEdit = false) {
    setActionJob(null);
    setMode("details");
    setDetail(null);
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/repair-jobs/${job.numericId}`, {
        credentials: "include",
      });
      const data = await res.json();
      if (res.ok && data.success) {
        applyDetail(data.data);
        if (thenEdit) startEdit(data.data);
      } else {
        notify(data.message || "Unable to load repair job.");
        setMode("list");
      }
    } catch {
      notify("Unable to reach the server.");
      setMode("list");
    } finally {
      setLoading(false);
    }
  }

  async function refreshDetail(id: string) {
    const res = await fetch(`${API_URL}/repair-jobs/${id}`, { credentials: "include" });
    const data = await res.json();
    if (res.ok && data.success) {
      applyDetail(data.data);
    }
  }

  async function saveStatus() {
    if (!detail) return;
    setSavingStatus(true);
    try {
      const res = await fetch(`${API_URL}/repair-jobs/${detail.numericId}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ status: statusUpdate }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        notify(data.message || "Unable to update status.");
        return;
      }
      notify(`Status changed to ${data.data.status}`);
      await refreshDetail(detail.numericId);
      await loadJobs();
    } catch {
      notify("Unable to reach the server.");
    } finally {
      setSavingStatus(false);
    }
  }

  async function saveMechanic() {
    if (!detail) return;
    setSavingMechanic(true);
    try {
      const res = await fetch(`${API_URL}/repair-jobs/${detail.numericId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ mechanicId: assignMechanicId || null }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        notify(data.message || "Unable to assign mechanic.");
        return;
      }
      notify(`Mechanic assigned: ${data.data.mechanic}`);
      await refreshDetail(detail.numericId);
      await loadJobs();
    } catch {
      notify("Unable to reach the server.");
    } finally {
      setSavingMechanic(false);
    }
  }

  function updatePartDraft(patch: Partial<PartDraft>) {
    setPartDraft((current) => ({ ...current, ...patch }));
  }

  function selectPartForDraft(partId: string) {
    const option = options.parts.find((part) => part.id === partId);
    updatePartDraft({
      partId,
      unitPrice: option ? String(option.sellingPrice) : "",
    });
  }

  function startEditPart(item: RepairJobPart) {
    setEditingPartId(item.id);
    setPartDraft({
      partId: item.partId ?? "",
      condition: item.conditionCode ?? "BRAND_NEW",
      quantity: String(item.quantity),
      unitPrice: String(item.unitPrice),
      reason: "",
    });
  }

  function cancelPartEdit() {
    setEditingPartId(null);
    setPartDraft(emptyPartDraft());
  }

  async function savePart() {
    if (!detail) return;
    if (!editingPartId && !partDraft.partId) {
      notify("Select a part first.");
      return;
    }
    const quantity = Number(partDraft.quantity);
    if (!Number.isInteger(quantity) || quantity <= 0) {
      notify("Enter a valid quantity.");
      return;
    }
    setSavingPart(true);
    try {
      const res = await fetch(
        editingPartId
          ? `${API_URL}/repair-jobs/${detail.numericId}/parts/${editingPartId}`
          : `${API_URL}/repair-jobs/${detail.numericId}/parts`,
        {
          method: editingPartId ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({
            ...(editingPartId ? {} : { partId: partDraft.partId }),
            condition: partDraft.condition,
            quantity,
            unitPrice: partDraft.unitPrice === "" ? undefined : Number(partDraft.unitPrice),
            reason: partDraft.reason || undefined,
          }),
        },
      );
      const data = await res.json();
      if (!res.ok || !data.success) {
        notify(data.message || "Unable to save the requested part.");
        return;
      }
      applyDetail(data.data);
      notify(editingPartId ? "Requested part updated." : "Part requested. Stock has not been deducted yet.");
      await loadJobs();
    } catch {
      notify("Unable to reach the server.");
    } finally {
      setSavingPart(false);
    }
  }

  async function removePart(item: RepairJobPart) {
    if (!detail) return;
    if (!window.confirm(`Remove requested part ${item.name} (${item.code})?`)) return;
    setSavingPart(true);
    try {
      const res = await fetch(`${API_URL}/repair-jobs/${detail.numericId}/parts/${item.id}`, {
        method: "DELETE",
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        notify(data.message || "Unable to remove the requested part.");
        return;
      }
      applyDetail(data.data);
      notify("Requested part removed.");
      await loadJobs();
    } catch {
      notify("Unable to reach the server.");
    } finally {
      setSavingPart(false);
    }
  }

  async function issuePart(item: RepairJobPart) {
    if (!detail) return;
    const entered = window.prompt(`Quantity to issue (requested ${item.quantity}).`, String(item.quantity));
    if (entered === null) return;
    const quantity = Number(entered);
    if (!Number.isInteger(quantity) || quantity <= 0 || quantity > item.quantity) {
      notify(`Enter a quantity between 1 and ${item.quantity}.`);
      return;
    }
    if (!window.confirm(`Issue ${quantity} × ${item.name}? Stock will be deducted and the repair invoice updated.`)) {
      return;
    }
    setSavingPart(true);
    try {
      const res = await fetch(`${API_URL}/repair-jobs/${detail.numericId}/parts/${item.id}/issue`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ quantity }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        notify(data.message || "Unable to issue the part.");
        return;
      }
      applyDetail(data.data);
      notify("Part issued, stock deducted and invoice updated.");
      await Promise.all([loadJobs(), loadOptions()]);
    } catch {
      notify("Unable to reach the server.");
    } finally {
      setSavingPart(false);
    }
  }

  async function returnPart(item: RepairJobPart) {
    if (!detail) return;
    const entered = window.prompt(`Quantity to return (issued ${item.quantity}).`, String(item.quantity));
    if (entered === null) return;
    const quantity = Number(entered);
    if (!Number.isInteger(quantity) || quantity <= 0 || quantity > item.quantity) {
      notify(`Enter a quantity between 1 and ${item.quantity}.`);
      return;
    }
    if (!window.confirm(`Return ${quantity} × ${item.name} to stock? The repair invoice will be recalculated.`)) {
      return;
    }
    setSavingPart(true);
    try {
      const res = await fetch(`${API_URL}/repair-jobs/${detail.numericId}/parts/${item.id}/return`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ quantity }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        notify(data.message || "Unable to return the part.");
        return;
      }
      applyDetail(data.data);
      notify("Part returned, stock restored and invoice recalculated.");
      await Promise.all([loadJobs(), loadOptions()]);
    } catch {
      notify("Unable to reach the server.");
    } finally {
      setSavingPart(false);
    }
  }

  async function saveInvoice() {
    if (!detail) return;
    setSavingInvoice(true);
    try {
      const res = await fetch(`${API_URL}/repair-jobs/${detail.numericId}/invoice`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          discount: invoiceDraft.discount === "" ? 0 : Number(invoiceDraft.discount),
          additionalCharges: invoiceDraft.additionalCharges === "" ? 0 : Number(invoiceDraft.additionalCharges),
          notes: invoiceDraft.notes,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        notify(data.message || "Unable to update the repair invoice.");
        return;
      }
      if (data.data) applyDetail(data.data);
      else await refreshDetail(detail.numericId);
      notify("Repair invoice totals updated.");
      await loadJobs();
    } catch {
      notify("Unable to reach the server.");
    } finally {
      setSavingInvoice(false);
    }
  }

  async function deleteJob(id: string) {
    if (!detail) return;
    if (!window.confirm(`Delete repair job ${detail.id}? This cannot be undone.`)) return;
    setDeleting(true);
    try {
      const res = await fetch(`${API_URL}/repair-jobs/${id}`, {
        method: "DELETE",
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        notify(data.message || "Unable to delete repair job.");
        return;
      }
      notify(`${detail.id} deleted`);
      setDetail(null);
      setMode("list");
      await loadJobs();
    } catch {
      notify("Unable to reach the server.");
    } finally {
      setDeleting(false);
    }
  }

  /* ----------------------------- Create / Edit ---------------------------- */

  if (mode === "create") {
    const editing = Boolean(editingId);
    return (
      <main className="dashboard repair-page">
        <div className="repair-subheader">
          <button className="back-button" onClick={() => setMode("list")}>
            <ArrowLeft size={17} />
          </button>
          <div>
            <span>Repair Jobs / {editing ? editingCode ?? editingId : "New Job"}</span>
            <h2>{editing ? `Edit Repair Job ${editingCode ?? editingId}` : "Create New Repair Job"}</h2>
            <p>
              {editing
                ? "Update the repair details for this job."
                : "Register the vehicle and capture all service requirements."}
            </p>
          </div>
          <span className="draft-indicator">
            {editing ? "Editing saved job" : "Draft · Not saved yet"}
          </span>
        </div>

        <form className="job-form" onSubmit={(event) => handleSubmit(event)}>
          {formError && (
            <div className="login-error" role="alert">
              <span>{formError}</span>
            </div>
          )}

          <section className="form-card">
            <div className="form-card-title">
              <span>
                <User size={19} />
              </span>
              <div>
                <h3>Customer Information</h3>
                <p>Select an existing customer or register a new customer.</p>
              </div>
            </div>

            {!editing && (
              <div className="mode-tabs">
                <button
                  type="button"
                  className={form.customerMode === "existing" ? "active" : ""}
                  onClick={() => updateForm({ customerMode: "existing" })}
                >
                  Existing Customer
                </button>
                <button
                  type="button"
                  className={form.customerMode === "new" ? "active" : ""}
                  onClick={() => updateForm({ customerMode: "new" })}
                >
                  Register New Customer
                </button>
              </div>
            )}

            <div className="form-grid">
              {form.customerMode === "existing" && !editing && (
                <Field label="Select Customer" required wide>
                  <Select value={form.customerId} onChange={selectCustomer}>
                    <option value="">Select a customer…</option>
                    {options.customers.map((customer) => (
                      <option key={customer.id} value={customer.id}>
                        {customer.name} — {customer.phone}
                      </option>
                    ))}
                  </Select>
                </Field>
              )}

              <Field label="Customer Name" required>
                <input
                  required
                  value={form.customerName}
                  disabled={editing}
                  onChange={(event) => updateForm({ customerName: event.target.value })}
                  placeholder="Full name"
                />
              </Field>
              <Field label="Phone Number" required>
                <input
                  required
                  value={form.customerPhone}
                  disabled={editing}
                  onChange={(event) => updateForm({ customerPhone: event.target.value })}
                  placeholder="07X XXX XXXX"
                />
              </Field>
              <Field label="Email Address">
                <input
                  type="email"
                  value={form.customerEmail}
                  disabled={editing}
                  onChange={(event) => updateForm({ customerEmail: event.target.value })}
                  placeholder="customer@email.com"
                />
              </Field>
              <Field label="Address" wide>
                <input
                  value={form.customerAddress}
                  disabled={editing}
                  onChange={(event) => updateForm({ customerAddress: event.target.value })}
                  placeholder="Street, city and district"
                />
              </Field>
            </div>
          </section>

          <section className="form-card">
            <div className="form-card-title">
              <span>
                <Car size={19} />
              </span>
              <div>
                <h3>Vehicle Information</h3>
                <p>Select a registered vehicle or add a new one.</p>
              </div>
            </div>

            {!editing && (
              <div className="mode-tabs">
                <button
                  type="button"
                  className={form.vehicleMode === "existing" ? "active" : ""}
                  onClick={() => updateForm({ vehicleMode: "existing" })}
                >
                  Existing Vehicle
                </button>
                <button
                  type="button"
                  className={form.vehicleMode === "new" ? "active" : ""}
                  onClick={() => updateForm({ vehicleMode: "new" })}
                >
                  Register New Vehicle
                </button>
              </div>
            )}

            <div className="form-grid form-grid-3">
              {form.vehicleMode === "existing" && !editing && (
                <Field label="Select Vehicle" required wide>
                  <Select value={form.vehicleId} onChange={selectVehicle}>
                    <option value="">Select a vehicle…</option>
                    {options.vehicles.map((vehicle) => (
                      <option key={vehicle.id} value={vehicle.id}>
                        {vehicle.reg} — {vehicle.make} {vehicle.model}
                      </option>
                    ))}
                  </Select>
                </Field>
              )}

              <Field label="Registration Number" required>
                <input
                  required
                  value={form.registration}
                  disabled={editing}
                  onChange={(event) => updateForm({ registration: event.target.value })}
                  placeholder="e.g. CAA-4587"
                />
              </Field>
              <Field label="Vehicle Type">
                <Select
                  value={form.vehicleType}
                  onChange={(value) => updateForm({ vehicleType: value })}
                  disabled={editing}
                >
                  {(options.vehicleTypes.length
                    ? options.vehicleTypes
                    : ["Car", "Van", "Lorry", "Motorbike", "Three-Wheeler", "Other"]
                  ).map((type) => (
                    <option key={type} value={type}>
                      {type}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Make">
                <input
                  value={form.make}
                  disabled={editing}
                  onChange={(event) => updateForm({ make: event.target.value })}
                  placeholder="e.g. Toyota"
                />
              </Field>
              <Field label="Model" required>
                <input
                  required
                  value={form.model}
                  disabled={editing}
                  onChange={(event) => updateForm({ model: event.target.value })}
                  placeholder="e.g. Prius"
                />
              </Field>
              <Field label="Year">
                <input
                  type="number"
                  value={form.year}
                  disabled={editing}
                  onChange={(event) => updateForm({ year: event.target.value })}
                  placeholder="e.g. 2018"
                />
              </Field>
              <Field label="Colour">
                <input
                  value={form.colour}
                  disabled={editing}
                  onChange={(event) => updateForm({ colour: event.target.value })}
                  placeholder="e.g. Pearl White"
                />
              </Field>
            </div>
          </section>

          <section className="form-card">
            <div className="form-card-title">
              <span>
                <Wrench size={19} />
              </span>
              <div>
                <h3>Repair Details</h3>
                <p>Record the complaint, inspection details and job schedule.</p>
              </div>
            </div>
            <div className="form-grid form-grid-3">
              <Field label="Job ID">
                <input value={editing ? editingCode ?? "" : nextJobCode || "Auto-generated"} disabled />
              </Field>
              <Field label="Received Date" required>
                <input
                  required
                  type="datetime-local"
                  value={form.receivedDate}
                  onChange={(event) => updateForm({ receivedDate: event.target.value })}
                  disabled={editing}
                />
              </Field>
              <Field label="Expected Completion">
                <input
                  type="date"
                  value={form.expectedCompletion}
                  onChange={(event) => updateForm({ expectedCompletion: event.target.value })}
                />
              </Field>
              <Field label="Priority" required>
                <Select
                  value={form.priority}
                  onChange={(value) => updateForm({ priority: value as Priority })}
                >
                  {PRIORITY_OPTIONS.map((priority) => (
                    <option key={priority}>{priority}</option>
                  ))}
                </Select>
              </Field>
              <Field label="Assign Mechanic">
                <Select
                  value={form.mechanicId}
                  onChange={(value) => updateForm({ mechanicId: value })}
                >
                  <option value="">Unassigned</option>
                  {options.mechanics.map((mechanicOption) => (
                    <option key={mechanicOption.id} value={mechanicOption.id}>
                      {mechanicOption.name}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Required Services">
                <Select
                  value={form.services}
                  onChange={(value) => updateForm({ services: value })}
                >
                  {SERVICE_OPTIONS.map((service) => (
                    <option key={service}>{service}</option>
                  ))}
                </Select>
              </Field>
              <Field label="Estimated Cost" wide>
                <div className="input-suffix">
                  <input
                    type="number"
                    min="0"
                    value={form.estimatedCost}
                    onChange={(event) => updateForm({ estimatedCost: event.target.value })}
                    placeholder="0"
                  />
                  <span>LKR</span>
                </div>
              </Field>
              <Field label="Customer Complaint" wide>
                <textarea
                  value={form.complaint}
                  onChange={(event) => updateForm({ complaint: event.target.value })}
                  placeholder="Describe the reported issue..."
                />
              </Field>
              <Field label="Initial Inspection Notes" wide>
                <textarea
                  value={form.inspectionNotes}
                  onChange={(event) => updateForm({ inspectionNotes: event.target.value })}
                  placeholder="Record visible issues, diagnostic findings and condition at receipt..."
                />
              </Field>
              <Field label="Additional Notes" wide>
                <textarea
                  value={form.additionalNotes}
                  onChange={(event) => updateForm({ additionalNotes: event.target.value })}
                  placeholder="Add internal notes or special customer requests..."
                />
              </Field>
            </div>
          </section>

          <div className="form-actions">
            <button type="button" onClick={() => setMode("list")} disabled={loading}>
              Cancel
            </button>
            {!editing && (
              <button
                type="button"
                onClick={(event) =>
                  handleSubmit(event as unknown as FormEvent, true)
                }
                disabled={loading}
              >
                <Save size={16} /> Save Draft
              </button>
            )}
            <button type="submit" className="primary-action" disabled={loading}>
              <Plus size={16} /> {loading ? "Saving…" : editing ? "Save Changes" : "Create Job"}
            </button>
          </div>
        </form>
      </main>
    );
  }

  /* ------------------------------- Details -------------------------------- */

  if (mode === "details") {
    if (!detail) {
      return (
        <main className="dashboard repair-page">
          <div className="repair-subheader">
            <button className="back-button" onClick={() => setMode("list")}>
              <ArrowLeft size={17} />
            </button>
            <div>
              <span>Repair Jobs</span>
              <h2>Loading job…</h2>
              <p>Fetching the latest details from the database.</p>
            </div>
          </div>
        </main>
      );
    }

    const statusIndex = (() => {
      const effective = detail.status === "Waiting for Parts" ? "In Progress" : detail.status;
      return TIMELINE_STAGES.indexOf(effective);
    })();

    return (
      <main className="dashboard repair-page">
        <div className="repair-subheader detail-header">
          <button className="back-button" onClick={() => setMode("list")}>
            <ArrowLeft size={17} />
          </button>
          <div>
            <span>Repair Jobs / {detail.id}</span>
            <h2>
              {detail.id} <JobBadge status={detail.status} />
            </h2>
            <p>Created on {detail.date}</p>
          </div>
          <div className="detail-actions">
            <button onClick={() => notify("Job card sent to printer")}>
              <Printer size={15} /> Print Job Card
            </button>
            {canEditJob && (
              <button className="primary-action" onClick={() => startEdit(detail)}>
                <Edit3 size={15} /> Edit Job
              </button>
            )}
            {canDeleteRepairs && (
              <button
                onClick={() => deleteJob(detail.numericId)}
                disabled={deleting}
                title="Delete repair job"
              >
                <X size={15} /> {deleting ? "Deleting…" : "Delete"}
              </button>
            )}
          </div>
        </div>

        <section className="detail-layout">
          <div className="detail-main">
            <article className="detail-card">
              <div className="detail-card-title">
                <div>
                  <h3>Repair Progress</h3>
                  <p>Current stage and job history</p>
                </div>
                <div className="detail-actions">
                  <Select value={statusUpdate} onChange={setStatusUpdate}>
                    {STATUS_OPTIONS.map((option) => (
                      <option key={option}>{option}</option>
                    ))}
                  </Select>
                  <button onClick={saveStatus} disabled={savingStatus || statusUpdate === detail.status}>
                    {savingStatus ? "Saving…" : "Update Status"}
                  </button>
                </div>
              </div>
              <div className="repair-timeline">
                {TIMELINE_STAGES.map((stage, index) => {
                  const done = statusIndex >= 0 && index <= statusIndex;
                  const active = index === statusIndex;
                  const historyItem = [...detail.history]
                    .reverse()
                    .find((item) => item.status === stage);
                  return (
                    <div className={`${done ? "done" : ""} ${active ? "active" : ""}`} key={stage}>
                      <span>{done ? <Check size={14} /> : index + 1}</span>
                      <b>{stage}</b>
                      <small>
                        {historyItem ? formatHistoryDate(historyItem.changedAt) : done ? "Done" : "Pending"}
                      </small>
                    </div>
                  );
                })}
                {detail.status === "Waiting for Parts" && (
                  <div className="active">
                    <span>
                      <Clock3 size={14} />
                    </span>
                    <b>Waiting for Parts</b>
                    <small>Current status</small>
                  </div>
                )}
              </div>
            </article>

            <div className="detail-info-grid">
              <article className="detail-card info-card">
                <div className="detail-card-title">
                  <h3>Customer Information</h3>
                </div>
                <div className="person-heading">
                  <span>
                    {detail.customer
                      .split(" ")
                      .slice(0, 2)
                      .map((part) => part[0]?.toUpperCase() ?? "")
                      .join("") || "C"}
                  </span>
                  <div>
                    <b>{detail.customer}</b>
                    <small>Customer record</small>
                  </div>
                </div>
                <dl>
                  <div>
                    <dt>
                      <Phone size={14} /> Phone
                    </dt>
                    <dd>{detail.phone || "—"}</dd>
                  </div>
                  <div>
                    <dt>
                      <Mail size={14} /> Email
                    </dt>
                    <dd>{detail.email || "—"}</dd>
                  </div>
                  <div>
                    <dt>
                      <MapPin size={14} /> Address
                    </dt>
                    <dd>{detail.address || "—"}</dd>
                  </div>
                </dl>
              </article>

              <article className="detail-card info-card">
                <div className="detail-card-title">
                  <h3>Vehicle Information</h3>
                </div>
                <div className="vehicle-heading">
                  <span>
                    <Car size={22} />
                  </span>
                  <div>
                    <b>{detail.model || detail.make || "Vehicle"}</b>
                    <small>{detail.reg}</small>
                  </div>
                </div>
                <dl className="vehicle-specs">
                  <div>
                    <dt>Type</dt>
                    <dd>{detail.type || "—"}</dd>
                  </div>
                  <div>
                    <dt>Year</dt>
                    <dd>{detail.year ?? "—"}</dd>
                  </div>
                  <div>
                    <dt>Colour</dt>
                    <dd>{detail.colour || "—"}</dd>
                  </div>
                  <div>
                    <dt>Make</dt>
                    <dd>{detail.make || "—"}</dd>
                  </div>
                </dl>
              </article>
            </div>

            <article className="detail-card complaint-card">
              <div className="detail-card-title">
                <h3>Complaint & Inspection</h3>
              </div>
              <div>
                <span>Customer Complaint</span>
                <p>{detail.complaint || "No complaint recorded."}</p>
              </div>
              <div>
                <span>Inspection Findings</span>
                <p>{detail.inspectionNotes || "No inspection notes recorded."}</p>
              </div>
              <div>
                <span>Additional Notes</span>
                <p>{detail.additionalNotes || "No additional notes."}</p>
              </div>
            </article>

            <article className="detail-card services-card">
              <div className="detail-card-title">
                <div>
                  <h3>Labour &amp; Services</h3>
                  <p>Workshop labour recorded against this job</p>
                </div>
              </div>
              <table>
                <thead>
                  <tr>
                    <th>Item / Service</th>
                    <th>Type</th>
                    <th>Qty.</th>
                    <th>Unit Cost</th>
                    <th>Total</th>
                  </tr>
                </thead>
                <tbody>
                  {detail.labour.map((item) => (
                    <tr key={`labour-${item.id}`}>
                      <td>
                        <b>{item.description}</b>
                        <small>Labour</small>
                      </td>
                      <td>
                        <span className="item-type service">Service</span>
                      </td>
                      <td>{item.quantity}</td>
                      <td>{lkr(item.unitPrice)}</td>
                      <td>
                        <b>{lkr(item.subtotal)}</b>
                      </td>
                    </tr>
                  ))}
                  {!detail.labour.length && (
                    <tr>
                      <td colSpan={5} className="no-jobs">
                        <FileText size={20} />
                        <b>No labour or services recorded yet</b>
                        <span>Labour will appear here once added.</span>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </article>

            <article className="detail-card services-card parts-card">
              <div className="detail-card-title">
                <div>
                  <h3>Parts &amp; Stock</h3>
                  <p>Requested parts move to stock only after cashier approval</p>
                </div>
                {detail.parts.length > 0 && (
                  <span className="parts-count-badge">
                    <Package size={13} /> {detail.parts.filter((item) => item.stockStatus === "REQUESTED").length} requested
                  </span>
                )}
              </div>

              {canEditParts && (
                <div className="part-request-form">
                  <label>
                    <span>Part</span>
                    <select
                      value={partDraft.partId}
                      onChange={(event) => selectPartForDraft(event.target.value)}
                      disabled={Boolean(editingPartId) || savingPart}
                    >
                      <option value="">Select a part</option>
                      {options.parts.map((part) => (
                        <option key={part.id} value={part.id}>
                          {part.code} — {part.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    <span>Condition</span>
                    <select
                      value={partDraft.condition}
                      onChange={(event) =>
                        updatePartDraft({ condition: event.target.value as PartDraft["condition"] })
                      }
                      disabled={savingPart}
                    >
                      <option value="BRAND_NEW">Brand New</option>
                      <option value="RECONDITIONED">Reconditioned</option>
                    </select>
                  </label>
                  <label>
                    <span>Qty.</span>
                    <input
                      type="number"
                      min={1}
                      value={partDraft.quantity}
                      onChange={(event) => updatePartDraft({ quantity: event.target.value })}
                      disabled={savingPart}
                    />
                  </label>
                  <label>
                    <span>Selling price</span>
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      value={partDraft.unitPrice}
                      onChange={(event) => updatePartDraft({ unitPrice: event.target.value })}
                      disabled={!canSetPrice || savingPart}
                      title={canSetPrice ? "Selling price" : "Only cashiers, managers and administrators can change the selling price."}
                    />
                  </label>
                  {!editingPartId && (
                    <label className="part-reason">
                      <span>Reason</span>
                      <input
                        value={partDraft.reason}
                        onChange={(event) => updatePartDraft({ reason: event.target.value })}
                        placeholder="Why is this part needed?"
                        disabled={savingPart}
                      />
                    </label>
                  )}
                  <div className="part-form-actions">
                    <button className="primary-action" onClick={savePart} disabled={savingPart}>
                      {editingPartId ? <Save size={14} /> : <Plus size={14} />}
                      {savingPart ? "Saving…" : editingPartId ? "Save line" : "Request part"}
                    </button>
                    {editingPartId && (
                      <button onClick={cancelPartEdit} disabled={savingPart}>
                        <X size={14} /> Cancel
                      </button>
                    )}
                  </div>
                </div>
              )}

              <div className="parts-table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Part</th>
                      <th>Condition</th>
                      <th>Qty.</th>
                      <th>Unit Price</th>
                      <th>Total</th>
                      <th>Stock</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {detail.parts.map((item) => (
                      <tr key={`part-${item.id}`}>
                        <td>
                          <b>{item.name}</b>
                          <small>{item.code}</small>
                        </td>
                        <td>
                          <span className={`condition-badge ${item.conditionCode === "RECONDITIONED" ? "recon" : "new"}`}>
                            {item.condition}
                          </span>
                        </td>
                        <td>{item.quantity}</td>
                        <td>{lkr(item.unitPrice)}</td>
                        <td>
                          <b>{lkr(item.subtotal)}</b>
                        </td>
                        <td>
                          <span className={`stock-badge ${item.stockStatus.toLowerCase()}`}>{item.stockStatus}</span>
                          <small className="available-stock">
                            {item.availableStock ?? 0} available
                          </small>
                        </td>
                        <td>
                          <div className="part-row-actions">
                            {canEditParts && item.stockStatus === "REQUESTED" && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => startEditPart(item)}
                                  disabled={savingPart}
                                  title="Edit requested quantity/price"
                                >
                                  <Edit3 size={13} /> Edit
                                </button>
                                <button
                                  type="button"
                                  onClick={() => removePart(item)}
                                  disabled={savingPart}
                                  title="Remove requested part"
                                >
                                  <Trash2 size={13} /> Remove
                                </button>
                              </>
                            )}
                            {canIssueStock && item.stockStatus === "REQUESTED" && (
                              <button
                                type="button"
                                className="issue-action"
                                onClick={() => issuePart(item)}
                                disabled={savingPart || (invoiceLocked && !canAmendInvoice)}
                                title={invoiceLocked && !canAmendInvoice ? "Invoice is finalized; a manager must amend it first." : "Issue stock and update invoice"}
                              >
                                <Package size={13} /> Issue
                              </button>
                            )}
                            {canIssueStock && item.stockStatus === "ISSUED" && (
                              <button
                                type="button"
                                onClick={() => returnPart(item)}
                                disabled={savingPart || (invoiceLocked && !canAmendInvoice)}
                                title={invoiceLocked && !canAmendInvoice ? "Invoice is finalized; a manager must amend it first." : "Return unused quantity to stock"}
                              >
                                <RotateCcw size={13} /> Return
                              </button>
                            )}
                            {item.stockStatus === "RETURNED" && <span className="muted">Returned</span>}
                          </div>
                        </td>
                      </tr>
                    ))}
                    {!detail.parts.length && (
                      <tr>
                        <td colSpan={7} className="no-jobs">
                          <Package size={20} />
                          <b>No parts requested yet</b>
                          <span>Mechanics can request parts while the job is in progress.</span>
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </article>

            <article className="detail-card invoice-card">
              <div className="detail-card-title">
                <div>
                  <h3>Repair Invoice</h3>
                  <p>
                    {detail.invoice
                      ? `${detail.invoice.code} · one invoice per repair job`
                      : "Created automatically when the first part is issued"}
                  </p>
                </div>
                {detail.invoice && <span className={`invoice-chip ${detail.invoice.status.toLowerCase()}`}>{detail.invoice.status}</span>}
              </div>
              {detail.invoice ? (
                <>
                  <div className="invoice-items">
                    {detail.invoice.items.map((item) => (
                      <div key={item.id}>
                        <span>
                          <b>{item.description}</b>
                          <small>
                            {item.type} · {item.quantity} × {lkr(item.unitPrice)}
                          </small>
                        </span>
                        <strong>{lkr(item.subtotal)}</strong>
                      </div>
                    ))}
                    {!detail.invoice.items.length && <p className="muted">No invoice items yet.</p>}
                  </div>
                  <div className="invoice-totals">
                    <div>
                      <span>Subtotal</span>
                      <b>{lkr(detail.invoice.subtotal)}</b>
                    </div>
                    <div>
                      <span>Discount</span>
                      <b>{lkr(detail.invoice.discount)}</b>
                    </div>
                    <div>
                      <span>Additional charges</span>
                      <b>{lkr(detail.invoice.additionalCharges)}</b>
                    </div>
                    <div>
                      <span>Total</span>
                      <b>{lkr(detail.invoice.total)}</b>
                    </div>
                    <div>
                      <span>Paid</span>
                      <b>{lkr(detail.invoice.paid)}</b>
                    </div>
                    <div className="invoice-balance">
                      <span>Balance</span>
                      <strong>{lkr(detail.invoice.balance)}</strong>
                    </div>
                  </div>
                  {canManageInvoice && (
                    <div className="invoice-edit">
                      {invoiceLocked && !canAmendInvoice && (
                        <p className="invoice-lock-note">
                          This invoice is finalized. Only a Manager or Administrator can amend it.
                        </p>
                      )}
                      <label>
                        <span>Discount</span>
                        <input
                          type="number"
                          min={0}
                          step="0.01"
                          value={invoiceDraft.discount}
                          onChange={(event) => setInvoiceDraft((current) => ({ ...current, discount: event.target.value }))}
                          disabled={savingInvoice || (invoiceLocked && !canAmendInvoice)}
                        />
                      </label>
                      <label>
                        <span>Additional charges</span>
                        <input
                          type="number"
                          min={0}
                          step="0.01"
                          value={invoiceDraft.additionalCharges}
                          onChange={(event) => setInvoiceDraft((current) => ({ ...current, additionalCharges: event.target.value }))}
                          disabled={savingInvoice || (invoiceLocked && !canAmendInvoice)}
                        />
                      </label>
                      <label className="invoice-notes">
                        <span>Notes</span>
                        <input
                          value={invoiceDraft.notes}
                          onChange={(event) => setInvoiceDraft((current) => ({ ...current, notes: event.target.value }))}
                          disabled={savingInvoice || (invoiceLocked && !canAmendInvoice)}
                        />
                      </label>
                      <button
                        className="primary-action"
                        onClick={saveInvoice}
                        disabled={savingInvoice || (invoiceLocked && !canAmendInvoice)}
                      >
                        <Save size={14} /> {savingInvoice ? "Saving…" : "Update invoice"}
                      </button>
                    </div>
                  )}
                </>
              ) : (
                <p className="invoice-empty">
                  <Receipt size={18} /> No invoice has been generated for this job yet.
                </p>
              )}
            </article>
          </div>

          <aside className="detail-aside">
            <article className="detail-card assignment-card">
              <div className="detail-card-title">
                <h3>Assigned Mechanic</h3>
              </div>
              <div className="assigned-person">
                <span>{detail.initials}</span>
                <div>
                  <b>{detail.mechanic}</b>
                  <small>{detail.mechanicId ? "Technician" : "Not assigned"}</small>
                </div>
                <i>{detail.mechanicId ? "Available" : "Unassigned"}</i>
              </div>
              <div className="job-meta">
                <div>
                  <span>Priority</span>
                  <b className={`priority ${detail.priority.toLowerCase()}`}>{detail.priority}</b>
                </div>
                <div>
                  <span>Expected Completion</span>
                  <b>{detail.expectedCompletion || "—"}</b>
                </div>
                <div>
                  <span>Current Status</span>
                  <b>{detail.status}</b>
                </div>
              </div>
              <div className="form-actions" style={{ marginTop: 16 }}>
                <Select value={assignMechanicId} onChange={setAssignMechanicId}>
                  <option value="">Unassigned</option>
                  {options.mechanics.map((mechanicOption) => (
                    <option key={mechanicOption.id} value={mechanicOption.id}>
                      {mechanicOption.name}
                    </option>
                  ))}
                </Select>
                <button onClick={saveMechanic} disabled={savingMechanic}>
                  {savingMechanic ? "Saving…" : "Assign"}
                </button>
              </div>
            </article>

            <article className="detail-card cost-card">
              <div className="detail-card-title">
                <h3>Cost Summary</h3>
              </div>
              <div>
                <span>Parts total</span>
                <b>{lkr(detail.partsTotal)}</b>
              </div>
              <div>
                <span>Labour total</span>
                <b>{lkr(detail.labourTotal)}</b>
              </div>
              <div>
                <span>Discount</span>
                <b>—</b>
              </div>
              <div>
                <span>Tax</span>
                <b>Included</b>
              </div>
              <div className="cost-total">
                <span>Estimated Total</span>
                <strong>{lkr(detail.estimatedTotal)}</strong>
              </div>
            </article>

            <article className="detail-card activity-card">
              <div className="detail-card-title">
                <h3>Recent Activity</h3>
              </div>
              {detail.history.length ? (
                [...detail.history]
                  .reverse()
                  .slice(0, 6)
                  .map((item) => (
                    <div key={item.id}>
                      <span>
                        {item.status === "Completed" || item.status === "Delivered" ? (
                          <ClipboardCheck size={14} />
                        ) : item.status === "In Progress" ? (
                          <Wrench size={14} />
                        ) : (
                          <FileText size={14} />
                        )}
                      </span>
                      <p>
                        <b>
                          {item.oldStatus
                            ? `${item.oldStatus} → ${item.status}`
                            : `Status set to ${item.status}`}
                        </b>
                        <small>
                          {item.changedBy} · {formatHistoryDate(item.changedAt)}
                        </small>
                      </p>
                    </div>
                  ))
              ) : (
                <p>
                  <small>No activity recorded yet.</small>
                </p>
              )}
            </article>
          </aside>
        </section>
      </main>
    );
  }

  /* -------------------------------- List ---------------------------------- */

  return (
    <main className="dashboard repair-page">
      <section className="repair-header">
        <div>
          <h2>Repair Job Management</h2>
          <p>Track, assign and manage all vehicle repair jobs from one place.</p>
        </div>
        {canEditJob && (
          <button className="new-job-button" onClick={openForm}>
            <Plus size={17} /> New Repair Job
          </button>
        )}
      </section>

      <section className="repair-summary">
        {summary.map(({ label, value, note, icon: Icon, tone }) => (
          <article key={label}>
            <span className={tone}>
              <Icon size={20} />
            </span>
            <div>
              <small>{label}</small>
              <strong>{value}</strong>
              <p>{note}</p>
            </div>
          </article>
        ))}
      </section>

      <section className="panel repair-table-panel">
        <div className="repair-filters">
          <label className="job-search">
            <Search size={17} />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search Job ID, customer or vehicle registration..."
            />
            {search && (
              <button onClick={() => setSearch("")}>
                <X size={14} />
              </button>
            )}
          </label>
          <label>
            <span>Status</span>
            <select value={status} onChange={(event) => setStatus(event.target.value)}>
              <option>All Statuses</option>
              {STATUS_OPTIONS.map((option) => (
                <option key={option}>{option}</option>
              ))}
            </select>
            <ChevronDown size={13} />
          </label>
          <label>
            <span>Mechanic</span>
            <select value={mechanic} onChange={(event) => setMechanic(event.target.value)}>
              <option>All Mechanics</option>
              {mechanicOptions.map((name) => (
                <option key={name}>{name}</option>
              ))}
            </select>
            <ChevronDown size={13} />
          </label>
          <label>
            <span>Date</span>
            <select value={date} onChange={(event) => setDate(event.target.value)}>
              <option>Today</option>
              <option>This Week</option>
              <option>This Month</option>
              <option>All Time</option>
            </select>
            <CalendarDays size={13} />
          </label>
          <button className="filter-button" onClick={loadJobs} title="Refresh">
            <Filter size={16} />
          </button>
        </div>

        <div className="repair-table-heading">
          <div>
            <h3>All Repair Jobs</h3>
            <p>
              {loaded
                ? `${filteredJobs.length} jobs found · Updated just now`
                : "Loading jobs…"}
            </p>
          </div>
          <button onClick={() => notify("Table settings opened")}>
            <Settings2 size={15} /> Columns
          </button>
        </div>
        <div className="table-scroll repair-table-scroll">
          <table className="repair-table">
            <thead>
              <tr>
                <th>
                  <input type="checkbox" aria-label="Select all jobs" />
                </th>
                <th>Job ID / Date</th>
                <th>Customer / Phone</th>
                <th>Vehicle Registration</th>
                <th>Type / Model</th>
                <th>Assigned Mechanic</th>
                <th>Priority</th>
                <th>Status</th>
                <th>Estimated Cost</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredJobs.map((job) => (
                <tr key={job.numericId}>
                  <td>
                    <input type="checkbox" aria-label={`Select ${job.id}`} />
                  </td>
                  <td>
                    <button className="job-id" onClick={() => openDetails(job)}>
                      {job.id}
                    </button>
                    <small>{job.date}</small>
                  </td>
                  <td>
                    <b>{job.customer}</b>
                    <small>{job.phone}</small>
                  </td>
                  <td>
                    <span className="reg-plate">{job.reg}</span>
                  </td>
                  <td>
                    <b>{job.type}</b>
                    <small>{job.model}</small>
                  </td>
                  <td>
                    <span className="table-mechanic">
                      <i>{job.initials}</i>
                      <b>{job.mechanic}</b>
                    </span>
                  </td>
                  <td>
                    <span className={`priority ${job.priority.toLowerCase()}`}>
                      {job.priority}
                    </span>
                  </td>
                  <td>
                    <JobBadge status={job.status} />
                  </td>
                  <td>
                    <b>{lkr(job.cost)}</b>
                  </td>
                  <td className="action-cell">
                    <button
                      className="row-menu"
                      onClick={() => setActionJob(actionJob === job.numericId ? null : job.numericId)}
                      aria-label={`Actions for ${job.id}`}
                    >
                      <MoreHorizontal size={18} />
                    </button>
                    {actionJob === job.numericId && (
                      <div className="job-actions-menu">
                        <button onClick={() => openDetails(job)}>
                          <Eye size={14} /> View Job Details
                        </button>
                        <button onClick={() => openDetails(job, true)}>
                          <Edit3 size={14} /> Edit Job
                        </button>
                        <button
                          onClick={() => {
                            setActionJob(null);
                            openDetails(job);
                            notify(`Assign a mechanic for ${job.id} from the job details.`);
                          }}
                        >
                          <UserCheck size={14} /> Assign Mechanic
                        </button>
                        <button
                          onClick={() => {
                            setActionJob(null);
                            openDetails(job);
                            notify(`Update the status for ${job.id} from the job details.`);
                          }}
                        >
                          <Settings2 size={14} /> Update Status
                        </button>
                        <button
                          onClick={() => {
                            setActionJob(null);
                            notify(`Estimate created for ${job.id}`);
                          }}
                        >
                          <FilePlus2 size={14} /> Create Estimate
                        </button>
                        <button
                          onClick={() => {
                            setActionJob(null);
                            notify(`${job.id} sent to printer`);
                          }}
                        >
                          <Printer size={14} /> Print Job Card
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
              {!filteredJobs.length && (
                <tr>
                  <td className="no-jobs" colSpan={10}>
                    <Search size={22} />
                    <b>{loaded ? "No repair jobs found" : "Loading repair jobs…"}</b>
                    <span>
                      {loaded
                        ? "Create a new job or change your search and filters."
                        : "Fetching records from the database."}
                    </span>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="repair-pagination">
          <span>
            Showing 1–{filteredJobs.length} of {filteredJobs.length} jobs
          </span>
          <div>
            <button disabled>
              <ChevronLeft size={14} />
            </button>
            <button className="active">1</button>
            <button disabled>
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
      </section>
    </main>
  );
}

function matchesDate(job: RepairJob, range: string): boolean {
  if (range === "All Time" || !job.createdAt) return true;
  const created = new Date(job.createdAt);
  const now = new Date();
  if (Number.isNaN(created.getTime())) return true;

  if (range === "Today") {
    return (
      created.getFullYear() === now.getFullYear() &&
      created.getMonth() === now.getMonth() &&
      created.getDate() === now.getDate()
    );
  }
  if (range === "This Week") {
    const weekAgo = new Date(now);
    weekAgo.setDate(now.getDate() - 7);
    return created >= weekAgo;
  }
  if (range === "This Month") {
    return (
      created.getFullYear() === now.getFullYear() && created.getMonth() === now.getMonth()
    );
  }
  return true;
}
