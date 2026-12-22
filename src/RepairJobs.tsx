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
  Minus,
  MoreHorizontal,
  Package,
  PackageCheck,
  Phone,
  Plus,
  Printer,
  Save,
  Search,
  Settings2,
  Trash2,
  User,
  UserCheck,
  Wrench,
  X,
} from "lucide-react";
import { SearchableSelect } from "./SearchableSelect";
import { formatDisplayDate, formatDisplayDateTime } from "./dateFormat";
import { DateInput } from "./DateInput";

import { API_URL } from "./api";

type RepairJobsProps = {
  notify: (message: string) => void;
  can?: (permissionKey: string) => boolean;
  roles?: string[];
  startCreate?: boolean;
  onStartCreateHandled?: () => void;
};

type PageMode = "list" | "create" | "details";

type DetailEditSection = "customer" | "vehicle" | "notes";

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
  mechanicIds: string[];
  mechanic: string;
  mechanics: string[];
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
  partId: string;
  code: string;
  name: string;
  condition: string;
  conditionCode: ConditionCode;
  quantity: number;
  unitPrice: number;
  subtotal: number;
  stockStatus: string;
  availableStock: number;
};

type PartEditor = {
  id: string;
  quantity: string;
  unitPrice: string;
  condition: ConditionCode;
};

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

type ConditionCode = "BRAND_NEW" | "RECONDITIONED";

type DraftPart = {
  key: string;
  partId: string;
  code: string;
  name: string;
  condition: ConditionCode;
  quantity: string;
  unitPrice: string;
  newQty: number;
  reconQty: number;
};

type Options = {
  customers: CustomerOption[];
  vehicles: VehicleOption[];
  mechanics: MechanicOption[];
  parts: PartOption[];
  vehicleTypes: string[];
};

const EMPTY_OPTIONS: Options = {
  customers: [],
  vehicles: [],
  mechanics: [],
  parts: [],
  vehicleTypes: [],
};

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
  mechanicIds: string[];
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
    customerMode: "new",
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
    mechanicIds: [],
    services: "General Repair",
    complaint: "",
    inspectionNotes: "",
    additionalNotes: "",
    estimatedCost: "",
  };
}

export function getCustomerModePatch(mode: "existing" | "new"): Partial<JobForm> {
  return {
    customerMode: mode,
    customerId: "",
    customerName: "",
    customerPhone: "",
    customerEmail: "",
    customerAddress: "",
  };
}

export type CustomerSelection = {
  id: string;
  name: string;
  phone: string;
  email: string;
  address: string;
};

export function getCustomerSelectPatch(customer: CustomerSelection | null | undefined): Partial<JobForm> {
  if (!customer) {
    return {
      customerId: "",
      customerName: "",
      customerPhone: "",
      customerEmail: "",
      customerAddress: "",
    };
  }
  return {
    customerId: customer.id,
    customerName: customer.name,
    customerPhone: customer.phone,
    customerEmail: customer.email,
    customerAddress: customer.address,
  };
}

export function getVehicleModePatch(mode: "existing" | "new"): Partial<JobForm> {
  return {
    vehicleMode: mode,
    vehicleId: "",
    registration: "",
    model: "",
    make: "",
    vehicleType: "Car",
    year: "",
    colour: "",
  };
}

const lkr = (n: number) => `LKR ${Math.round(n).toLocaleString("en-LK")}`;

function formatHistoryDate(iso: string) {
  if (!iso) return "â€”";
  return formatDisplayDateTime(iso);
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

function MechanicMultiSelect({
  label,
  value,
  onChange,
  options,
  loading,
  noResultsMessage,
}: {
  label: string;
  value: string[];
  onChange: (value: string[]) => void;
  options: { label: string; value: string; detail?: string }[];
  loading?: boolean;
  noResultsMessage?: string;
}) {
  const selected = useMemo(
    () => value.map((id) => options.find((option) => option.value === id)).filter(Boolean) as { label: string; value: string; detail?: string }[],
    [value, options],
  );
  const available = options.filter((option) => !value.includes(option.value));
  return (
    <div className="job-field mechanic-multi-select">
      <span>{label}</span>
      {selected.length > 0 && (
        <div className="mechanic-chips">
          {selected.map((item) => (
            <button key={item.value} type="button" className="mechanic-chip" title={item.detail || item.label} onClick={() => onChange(value.filter((id) => id !== item.value))}>
              {item.label} <X size={12} />
            </button>
          ))}
        </div>
      )}
      <SearchableSelect
        label=""
        placeholder="Add a mechanic (repeat for more)..."
        value=""
        onChange={(id) => { if (id && !value.includes(id)) onChange([...value, id]); }}
        options={available}
        loading={loading}
        noResultsMessage={noResultsMessage || "No mechanics available"}
      />
    </div>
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

export default function RepairJobs({
  notify,
  can,
  roles,
  startCreate,
  onStartCreateHandled,
}: RepairJobsProps) {
  const [mode, setMode] = useState<PageMode>("list");
  const [jobs, setJobs] = useState<RepairJob[]>([]);
  const [options, setOptions] = useState<Options>(EMPTY_OPTIONS);
  const [detail, setDetail] = useState<RepairJobDetail | null>(null);
  const [form, setForm] = useState<JobForm>(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formError, setFormError] = useState("");
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("All Statuses");
  const [mechanic, setMechanic] = useState("All Mechanics");
  const [date, setDate] = useState("This Month");
  const [actionJob, setActionJob] = useState<string | null>(null);
  const [statusUpdate, setStatusUpdate] = useState("");
  const [assignMechanicIds, setAssignMechanicIds] = useState<string[]>([]);
  const [savingStatus, setSavingStatus] = useState(false);
  const [savingMechanic, setSavingMechanic] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [savingLabour, setSavingLabour] = useState(false);
  const [draftParts, setDraftParts] = useState<DraftPart[]>([]);
  const [partSearch, setPartSearch] = useState("");
  const [partSearchOpen, setPartSearchOpen] = useState(false);
  const [addPartCondition, setAddPartCondition] = useState<ConditionCode>("BRAND_NEW");
  const [optionsLoading, setOptionsLoading] = useState(false);
  const [optionsError, setOptionsError] = useState("");
  const [optionsLoaded, setOptionsLoaded] = useState(false);
  const [existingParts, setExistingParts] = useState<RepairJobPart[]>([]);
  const [partEditor, setPartEditor] = useState<PartEditor | null>(null);
  const [savingPart, setSavingPart] = useState(false);
  const [serviceCharge, setServiceCharge] = useState({ description: "Repair Charge", amount: "" });
  const [savingService, setSavingService] = useState(false);
  const [editSection, setEditSection] = useState<DetailEditSection | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [customerEdit, setCustomerEdit] = useState({
    fullName: "",
    phone: "",
    email: "",
    address: "",
  });
  const [vehicleEdit, setVehicleEdit] = useState({
    registrationNumber: "",
    typeName: "Car",
    make: "",
    model: "",
    year: "",
    colour: "",
  });
  const [notesEdit, setNotesEdit] = useState({
    complaint: "",
    inspectionNotes: "",
    additionalNotes: "",
  });

  // Action-level permissions. Module access is already enforced by the page
  // gate in App.tsx; these flags additionally hide destructive actions that
  // the backend restricts to Administrators and Managers.
  const canEditRepairs = typeof can === "function" ? can("repairs.view") : false;
  const canDeleteRepairs =
    canEditRepairs &&
    Array.isArray(roles) &&
    (roles.includes("Administrator") || roles.includes("Manager"));
  const canIssueParts =
    typeof can === "function" && (can("sales.view") || can("inventory.view"));

  async function loadJobs() {
    try {
      const res = await fetch(`${API_URL}/repair-jobs`, { credentials: "include" });
      const data = await res.json().catch(() => null);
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
    setOptionsLoading(true);
    setOptionsError("");
    try {
      const res = await fetch(`${API_URL}/repair-jobs/options`, { credentials: "include" });
      let data: any = null;
      try {
        data = await res.json().catch(() => null);
      } catch {
        data = null;
      }
      if (res.status === 401) {
        setOptionsError("Your session expired. Sign in again to load customers, vehicles and parts.");
        return;
      }
      if (!res.ok || !data?.success) {
        setOptionsError(data?.message || "Unable to load customers, vehicles, mechanics and parts.");
        return;
      }
      setOptions({
        customers: data.data?.customers ?? [],
        vehicles: data.data?.vehicles ?? [],
        mechanics: data.data?.mechanics ?? [],
        parts: data.data?.parts ?? [],
        vehicleTypes: data.data?.vehicleTypes ?? [],
      });
    } catch {
      setOptionsError("Unable to reach the server to load dropdown data. Check the backend and retry.");
    } finally {
      setOptionsLoading(false);
      setOptionsLoaded(true);
    }
  }

  useEffect(() => {
    loadJobs();
    loadOptions();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!startCreate) return;
    if (!canEditRepairs) {
      notify("You do not have permission to create repair jobs.");
      onStartCreateHandled?.();
      return;
    }
    openForm();
    onStartCreateHandled?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startCreate, canEditRepairs]);

  useEffect(() => {
    if (!partSearchOpen) return;
    const handlePointerDown = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Node | null;
      if (!target) return;
      const element = target instanceof Element ? target : target.parentElement;
      if (element?.closest(".spare-parts-search")) {
        return;
      }
      setPartSearchOpen(false);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setPartSearchOpen(false);
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("touchstart", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("touchstart", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [partSearchOpen]);

  const filteredJobs = useMemo(() => {
    const term = search.trim().toLowerCase();
    return jobs.filter((job) => {
      const matchesSearch =
        !term ||
        [job.id, job.customer, job.reg, job.model, job.mechanic].some((value) =>
          value?.toLowerCase().includes(term),
        );
      const matchesStatus = status === "All Statuses" || job.status === status;
      const mechNames = (job as any).mechanics?.length ? (job as any).mechanics : [job.mechanic];
      const matchesMechanic = mechanic === "All Mechanics" || mechNames.includes(mechanic) || job.mechanic === mechanic;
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

  const mechanicOptions = useMemo(() => {
    const names = new Set<string>();
    jobs.forEach((job) => {
      const mechNames = (job as any).mechanics?.length ? (job as any).mechanics : (job.mechanic ? [job.mechanic] : []);
      mechNames.forEach((n: string) => { if (n && n !== "Unassigned") names.add(n); });
    });
    options.mechanics.forEach((m) => {
      if (m.name) names.add(m.name);
    });
    return Array.from(names).sort((a, b) => a.localeCompare(b));
  }, [jobs, options.mechanics]);

  const partResults = useMemo(() => {
    const term = partSearch.trim().toLowerCase();
    const active = options.parts.filter((part) => part.active && (Number(part.newQty || 0) > 0 || Number(part.reconQty || 0) > 0));
    if (!term) return active.slice(0, 50);
    return active
      .filter(
        (part) =>
          part.code.toLowerCase().includes(term) || part.name.toLowerCase().includes(term),
      )
      .slice(0, 12);
  }, [options.parts, partSearch]);

  const customerSelectOptions = useMemo(() => {
    const list = options.customers.map((customer) => ({
      label: customer.name,
      value: customer.id,
      detail: [customer.phone, customer.email].filter(Boolean).join(" Â· ") || undefined,
    }));
    // Sort or move "Walk-in Customer" to the top of the list
    list.sort((a, b) => {
      const aIsWalkIn = a.label.toLowerCase().includes("walk-in");
      const bIsWalkIn = b.label.toLowerCase().includes("walk-in");
      if (aIsWalkIn && !bIsWalkIn) return -1;
      if (!aIsWalkIn && bIsWalkIn) return 1;
      return a.label.localeCompare(b.label);
    });
    return list;
  }, [options.customers]);

  const vehicleSelectOptions = useMemo(() => {
    const scoped =
      form.customerMode === "existing" && form.customerId
        ? options.vehicles.filter((vehicle) => vehicle.customerId === form.customerId)
        : options.vehicles;
    return scoped.map((vehicle) => ({
      label: vehicle.reg,
      value: vehicle.id,
      detail: [vehicle.make, vehicle.model, vehicle.type].filter(Boolean).join(" Â· "),
    }));
  }, [options.vehicles, form.customerMode, form.customerId]);

  const mechanicSelectOptions = useMemo(
    () =>
      options.mechanics.map((mechanicOption) => ({
        label: mechanicOption.name,
        value: mechanicOption.id,
        detail: mechanicOption.designation,
      })),
    [options.mechanics],
  );

  const draftPartsTotal = useMemo(
    () =>
      draftParts.reduce((sum, line) => {
        const quantity = Math.max(0, Number(line.quantity) || 0);
        const unitPrice = Math.max(0, Number(line.unitPrice) || 0);
        return sum + quantity * unitPrice;
      }, 0),
    [draftParts],
  );

  const otherCharges = Math.max(0, Number(form.estimatedCost) || 0);
  const estimatedJobTotal = draftPartsTotal + otherCharges;

  function updateForm(patch: Partial<JobForm>) {
    setForm((current) => ({ ...current, ...patch }));
  }

  function addDraftPart(part: PartOption) {
    const defaultCondition: ConditionCode =
      Number(part.newQty || 0) > 0 ? "BRAND_NEW" : Number(part.reconQty || 0) > 0 ? "RECONDITIONED" : "BRAND_NEW";
    const available = defaultCondition === "BRAND_NEW" ? Number(part.newQty || 0) : Number(part.reconQty || 0);
    if (available <= 0) {
      notify(`${part.name} has no available stock to add.`);
      return;
    }
    setDraftParts((current) => {
      const key = `${part.id}:${defaultCondition}`;
      const existing = current.find((line) => line.key === key);
      if (existing) {
        const quantity = Math.max(0, Math.floor(Number(existing.quantity) || 0)) + 1;
        return current.map((line) => (line.key === key ? { ...line, quantity: String(quantity) } : line));
      }
      return [
        ...current,
        {
          key,
          partId: part.id,
          code: part.code,
          name: part.name,
          condition: defaultCondition,
          quantity: "1",
          unitPrice: String(part.sellingPrice),
          newQty: part.newQty,
          reconQty: part.reconQty,
        },
      ];
    });
    setPartSearch("");
    setPartSearchOpen(false);
  }

  function updateDraftPart(key: string, patch: Partial<DraftPart>) {
    setDraftParts((current) =>
      current.map((line) => (line.key === key ? { ...line, ...patch } : line)),
    );
  }

  function changeDraftPartCondition(key: string, condition: ConditionCode) {
    setDraftParts((current) => {
      const line = current.find((item) => item.key === key);
      if (!line) return current;
      const targetKey = `${line.partId}:${condition}`;
      const duplicate = current.find((item) => item.key === targetKey && item.key !== key);
      if (duplicate) {
        const quantity =
          Math.max(0, Math.floor(Number(duplicate.quantity) || 0)) +
          Math.max(0, Math.floor(Number(line.quantity) || 0));
        return current
          .filter((item) => item.key !== key)
          .map((item) => (item.key === targetKey ? { ...item, quantity: String(quantity || 1) } : item));
      }
      return current.map((item) =>
        item.key === key ? { ...item, key: targetKey, condition } : item,
      );
    });
  }

  function removeDraftPart(key: string) {
    setDraftParts((current) => current.filter((line) => line.key !== key));
  }

  function resetDraftParts() {
    setDraftParts([]);
    setPartSearch("");
    setPartSearchOpen(false);
  }

  function openForm() {
    setForm(emptyForm());
    setEditingId(null);
    setFormError("");
    resetDraftParts();
    setExistingParts([]);
    setPartEditor(null);
    setMode("create");
    setActionJob(null);
    // Refresh dropdown data so customers created moments ago (for example in
    // Customer Management) appear in the picker without a full page reload.
    void loadOptions();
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
      mechanicIds: (job as any).mechanicIds ?? (job.mechanicId ? [job.mechanicId] : []),
      services: job.services || "General Repair",
      complaint: job.complaint,
      inspectionNotes: job.inspectionNotes,
      additionalNotes: job.additionalNotes,
      estimatedCost: job.cost ? String(job.cost) : "",
    });
    setEditingId(job.numericId);
    setFormError("");
    resetDraftParts();
    setExistingParts(job.parts ?? []);
    setPartEditor(null);
    setMode("create");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function selectCustomer(id: string) {
    const customer = options.customers.find((item) => String(item.id) === String(id));
    setForm((current) => {
      const patch = getCustomerSelectPatch(customer);
      const keepVehicle =
        current.vehicleMode === "existing" &&
        current.vehicleId &&
        !!customer &&
        options.vehicles.some(
          (v) => String(v.id) === String(current.vehicleId) && String(v.customerId) === String(customer.id),
        );
      return {
        ...current,
        ...patch,
        ...(keepVehicle
          ? {}
          : {
            vehicleId: "",
            registration: "",
            model: "",
            make: "",
            vehicleType: "Car",
            year: "",
            colour: "",
          }),
      };
    });
  }

  function switchCustomerMode(nextMode: "existing" | "new") {
    setForm((current) => {
      if (current.customerMode === nextMode) return current;
      return { ...current, ...getCustomerModePatch(nextMode) };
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

  async function handleSubmit(event: FormEvent) {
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

      if (draftParts.length > 0) {
        for (const line of draftParts) {
          const quantity = Number(line.quantity);
          if (!Number.isInteger(quantity) || quantity <= 0) {
            setFormError(`Enter a valid quantity for ${line.name} (${line.code}).`);
            return;
          }
          const unitPrice = Number(line.unitPrice);
          if (!Number.isFinite(unitPrice) || unitPrice < 0) {
            setFormError(`Enter a valid unit price for ${line.name} (${line.code}).`);
            return;
          }
        }
      }
    }

    setLoading(true);

    try {
      const repairFields = {
        expectedCompletion: form.expectedCompletion,
        priority: form.priority,
        mechanicId: form.mechanicIds[0] || undefined,
        mechanicIds: form.mechanicIds,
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
          otherCharges: otherCharges,
          parts: draftParts.map((line) => ({
            partId: line.partId,
            condition: line.condition,
            quantity: Math.floor(Number(line.quantity) || 0),
            unitPrice: Number(line.unitPrice) || 0,
          })),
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

      const data = await res.json().catch(() => null);
      if (!res.ok || !data.success) {
        setFormError(data.message || "Unable to save the repair job.");
        return;
      }

      notify(
        editingId ? `${data.data.id} updated successfully` : `${data.data.id} created successfully`,
      );
      await loadJobs();
      await loadOptions();
      setForm(emptyForm());
      resetDraftParts();
      setEditingId(null);
      setMode("list");
    } catch {
      setFormError("Unable to reach the server. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function openDetails(job: RepairJob, thenEdit = false) {
    setActionJob(null);
    setMode("details");
    setDetail(null);
    setEditSection(null);
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/repair-jobs/${job.numericId}`, {
        credentials: "include",
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data.success) {
        setDetail(data.data);
        setStatusUpdate(data.data.status);
        setAssignMechanicIds(data.data.mechanicIds ?? (data.data.mechanicId ? [data.data.mechanicId] : []));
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
    try {
      const res = await fetch(`${API_URL}/repair-jobs/${id}`, { credentials: "include" });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.success && data.data) {
        setDetail(data.data);
        setStatusUpdate(data.data.status);
        setAssignMechanicIds(data.data.mechanicIds ?? (data.data.mechanicId ? [data.data.mechanicId] : []));
      }
    } catch {
      // Keep the current detail view; callers surface their own errors.
    }
  }

  function openDetailEdit(section: DetailEditSection) {
    if (!detail) return;
    if (section === "customer") {
      setCustomerEdit({
        fullName: detail.customer,
        phone: detail.phone,
        email: detail.email,
        address: detail.address,
      });
    } else if (section === "vehicle") {
      setVehicleEdit({
        registrationNumber: detail.reg,
        typeName: detail.type || "Car",
        make: detail.make,
        model: detail.model,
        year: detail.year ? String(detail.year) : "",
        colour: detail.colour,
      });
    } else {
      setNotesEdit({
        complaint: detail.complaint,
        inspectionNotes: detail.inspectionNotes,
        additionalNotes: detail.additionalNotes,
      });
    }
    setEditSection(section);
  }

  async function saveDetailEdit() {
    if (!detail || !editSection) return;

    let body: Record<string, unknown>;
    let successMessage: string;

    if (editSection === "customer") {
      const fullName = customerEdit.fullName.trim();
      const phone = customerEdit.phone.trim();
      if (!fullName) {
        notify("Customer name is required.");
        return;
      }
      if (!phone) {
        notify("Customer phone number is required.");
        return;
      }
      body = {
        customer: {
          fullName,
          phone,
          email: customerEdit.email.trim(),
          address: customerEdit.address.trim(),
        },
      };
      successMessage = "Customer information updated.";
    } else if (editSection === "vehicle") {
      const registrationNumber = vehicleEdit.registrationNumber.trim();
      if (!registrationNumber) {
        notify("Vehicle registration number is required.");
        return;
      }
      body = {
        vehicle: {
          registrationNumber,
          typeName: vehicleEdit.typeName,
          make: vehicleEdit.make.trim(),
          model: vehicleEdit.model.trim(),
          year: vehicleEdit.year.trim() ? Number(vehicleEdit.year) : null,
          colour: vehicleEdit.colour.trim(),
        },
      };
      successMessage = "Vehicle information updated.";
    } else {
      body = {
        complaint: notesEdit.complaint,
        inspectionNotes: notesEdit.inspectionNotes,
        additionalNotes: notesEdit.additionalNotes,
      };
      successMessage = "Complaint & inspection updated.";
    }

    setSavingEdit(true);
    try {
      const res = await fetch(`${API_URL}/repair-jobs/${detail.numericId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        notify(data?.message || "Unable to save changes.");
        return;
      }
      setDetail(data.data);
      setStatusUpdate(data.data.status);
      setAssignMechanicIds(data.data.mechanicIds ?? (data.data.mechanicId ? [data.data.mechanicId] : []));
      setEditSection(null);
      notify(successMessage);
      await Promise.all([loadJobs(), loadOptions()]);
    } catch {
      notify("Unable to reach the server.");
    } finally {
      setSavingEdit(false);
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
      const data = await res.json().catch(() => null);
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

  async function saveMechanic(mechanicIdsValue = assignMechanicIds) {
    if (!detail) return;
    setSavingMechanic(true);
    try {
      const res = await fetch(`${API_URL}/repair-jobs/${detail.numericId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ mechanicIds: mechanicIdsValue, mechanicId: mechanicIdsValue[0] ?? null }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data.success) {
        notify(data.message || "Unable to assign mechanic.");
        return;
      }
      notify(`Mechanic(s) assigned: ${data.data.mechanic || "Unassigned"}`);
      setAssignMechanicIds(data.data.mechanicIds ?? (data.data.mechanicId ? [data.data.mechanicId] : []));
      await refreshDetail(detail.numericId);
      await loadJobs();
    } catch {
      notify("Unable to reach the server.");
    } finally {
      setSavingMechanic(false);
    }
  }

  async function removeLabour(labourId: string) {
    if (!detail) return;
    if (!window.confirm("Remove this labour line from the repair job?")) return;
    setSavingLabour(true);
    try {
      const res = await fetch(`${API_URL}/repair-jobs/${detail.numericId}/labour/${labourId}`, {
        method: "DELETE",
        credentials: "include",
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data.success) {
        notify(data.message || "Unable to remove labour.");
        return;
      }
      setDetail(data.data);
      notify("Labour removed and invoice synced.");
      await loadJobs();
    } catch {
      notify("Unable to reach the server.");
    } finally {
      setSavingLabour(false);
    }
  }

  async function runPartRequest(
    path: string,
    method: "POST" | "PATCH" | "DELETE",
    body: unknown,
    successMessage: string,
  ) {
    if (!detail) return;
    setSavingPart(true);
    try {
      const res = await fetch(`${API_URL}/repair-jobs/${detail.numericId}/parts${path}`, {
        method,
        headers: body === undefined ? undefined : { "Content-Type": "application/json" },
        credentials: "include",
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      let data: any = null;
      try {
        data = await res.json().catch(() => null);
      } catch {
        data = null;
      }
      if (!res.ok || !data?.success) {
        notify(data?.message || "Unable to update the spare part.");
        return;
      }
      setDetail(data.data);
      setExistingParts(data.data.parts ?? []);
      setPartEditor(null);
      notify(successMessage);
      await Promise.all([loadJobs(), loadOptions()]);
    } catch {
      notify("Unable to reach the server.");
    } finally {
      setSavingPart(false);
    }
  }

  async function addPartToExistingJob(part: PartOption) {
    if (!detail) return;
    const condition = addPartCondition;
    const available = condition === "BRAND_NEW" ? Number(part.newQty || 0) : Number(part.reconQty || 0);
    if (available <= 0) {
      notify(
        `${condition === "BRAND_NEW" ? "Brand new" : "Reconditioned"} stock is not available for ${part.name} (${part.code}).`,
      );
      return;
    }
    setPartSearch("");
    setPartSearchOpen(false);
    await runPartRequest(
      "",
      "POST",
      {
        partId: part.id,
        condition,
        quantity: 1,
        unitPrice: part.sellingPrice,
      },
      `${part.name} added to this job and deducted from stock.`,
    );
  }

  async function saveExistingPart(line: RepairJobPart) {
    if (!partEditor || partEditor.id !== line.id) return;
    const quantity = Number(partEditor.quantity);
    if (!Number.isInteger(quantity) || quantity <= 0) {
      notify("Enter a valid quantity.");
      return;
    }
    const unitPrice = Number(partEditor.unitPrice);
    if (!Number.isFinite(unitPrice) || unitPrice < 0) {
      notify("Enter a valid unit price.");
      return;
    }
    await runPartRequest(
      `/${line.id}`,
      "PATCH",
      { quantity, unitPrice, condition: partEditor.condition },
      "Part updated.",
    );
  }

  async function removeExistingPart(line: RepairJobPart) {
    if (line.stockStatus === "RETURNED") {
      notify("Returned parts cannot be removed.");
      return;
    }
    const wasIssued = line.stockStatus === "ISSUED";
    const message = wasIssued
      ? `Remove ${line.name} (${line.code}) from this job? Stock will be returned automatically.`
      : `Remove ${line.name} (${line.code}) from this job?`;
    if (!window.confirm(message)) return;
    await runPartRequest(
      `/${line.id}`,
      "DELETE",
      undefined,
      wasIssued ? "Part removed and stock returned." : "Requested part removed.",
    );
  }

  async function changePartQuantity(line: RepairJobPart, delta: number) {
    if (line.stockStatus === "RETURNED") {
      notify("Returned parts cannot be changed.");
      return;
    }
    if (savingPart) return;
    const nextQuantity = line.quantity + delta;
    if (nextQuantity < 1) {
      notify("Quantity cannot go below 1. Remove the part instead.");
      return;
    }
    await runPartRequest(
      `/${line.id}`,
      "PATCH",
      { quantity: nextQuantity },
      delta > 0
        ? `${line.name} quantity increased to ${nextQuantity}.`
        : `${line.name} quantity reduced to ${nextQuantity}.`,
    );
  }

  async function addServiceCharge() {
    if (!detail) return;
    const amount = Number(serviceCharge.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      notify("Enter a valid Repair charge amount greater than 0.");
      return;
    }
    const description = serviceCharge.description.trim() || "Repair Charge";
    setSavingService(true);
    try {
      const res = await fetch(`${API_URL}/repair-jobs/${detail.numericId}/labour`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ description, quantity: 1, unitPrice: amount }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        notify(data?.message || "Unable to add the Repair charge.");
        return;
      }
      setDetail(data.data);
      setServiceCharge({ description: "Repair Charge", amount: "" });
      notify(`${description} added to the job.`);
      await loadJobs();
    } catch {
      notify("Unable to reach the server.");
    } finally {
      setSavingService(false);
    }
  }

  async function issueExistingPart(line: RepairJobPart) {
    await runPartRequest(
      `/${line.id}/issue`,
      "POST",
      {},
      "Part issued and stock deducted.",
    );
  }

  async function returnExistingPart(line: RepairJobPart) {
    if (!window.confirm(`Return ${line.quantity} Ã— ${line.name} to stock?`)) return;
    await runPartRequest(
      `/${line.id}/return`,
      "POST",
      {},
      "Part returned and stock restored.",
    );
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
      const data = await res.json().catch(() => null);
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
    const selectedCustomer = options.customers.find((c) => c.id === form.customerId) || null;
    const selectedVehicle = options.vehicles.find((v) => v.id === form.vehicleId) || null;

    return (
      <main className="dashboard repair-page finance-page">
        <div className="repair-subheader">
          <button className="back-button" onClick={() => setMode("list")}>
            <ArrowLeft size={17} />
          </button>
          <div>
            <span>Repair Jobs / {editing ? detail?.id || editingId : "New Job"}</span>
            <h2>{editing ? `Edit Repair Job ${detail?.id || editingId}` : "Create New Repair Job"}</h2>
            <p>
              {editing
                ? "Update repair details, schedule, and assignment for this job."
                : "Register the customer and vehicle, then capture the repair requirements."}
            </p>
          </div>
          <span className="draft-indicator">
            {editing ? `Editing ${detail?.id || "job"}` : "Draft - Not saved yet"}
          </span>
        </div>

        <form id="repair-job-form" className="finance-form" onSubmit={handleSubmit}>
          <div>
            {formError && (
              <div className="login-error" role="alert" style={{ marginBottom: 14 }}>
                <span>{formError}</span>
              </div>
            )}

            {optionsError && (
              <div className="login-error" role="alert" style={{ marginBottom: 14 }}>
                <span>{optionsError}</span>
                <button type="button" onClick={() => void loadOptions()} disabled={optionsLoading}>
                  {optionsLoading ? "Retrying..." : "Retry"}
                </button>
              </div>
            )}

            <section className="form-card">
              <div className="form-card-title">
                <span><User size={19} /></span>
                <div>
                  <h3>Customer Information</h3>
                  <p>Select an existing customer or register a new one for this repair job.</p>
                </div>
              </div>

              {!editing && (
                <div className="form-grid">
                  <div className="job-field wide">
                    <span>Customer Type <em>*</em></span>
                    <div className="segmented-toggle">
                      <button type="button" className={form.customerMode === "existing" ? "active" : ""} onClick={() => switchCustomerMode("existing")}>Existing Customer</button>
                      <button type="button" className={form.customerMode === "new" ? "active" : ""} onClick={() => switchCustomerMode("new")}>New Customer</button>
                    </div>
                  </div>
                </div>
              )}

              <div className="form-grid">
                {form.customerMode === "existing" && !editing && (
                  <div className="wide">
                    <SearchableSelect
                      label="Select Customer"
                      placeholder="Search customer by name, phone or email..."
                      value={form.customerId}
                      onChange={selectCustomer}
                      options={customerSelectOptions}
                      loading={optionsLoading}
                      required
                      noResultsMessage={optionsLoaded ? "No active customers found. Use New Customer instead." : "Loading customers..."}
                    />
                  </div>
                )}

                <Field label="Customer Name" required>
                  <input required={form.customerMode === "new"} value={form.customerName} disabled={editing || form.customerMode === "existing"} onChange={(event) => updateForm({ customerName: event.target.value })} placeholder="Full name" autoComplete="off" name="repair-customer-name" />
                </Field>
                <Field label="Phone Number" required>
                  <input required={form.customerMode === "new"} value={form.customerPhone} disabled={editing || form.customerMode === "existing"} onChange={(event) => updateForm({ customerPhone: event.target.value })} placeholder="07X XXX XXXX" autoComplete="off" name="repair-customer-phone" inputMode="tel" />
                </Field>
                <Field label="Email Address">
                  <input type="email" value={form.customerEmail} disabled={editing || form.customerMode === "existing"} onChange={(event) => updateForm({ customerEmail: event.target.value })} placeholder="customer@email.com" autoComplete="off" name="repair-customer-email" />
                </Field>
                <Field label="Address" wide>
                  <input value={form.customerAddress} disabled={editing || form.customerMode === "existing"} onChange={(event) => updateForm({ customerAddress: event.target.value })} placeholder="Street, city and district" autoComplete="off" name="repair-customer-address" />
                </Field>
                {selectedCustomer && form.customerMode === "existing" && !editing && (
                  <div className="supplier-new-actions wide">
                    <small>Selected: <b>{selectedCustomer.name}</b>{selectedCustomer.phone ? ` | ${selectedCustomer.phone}` : ""}</small>
                  </div>
                )}
              </div>
            </section>

            <section className="form-card">
              <div className="form-card-title">
                <span><Car size={19} /></span>
                <div>
                  <h3>Vehicle Information</h3>
                  <p>Select a registered vehicle or add a new one for the selected customer.</p>
                </div>
              </div>

              {!editing && (
                <div className="form-grid">
                  <div className="job-field wide">
                    <span>Vehicle Type <em>*</em></span>
                    <div className="segmented-toggle">
                      <button type="button" className={form.vehicleMode === "existing" ? "active" : ""} onClick={() => updateForm(getVehicleModePatch("existing"))}>Existing Vehicle</button>
                      <button type="button" className={form.vehicleMode === "new" ? "active" : ""} onClick={() => updateForm(getVehicleModePatch("new"))}>New Vehicle</button>
                    </div>
                  </div>
                </div>
              )}

              <div className="form-grid form-grid-3">
                {form.vehicleMode === "existing" && !editing && (
                  <div className="wide">
                    <SearchableSelect
                      label="Select Vehicle"
                      placeholder={form.customerId ? "Search this customer's vehicles by registration..." : "Search vehicle by registration, make or model..."}
                      value={form.vehicleId}
                      onChange={selectVehicle}
                      options={vehicleSelectOptions}
                      loading={optionsLoading}
                      required
                      noResultsMessage={form.customerId ? "No vehicles registered for this customer yet. Use New Vehicle." : optionsLoaded ? "No vehicles registered yet." : "Loading vehicles..."}
                    />
                  </div>
                )}

                <Field label="Registration Number" required>
                  <input required={form.vehicleMode === "new"} value={form.registration} disabled={editing || form.vehicleMode === "existing"} onChange={(event) => updateForm({ registration: event.target.value })} placeholder="e.g. CAA-4587" />
                </Field>
                <Field label="Vehicle Type">
                  <Select value={form.vehicleType} onChange={(value) => updateForm({ vehicleType: value })} disabled={editing || form.vehicleMode === "existing"}>
                    {(options.vehicleTypes.length ? options.vehicleTypes : ["Car", "Van", "Lorry", "Other"]).map((type) => (<option key={type} value={type}>{type}</option>))}
                  </Select>
                </Field>
                <Field label="Make">
                  <input value={form.make} disabled={editing || form.vehicleMode === "existing"} onChange={(event) => updateForm({ make: event.target.value })} placeholder="e.g. Toyota" />
                </Field>
                <Field label="Model" required>
                  <input required={form.vehicleMode === "new"} value={form.model} disabled={editing || form.vehicleMode === "existing"} onChange={(event) => updateForm({ model: event.target.value })} placeholder="e.g. Prius" />
                </Field>
                <Field label="Year">
                  <input type="number" value={form.year} disabled={editing || form.vehicleMode === "existing"} onChange={(event) => updateForm({ year: event.target.value })} placeholder="e.g. 2018" />
                </Field>
                <Field label="Colour">
                  <input value={form.colour} disabled={editing || form.vehicleMode === "existing"} onChange={(event) => updateForm({ colour: event.target.value })} placeholder="e.g. Pearl White" />
                </Field>
                {selectedVehicle && form.vehicleMode === "existing" && !editing && (
                  <div className="supplier-new-actions wide">
                    <small>Selected: <b>{selectedVehicle.reg}</b> {selectedVehicle.make} {selectedVehicle.model}</small>
                  </div>
                )}
              </div>
            </section>

            <section className="form-card">
              <div className="form-card-title">
                <span><Wrench size={19} /></span>
                <div>
                  <h3>Repair Details</h3>
                  <p>Record the complaint, inspection details, schedule, and assignment.</p>
                </div>
              </div>
              <div className="form-grid form-grid-3">
                <Field label="Job ID">
                  <input value={editing ? detail?.id || editingId || "" : "Auto-generated"} disabled />
                </Field>
                <Field label="Received Date" required>
                  <DateInput
                    required
                    withTime
                    value={form.receivedDate}
                    onChange={(value) => updateForm({ receivedDate: value })}
                    disabled={editing}
                  />
                </Field>
                <Field label="Expected Completion">
                  <DateInput
                    value={form.expectedCompletion}
                    onChange={(value) => updateForm({ expectedCompletion: value })}
                  />
                </Field>
                <Field label="Priority" required>
                  <Select value={form.priority} onChange={(value) => updateForm({ priority: value as Priority })}>
                    {PRIORITY_OPTIONS.map((priority) => (<option key={priority}>{priority}</option>))}
                  </Select>
                </Field>
                <div>
                  <MechanicMultiSelect
                    label="Assign Mechanic(s)"
                    value={form.mechanicIds}
                    onChange={(ids) => updateForm({ mechanicIds: ids })}
                    options={mechanicSelectOptions}
                    loading={optionsLoading}
                    noResultsMessage={optionsLoaded ? "No active employees found. Add employees in Employee Management." : "Loading mechanics..."}
                  />
                </div>
                <Field label="Required Services">
                  <Select value={form.services} onChange={(value) => updateForm({ services: value })}>
                    {SERVICE_OPTIONS.map((service) => (<option key={service}>{service}</option>))}
                  </Select>
                </Field>
                <Field label="Customer Complaint" wide>
                  <textarea value={form.complaint} onChange={(event) => updateForm({ complaint: event.target.value })} placeholder="Describe the reported issue..." />
                </Field>
                <Field label="Initial Inspection Notes" wide>
                  <textarea value={form.inspectionNotes} onChange={(event) => updateForm({ inspectionNotes: event.target.value })} placeholder="Record visible issues, diagnostic findings and condition at receipt..." />
                </Field>
                <Field label="Additional Notes" wide>
                  <textarea value={form.additionalNotes} onChange={(event) => updateForm({ additionalNotes: event.target.value })} placeholder="Add internal notes or special customer requests..." />
                </Field>
              </div>
            </section>

            {!editing && (
              <section className="form-card spare-parts-card purchase-items">
                <div className="form-card-title">
                  <span><Package size={19} /></span>
                  <div>
                    <h3>Spare Parts</h3>
                    <p>Search inventory and add parts to this job. Stock is deducted when the job is saved.</p>
                  </div>
                </div>
                <div className="purchase-part-search spare-parts-search" style={{ paddingInline: 19 }}>
                  <label className="job-search">
                    <Search size={15} />
                    <input value={partSearch} onChange={(event) => { setPartSearch(event.target.value); setPartSearchOpen(true); }} onFocus={() => setPartSearchOpen(true)} onClick={() => setPartSearchOpen(true)} placeholder="Search spare parts by part code or part name..." />
                    {partSearch && <button type="button" onClick={() => { setPartSearch(""); setPartSearchOpen(false); }}><X size={13} /></button>}
                  </label>
                  {partSearchOpen && (
                    <div className="purchase-part-results">
                      {optionsLoading ? <div className="purchase-part-empty">Loading spare parts...</div>
                        : optionsError ? <div className="purchase-part-empty">{optionsError} <button type="button" onClick={() => void loadOptions()}>Retry</button></div>
                          : options.parts.length === 0 ? <div className="purchase-part-empty">No spare parts in inventory yet. Add parts in Inventory first.</div>
                            : partResults.length === 0 ? <div className="purchase-part-empty">No matching spare parts. Try a different code or name.</div>
                              : partResults.map((part) => (
                                <button key={part.id} type="button" onClick={() => addDraftPart(part)}>
                                  <span className="purchase-part-main"><b>{part.name}</b><small>{part.code}</small></span>
                                  <span className="purchase-part-stock">New {part.newQty} | Recon {part.reconQty}</span>
                                  <span className="purchase-part-price">{lkr(part.sellingPrice)}</span>
                                  <Plus size={14} />
                                </button>
                              ))}
                    </div>
                  )}
                </div>
                <div className="table-scroll">
                  <table className="invoice-lines-table purchase-lines spare-parts-table">
                    <thead>
                      <tr><th>Part Code</th><th>Part Name</th><th>Condition</th><th>Quantity</th><th>Unit Price</th><th>Subtotal</th><th>Action</th></tr>
                    </thead>
                    <tbody>
                      {draftParts.map((line) => {
                        const quantity = Math.max(0, Number(line.quantity) || 0);
                        const unitPrice = Math.max(0, Number(line.unitPrice) || 0);
                        return (
                          <tr key={line.key}>
                            <td><b>{line.code}</b></td>
                            <td><b>{line.name}</b><small>Available: New {line.newQty} | Recon {line.reconQty}</small></td>
                            <td>
                              <select value={line.condition} onChange={(event) => changeDraftPartCondition(line.key, event.target.value as ConditionCode)}>
                                <option value="BRAND_NEW">Brand New</option>
                                <option value="RECONDITIONED">Reconditioned</option>
                              </select>
                            </td>
                            <td><input className="quantity-input" type="number" min="1" step="1" value={line.quantity} onChange={(event) => updateDraftPart(line.key, { quantity: event.target.value })} /></td>
                            <td><div className="price-input"><span>LKR</span><input type="number" min="0" step="0.01" value={line.unitPrice} onChange={(event) => updateDraftPart(line.key, { unitPrice: event.target.value })} /></div></td>
                            <td><b>{lkr(quantity * unitPrice)}</b></td>
                            <td><button type="button" className="remove-line" title="Remove part" onClick={() => removeDraftPart(line.key)}><Trash2 size={14} /></button></td>
                          </tr>
                        );
                      })}
                      {draftParts.length === 0 && (
                        <tr><td colSpan={7} className="no-jobs"><Package size={22} /><b>No spare parts added</b><span>Search above to add parts (stock will be deducted).</span></td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
            )}

            {editing && (
              <section className="form-card spare-parts-card purchase-items">
                <div className="form-card-title">
                  <span><Package size={19} /></span>
                  <div>
                    <h3>Spare Parts</h3>
                    <p>Added parts deduct stock immediately. Editing quantity/condition or removing a part will adjust inventory automatically.</p>
                  </div>
                </div>
                <div className="purchase-part-search spare-parts-search" style={{ paddingInline: 19 }}>
                  <label className="job-search">
                    <Search size={15} />
                    <input value={partSearch} onChange={(event) => { setPartSearch(event.target.value); setPartSearchOpen(true); }} onFocus={() => setPartSearchOpen(true)} onClick={() => setPartSearchOpen(true)} placeholder="Search spare parts to request for this job..." />
                    {partSearch && <button type="button" onClick={() => { setPartSearch(""); setPartSearchOpen(false); }}><X size={13} /></button>}
                  </label>
                  <label className="job-filter" style={{ minWidth: 170 }}>
                    <span>Condition</span>
                    <select value={addPartCondition} onChange={(event) => setAddPartCondition(event.target.value as ConditionCode)}>
                      <option value="BRAND_NEW">Brand New</option>
                      <option value="RECONDITIONED">Reconditioned</option>
                    </select>
                  </label>
                  {partSearchOpen && (
                    <div className="purchase-part-results">
                      {optionsLoading ? <div className="purchase-part-empty">Loading spare parts...</div>
                        : optionsError ? <div className="purchase-part-empty">Spare parts could not be loaded.</div>
                          : options.parts.length === 0 ? <div className="purchase-part-empty">No spare parts in inventory yet.</div>
                            : partResults.length === 0 ? <div className="purchase-part-empty">No matching spare parts.</div>
                              : partResults.map((part) => {
                                const available = addPartCondition === "BRAND_NEW" ? Number(part.newQty || 0) : Number(part.reconQty || 0);
                                return (
                                  <button key={part.id} type="button" disabled={savingPart || available <= 0} onClick={() => void addPartToExistingJob(part)} title={available <= 0 ? `No ${addPartCondition === "BRAND_NEW" ? "brand new" : "reconditioned"} stock available` : undefined}>
                                    <span className="purchase-part-main"><b>{part.name}</b><small>{part.code}</small></span>
                                    <span className="purchase-part-stock">New {part.newQty} | Recon {part.reconQty}</span>
                                    <span className="purchase-part-price">{lkr(part.sellingPrice)}</span>
                                    <Plus size={14} />
                                  </button>
                                );
                              })}
                    </div>
                  )}
                </div>
                <div className="table-scroll">
                  <table className="invoice-lines-table purchase-lines spare-parts-table">
                    <thead>
                      <tr><th>Part Code</th><th>Part Name</th><th>Condition</th><th>Quantity</th><th>Unit Price</th><th>Subtotal</th><th>Status</th><th>Actions</th></tr>
                    </thead>
                    <tbody>
                      {existingParts.map((line) => {
                        const canEditLine = line.stockStatus !== "RETURNED";
                        const rowEditing = partEditor?.id === line.id;
                        const editor = rowEditing ? partEditor : null;
                        const quantity = editor ? Math.max(0, Number(editor.quantity) || 0) : line.quantity;
                        const unitPrice = editor ? Math.max(0, Number(editor.unitPrice) || 0) : line.unitPrice;
                        return (
                          <tr key={line.id}>
                            <td><b>{line.code}</b></td>
                            <td><b>{line.name}</b><small>Available: {line.availableStock}</small></td>
                            <td>{canEditLine && editor ? (
                              <select value={editor.condition} onChange={(event) => setPartEditor((current) => current ? { ...current, condition: event.target.value as ConditionCode } : current)}>
                                <option value="BRAND_NEW">Brand New</option>
                                <option value="RECONDITIONED">Reconditioned</option>
                              </select>
                            ) : <span className={`item-type ${line.conditionCode === "BRAND_NEW" ? "part" : "service"}`}>{line.condition}</span>}</td>
                            <td>{canEditLine && editor ? <input className="quantity-input" type="number" min="1" step="1" value={editor.quantity} onChange={(event) => setPartEditor((current) => current ? { ...current, quantity: event.target.value } : current)} /> : line.quantity}</td>
                            <td>{canEditLine && editor ? <div className="price-input"><span>LKR</span><input type="number" min="0" step="0.01" value={editor.unitPrice} onChange={(event) => setPartEditor((current) => current ? { ...current, unitPrice: event.target.value } : current)} /></div> : lkr(line.unitPrice)}</td>
                            <td><b>{lkr(quantity * unitPrice)}</b></td>
                            <td><span className={`status-chip ${line.stockStatus === "ISSUED" ? "warning" : line.stockStatus === "RETURNED" ? "danger" : "info"}`}><span />{line.stockStatus === "REQUESTED" ? "Requested" : line.stockStatus === "ISSUED" ? "Issued" : line.stockStatus === "RETURNED" ? "Returned" : line.stockStatus}</span></td>
                            <td className="part-row-actions">
                              {canEditLine && editor ? (<>
                                <button type="button" title="Save changes" onClick={() => void saveExistingPart(line)} disabled={savingPart}><Save size={13} /></button>
                                <button type="button" title="Cancel edit" onClick={() => setPartEditor(null)} disabled={savingPart}><X size={13} /></button>
                              </>) : canEditLine ? (
                                <button type="button" title="Edit part" onClick={() => setPartEditor({ id: line.id, quantity: String(line.quantity), unitPrice: String(line.unitPrice), condition: line.conditionCode })} disabled={savingPart}><Edit3 size={13} /></button>
                              ) : null}
                              {canEditLine && <button type="button" title="Remove part" onClick={() => void removeExistingPart(line)} disabled={savingPart}><Trash2 size={13} /></button>}
                              {line.stockStatus === "REQUESTED" && canIssueParts && <button type="button" className="part-issue-button" onClick={() => void issueExistingPart(line)} disabled={savingPart}>Issue</button>}
                              {line.stockStatus === "ISSUED" && canIssueParts && <button type="button" className="part-return-button" onClick={() => void returnExistingPart(line)} disabled={savingPart}>Return</button>}
                              {line.stockStatus === "RETURNED" && <small>No actions</small>}
                            </td>
                          </tr>
                        );
                      })}
                      {existingParts.length === 0 && (
                        <tr><td colSpan={8} className="no-jobs"><Package size={22} /><b>No spare parts on this job</b><span>Search above to add a part to this repair job.</span></td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
            )}
          </div>

          <aside className="invoice-summary-aside">
            <article className="detail-card">
              <div className="detail-card-title"><h3>Job Summary</h3></div>
              <div className="invoice-calculation">
                <div><span>Customer</span><b>{form.customerName || (form.customerMode === "existing" ? "Select customer" : "New customer")}</b></div>
                <div><span>Vehicle</span><b>{form.registration || (form.vehicleMode === "existing" ? "Select vehicle" : "New vehicle")}</b></div>
                <div><span>Priority</span><b>{form.priority}</b></div>
                <div><span>Service</span><b>{form.services || "-"}</b></div>
                <div><span>Parts</span><b>{editing ? existingParts.length : draftParts.length} line(s)</b></div>
                <div><span>Parts Total</span><b>{lkr(editing ? existingParts.reduce((s, p) => s + Number(p.subtotal || 0), 0) : draftPartsTotal)}</b></div>
                {!editing && (<>
                  <div><span>Other Charges</span><b>{lkr(otherCharges)}</b></div>
                  <div className="grand-total"><span>Estimated Total</span><strong>{lkr(estimatedJobTotal)}</strong></div>
                </>)}
                {editing && <div><span>Estimated Cost</span><b>{lkr(Number(form.estimatedCost) || 0)}</b></div>}
              </div>
              {!editing && (
                <div style={{ marginTop: 14 }}>
                  <Field label="Other Charges (LKR)">
                    <input type="number" min="0" value={form.estimatedCost} onChange={(event) => updateForm({ estimatedCost: event.target.value })} placeholder="0" />
                  </Field>
                </div>
              )}
            </article>
            <div className="stock-deduction-note purchase-stock-note">
              <PackageCheck size={17} />
              <div>
                <b>Stock handling</b>
                <p>Parts added to a repair job deduct stock immediately. Removing or changing an issued part adjusts inventory automatically.</p>
              </div>
            </div>
          </aside>
        </form>

        <div className="form-actions">
          <button type="button" onClick={() => setMode(editingId && detail ? "details" : "list")} disabled={loading}>Cancel</button>
          <button className="primary-action" type="submit" form="repair-job-form" disabled={loading}>
            {editing ? <Save size={16} /> : <Plus size={16} />}
            {loading ? "Saving..." : editing ? "Save Changes" : "Create Repair Job"}
          </button>
        </div>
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
              <h2>Loading jobâ€¦</h2>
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

    const finalizedJob = ["Completed", "Delivered", "Cancelled"].includes(detail.status);
    const canModifyParts = canEditRepairs && !finalizedJob;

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
            {/*}  {canEditRepairs && (
              <button className="primary-action" onClick={() => startEdit(detail)}>
                <Edit3 size={15} /> Edit Job
              </button>
            )} */}
            {canDeleteRepairs && (
              <button
                onClick={() => deleteJob(detail.numericId)}
                disabled={deleting}
                title="Delete repair job"
              >
                <X size={15} /> {deleting ? "Deletingâ€¦" : "Delete"}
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
                    {savingStatus ? "Savingâ€¦" : "Update Status"}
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
                  {canEditRepairs && editSection !== "customer" && (
                    <button
                      type="button"
                      title="Edit customer information"
                      onClick={() => openDetailEdit("customer")}
                    >
                      <Edit3 size={13} /> Edit
                    </button>
                  )}
                </div>
                {editSection === "customer" ? (
                  <div className="detail-edit">
                    <Field label="Customer Name" required>
                      <input
                        value={customerEdit.fullName}
                        onChange={(event) =>
                          setCustomerEdit({ ...customerEdit, fullName: event.target.value })
                        }
                        placeholder="Full name"
                        autoComplete="off"
                      />
                    </Field>
                    <Field label="Phone Number" required>
                      <input
                        value={customerEdit.phone}
                        onChange={(event) =>
                          setCustomerEdit({ ...customerEdit, phone: event.target.value })
                        }
                        placeholder="07X XXX XXXX"
                        inputMode="tel"
                        autoComplete="off"
                      />
                    </Field>
                    <Field label="Email Address">
                      <input
                        type="email"
                        value={customerEdit.email}
                        onChange={(event) =>
                          setCustomerEdit({ ...customerEdit, email: event.target.value })
                        }
                        placeholder="customer@email.com"
                        autoComplete="off"
                      />
                    </Field>
                    <Field label="Address">
                      <input
                        value={customerEdit.address}
                        onChange={(event) =>
                          setCustomerEdit({ ...customerEdit, address: event.target.value })
                        }
                        placeholder="Street, city and district"
                        autoComplete="off"
                      />
                    </Field>
                    <div className="detail-edit-actions">
                      <button type="button" onClick={() => setEditSection(null)} disabled={savingEdit}>
                        Cancel
                      </button>
                      <button
                        type="button"
                        className="primary-action"
                        onClick={() => void saveDetailEdit()}
                        disabled={savingEdit}
                      >
                        {savingEdit ? "Savingâ€¦" : "Save Changes"}
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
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
                        <dd>{detail.phone || "â€”"}</dd>
                      </div>
                      <div>
                        <dt>
                          <Mail size={14} /> Email
                        </dt>
                        <dd>{detail.email || "â€”"}</dd>
                      </div>
                      <div>
                        <dt>
                          <MapPin size={14} /> Address
                        </dt>
                        <dd>{detail.address || "â€”"}</dd>
                      </div>
                    </dl>
                  </>
                )}
              </article>

              <article className="detail-card info-card">
                <div className="detail-card-title">
                  <h3>Vehicle Information</h3>
                  {canEditRepairs && editSection !== "vehicle" && (
                    <button
                      type="button"
                      title="Edit vehicle information"
                      onClick={() => openDetailEdit("vehicle")}
                    >
                      <Edit3 size={13} /> Edit
                    </button>
                  )}
                </div>
                {editSection === "vehicle" ? (
                  <div className="detail-edit">
                    <div className="detail-edit-grid">
                      <Field label="Registration Number" required>
                        <input
                          value={vehicleEdit.registrationNumber}
                          onChange={(event) =>
                            setVehicleEdit({ ...vehicleEdit, registrationNumber: event.target.value })
                          }
                          placeholder="e.g. CAA-4587"
                          autoComplete="off"
                        />
                      </Field>
                      <Field label="Vehicle Type">
                        <Select
                          value={vehicleEdit.typeName}
                          onChange={(value) => setVehicleEdit({ ...vehicleEdit, typeName: value })}
                        >
                          {Array.from(
                            new Set(
                              [...options.vehicleTypes, detail.type, "Car", "Van", "Lorry", "Other"].filter(
                                (type): type is string => Boolean(type),
                              ),
                            ),
                          ).map((type) => (
                            <option key={type} value={type}>
                              {type}
                            </option>
                          ))}
                        </Select>
                      </Field>
                      <Field label="Make">
                        <input
                          value={vehicleEdit.make}
                          onChange={(event) =>
                            setVehicleEdit({ ...vehicleEdit, make: event.target.value })
                          }
                          placeholder="e.g. Toyota"
                          autoComplete="off"
                        />
                      </Field>
                      <Field label="Model">
                        <input
                          value={vehicleEdit.model}
                          onChange={(event) =>
                            setVehicleEdit({ ...vehicleEdit, model: event.target.value })
                          }
                          placeholder="e.g. Prius"
                          autoComplete="off"
                        />
                      </Field>
                      <Field label="Year">
                        <input
                          type="number"
                          value={vehicleEdit.year}
                          onChange={(event) =>
                            setVehicleEdit({ ...vehicleEdit, year: event.target.value })
                          }
                          placeholder="e.g. 2018"
                          autoComplete="off"
                        />
                      </Field>
                      <Field label="Colour">
                        <input
                          value={vehicleEdit.colour}
                          onChange={(event) =>
                            setVehicleEdit({ ...vehicleEdit, colour: event.target.value })
                          }
                          placeholder="e.g. Pearl White"
                          autoComplete="off"
                        />
                      </Field>
                    </div>
                    <div className="detail-edit-actions">
                      <button type="button" onClick={() => setEditSection(null)} disabled={savingEdit}>
                        Cancel
                      </button>
                      <button
                        type="button"
                        className="primary-action"
                        onClick={() => void saveDetailEdit()}
                        disabled={savingEdit}
                      >
                        {savingEdit ? "Savingâ€¦" : "Save Changes"}
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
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
                        <dd>{detail.type || "â€”"}</dd>
                      </div>
                      <div>
                        <dt>Year</dt>
                        <dd>{detail.year ?? "â€”"}</dd>
                      </div>
                      <div>
                        <dt>Colour</dt>
                        <dd>{detail.colour || "â€”"}</dd>
                      </div>
                      <div>
                        <dt>Make</dt>
                        <dd>{detail.make || "â€”"}</dd>
                      </div>
                    </dl>
                  </>
                )}
              </article>
            </div>

            <article className="detail-card complaint-card">
              <div className="detail-card-title">
                <h3>Complaint &amp; Inspection</h3>
                {canEditRepairs && editSection !== "notes" && (
                  <button
                    type="button"
                    title="Edit complaint and inspection"
                    onClick={() => openDetailEdit("notes")}
                  >
                    <Edit3 size={13} /> Edit
                  </button>
                )}
              </div>
              {editSection === "notes" ? (
                <div className="detail-edit">
                  <Field label="Customer Complaint">
                    <textarea
                      value={notesEdit.complaint}
                      onChange={(event) =>
                        setNotesEdit({ ...notesEdit, complaint: event.target.value })
                      }
                      placeholder="Describe the reported issue..."
                    />
                  </Field>
                  <Field label="Inspection Findings">
                    <textarea
                      value={notesEdit.inspectionNotes}
                      onChange={(event) =>
                        setNotesEdit({ ...notesEdit, inspectionNotes: event.target.value })
                      }
                      placeholder="Record visible issues and diagnostic findings..."
                    />
                  </Field>
                  <Field label="Additional Notes">
                    <textarea
                      value={notesEdit.additionalNotes}
                      onChange={(event) =>
                        setNotesEdit({ ...notesEdit, additionalNotes: event.target.value })
                      }
                      placeholder="Add internal notes or special customer requests..."
                    />
                  </Field>
                  <div className="detail-edit-actions">
                    <button type="button" onClick={() => setEditSection(null)} disabled={savingEdit}>
                      Cancel
                    </button>
                    <button
                      type="button"
                      className="primary-action"
                      onClick={() => void saveDetailEdit()}
                      disabled={savingEdit}
                    >
                      {savingEdit ? "Savingâ€¦" : "Save Changes"}
                    </button>
                  </div>
                </div>
              ) : (
                <>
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
                </>
              )}
            </article>

            <article className="detail-card services-card">
              <div className="detail-card-title">
                <div>
                  <h3>Services &amp; Parts</h3>
                  <p>Labour and inventory allocated to this job</p>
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
                    <th>Actions</th>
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
                      <td className="part-row-actions">
                        {canModifyParts && (
                          <button
                            type="button"
                            title="Remove labour"
                            onClick={() => void removeLabour(item.id)}
                            disabled={savingLabour}
                          >
                            <Trash2 size={12} />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                  {detail.parts.map((item) => {
                    const canModifyLine = canModifyParts && item.stockStatus !== "RETURNED";
                    const editableQty = canModifyLine;
                    return (
                      <tr key={`part-${item.id}`}>
                        <td>
                          <b>{item.name}</b>
                          <small>
                            {item.code} - {item.condition}
                          </small>
                        </td>
                        <td>
                          <span className="item-type part">Part</span>
                          <small>
                            {item.stockStatus === "REQUESTED"
                              ? "Requested"
                              : item.stockStatus === "ISSUED"
                                ? "Issued"
                                : item.stockStatus === "RETURNED"
                                  ? "Returned"
                                  : item.stockStatus}
                          </small>
                        </td>
                        <td>
                          {editableQty ? (
                            <div className="qty-stepper">
                              <button
                                type="button"
                                title="Decrease quantity"
                                onClick={() => void changePartQuantity(item, -1)}
                                disabled={savingPart || item.quantity <= 1}
                              >
                                <Minus size={12} />
                              </button>
                              <span>{item.quantity}</span>
                              <button
                                type="button"
                                title="Increase quantity"
                                onClick={() => void changePartQuantity(item, 1)}
                                disabled={savingPart}
                              >
                                <Plus size={12} />
                              </button>
                            </div>
                          ) : (
                            item.quantity
                          )}
                        </td>
                        <td>{lkr(item.unitPrice)}</td>
                        <td>
                          <b>{lkr(item.subtotal)}</b>
                        </td>
                        <td className="part-row-actions">
                          {canModifyLine && (
                            <button
                              type="button"
                              title="Remove part"
                              onClick={() => void removeExistingPart(item)}
                              disabled={savingPart}
                            >
                              <Trash2 size={12} /> Remove
                            </button>
                          )}
                          {!canModifyParts && item.stockStatus !== "RETURNED" && <small>Locked</small>}
                        </td>
                      </tr>
                    );
                  })}                  {!detail.labour.length && !detail.parts.length && (
                    <tr>
                      <td colSpan={6} className="no-jobs">
                        <FileText size={20} />
                        <b>No parts or services added yet</b>
                        <span>Parts and labour will appear here once recorded.</span>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
              {canModifyParts && (
                <div className="parts-editor">
                  <div className="parts-editor-head">
                    <span>
                      <Package size={15} /> Add Spare Part
                    </span>
                    <small>
                      Search inventory to add parts. Use + / âˆ’ in the Qty column to change
                      quantity. Stock is deducted when the job is saved.
                    </small>
                  </div>
                  <div className="purchase-part-search spare-parts-search parts-editor-search">
                    <label className="job-search">
                      <Search size={15} />
                      <input
                        value={partSearch}
                        onChange={(event) => {
                          setPartSearch(event.target.value);
                          setPartSearchOpen(true);
                        }}
                        onFocus={() => setPartSearchOpen(true)} onClick={() => setPartSearchOpen(true)}
                        placeholder="Search spare parts by part code or part name..."
                      />
                      {partSearch && (
                        <button
                          type="button"
                          onClick={() => {
                            setPartSearch("");
                            setPartSearchOpen(false);
                          }}
                        >
                          <X size={13} />
                        </button>
                      )}
                    </label>
                    <label className="job-filter" style={{ minWidth: 170 }}>
                      <span>Condition</span>
                      <select
                        value={addPartCondition}
                        onChange={(event) => setAddPartCondition(event.target.value as ConditionCode)}
                      >
                        <option value="BRAND_NEW">Brand New</option>
                        <option value="RECONDITIONED">Reconditioned</option>
                      </select>
                    </label>
                    {partSearchOpen && (
                      <div className="purchase-part-results">
                        {optionsLoading ? (
                          <div className="purchase-part-empty">Loading spare parts...</div>
                        ) : optionsError ? (
                          <div className="purchase-part-empty">
                            {optionsError}{" "}
                            <button type="button" onClick={() => void loadOptions()}>
                              Retry
                            </button>
                          </div>
                        ) : options.parts.length === 0 ? (
                          <div className="purchase-part-empty">
                            No spare parts in inventory yet. Add parts in Inventory first.
                          </div>
                        ) : partResults.length === 0 ? (
                          <div className="purchase-part-empty">
                            No matching spare parts. Try a different code or name.
                          </div>
                        ) : (
                          partResults.map((part) => {
                            const available =
                              addPartCondition === "BRAND_NEW"
                                ? Number(part.newQty || 0)
                                : Number(part.reconQty || 0);
                            return (
                              <button
                                key={part.id}
                                type="button"
                                disabled={savingPart || available <= 0}
                                title={
                                  available <= 0
                                    ? `No ${addPartCondition === "BRAND_NEW" ? "brand new" : "reconditioned"} stock available`
                                    : undefined
                                }
                                onClick={() => void addPartToExistingJob(part)}
                              >
                                <span className="purchase-part-main">
                                  <b>{part.name}</b>
                                  <small>{part.code}</small>
                                </span>
                                <span className="purchase-part-stock">
                                  New {part.newQty} | Recon {part.reconQty}
                                </span>
                                <span className="purchase-part-price">{lkr(part.sellingPrice)}</span>
                                <Plus size={14} />
                              </button>
                            );
                          })
                        )}
                      </div>
                    )}
                  </div>
                  <small className="parts-editor-note">
                    <PackageCheck size={13} /> Select the condition, then add a part. Stock is deducted
                    immediately and adjusts automatically on edit/remove.
                  </small>
                </div>
              )}
              {canModifyParts && (
                <div className="parts-editor service-charge-editor">
                  <div className="parts-editor-head">
                    <span>
                      <CircleDollarSign size={15} /> Repair Charge
                    </span>
                    <small>
                      Add a labour or Repair charge. It is included in the cost summary.
                    </small>
                  </div>
                  <div className="service-charge-form">
                    <label>
                      <span>Description</span>
                      <input
                        value={serviceCharge.description}
                        onChange={(event) =>
                          setServiceCharge((current) => ({
                            ...current,
                            description: event.target.value,
                          }))
                        }
                        placeholder="e.g. Repair Charge / Wheel Alignment"
                      />
                    </label>
                    <label>
                      <span>Amount (LKR)</span>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={serviceCharge.amount}
                        onChange={(event) =>
                          setServiceCharge((current) => ({ ...current, amount: event.target.value }))
                        }
                        placeholder="0"
                      />
                    </label>
                    <button
                      type="button"
                      className="primary-action"
                      onClick={() => void addServiceCharge()}
                      disabled={savingService}
                    >
                      <Plus size={14} /> {savingService ? "Addingâ€¦" : "Add Repair Charge"}
                    </button>
                  </div>
                </div>
              )}
            </article>
          </div>

          <aside className="detail-aside">
            <article className="detail-card assignment-card">
              <div className="detail-card-title">
                <h3>Assigned Mechanic(s)</h3>
              </div>
              {(detail.mechanics?.length ? detail.mechanics : detail.mechanic && detail.mechanic !== "Unassigned" ? [detail.mechanic] : []).map((name: string, index: number) => (
                <div className="assigned-person" key={name}>
                  <span>{index === 0 ? detail.initials : name.split(/\s+/).map((p) => p[0]).slice(0, 2).join("")}</span>
                  <div>
                    <b>{name}</b>
                    <small>Technician</small>
                  </div>
                  <i>Available</i>
                </div>
              ))}
              {(!detail.mechanics?.length && (!detail.mechanic || detail.mechanic === "Unassigned")) && (
                <div className="assigned-person">
                  <span>--</span>
                  <div><b>Unassigned</b><small>No technician assigned</small></div>
                  <i>Unassigned</i>
                </div>
              )}
              <div className="job-meta">
                <div>
                  <span>Priority</span>
                  <b className={`priority ${detail.priority.toLowerCase()}`}>{detail.priority}</b>
                </div>
                <div>
                  <span>Expected Completion</span>
                  <b>{formatDisplayDate(detail.expectedCompletion) || "â€”"}</b>
                </div>
                <div>
                  <span>Current Status</span>
                  <b>{detail.status}</b>
                </div>
              </div>
              <div className="form-actions" style={{ marginTop: 16 }}>
                <MechanicMultiSelect
                  label="Assign Mechanic(s)"
                  value={assignMechanicIds}
                  onChange={setAssignMechanicIds}
                  options={mechanicSelectOptions}
                  loading={optionsLoading}
                  noResultsMessage={
                    optionsLoaded
                      ? "No active mechanics found. Add a Mechanic in User Management (or an active employee)."
                      : "Loading mechanics..."
                  }
                />
                <button onClick={() => void saveMechanic()} disabled={savingMechanic}>
                  {savingMechanic ? "Savingâ€¦" : "Assign"}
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
                <b>â€”</b>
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
                            ? `${item.oldStatus} â†’ ${item.status}`
                            : `Status set to ${item.status}`}
                        </b>
                        <small>
                          {item.changedBy} Â· {formatHistoryDate(item.changedAt)}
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
        {canEditRepairs && (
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
                ? `${filteredJobs.length} jobs found Â· Updated just now`
                : "Loading jobsâ€¦"}
            </p>
          </div>
          {/*<button onClick={() => notify("Table settings opened")}>
            <Settings2 size={15} /> Columns
          </button>*/}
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
                        {/*<button onClick={() => openDetails(job, true)}>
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
                        </button>*/}
                      </div>
                    )}
                  </td>
                </tr>
              ))}
              {!filteredJobs.length && (
                <tr>
                  <td className="no-jobs" colSpan={10}>
                    <Search size={22} />
                    <b>{loaded ? "No repair jobs found" : "Loading repair jobsâ€¦"}</b>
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
            Showing 1â€“{filteredJobs.length} of {filteredJobs.length} jobs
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
