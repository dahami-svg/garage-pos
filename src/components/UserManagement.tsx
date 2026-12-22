import { FormEvent, useEffect, useMemo, useState } from "react";
import {
  Activity,
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Edit3,
  Eye,
  Filter,
  KeyRound,
  LockKeyhole,
  Mail,
  MoreHorizontal,
  Phone,
  Plus,
  Search,
  Shield,
  ShieldCheck,
  UserCheck,
  UserCog,
  UserRound,
  Users,
  UserX,
  X,
} from "lucide-react";
import { MODULE_PERMISSIONS } from "../lib/permissions";

type Role = "Administrator" | "Manager" | "Cashier" | "Mechanic" | "Storekeeper";
type UserStatus = "Active" | "Inactive";
type AppUser = {
  id: string;
  userCode?: string;
  name: string;
  initials: string;
  email: string;
  phone: string;
  username: string;
  role: Role;
  roles?: string[];
  status: UserStatus;
  lastLogin: string;
  joined: string;
  color: string;
};
type Mode = "list" | "form" | "details";

import { API_URL } from "../lib/api";
const modulePermissionKeys = MODULE_PERMISSIONS;
const permissionNames = Object.keys(modulePermissionKeys);
const roleDefaults: Record<Role, string[]> = {
  Administrator: permissionNames,
  Manager: permissionNames.filter((x) => x !== "Settings" && x !== "Users"),
  Cashier: ["Dashboard", "Customers", "Vehicles", "Sales", "Payments", "Attendance"],
  Mechanic: ["Dashboard", "Customers", "Vehicles", "Repairs"],
  Storekeeper: ["Dashboard", "Inventory", "Purchases", "Reports"],
};
const managedPermissionKeys = new Set(Object.values(modulePermissionKeys));

function normalizeUser(raw: any): AppUser {
  return {
    id: String(raw.id),
    userCode: raw.userCode,
    name: raw.name ?? "",
    initials: raw.initials ?? "U",
    email: raw.email ?? "",
    phone: raw.phone ?? "",
    username: raw.username ?? "",
    role: (raw.role ?? "Cashier") as Role,
    roles: Array.isArray(raw.roles) ? raw.roles : undefined,
    status: raw.status === "Inactive" ? "Inactive" : "Active",
    lastLogin: raw.lastLogin ?? "Never",
    joined: raw.joined ?? "",
    color: raw.color ?? "#2563eb",
  };
}

async function fetchEffectiveModules(userId: string): Promise<string[]> {
  const response = await fetch(`${API_URL}/users/${userId}/permissions`, {
    credentials: "include",
  });
  const data = await response.json().catch(() => ({}));

  if (!response.ok || !data.success) {
    throw new Error(data.message || "Unable to load user permissions.");
  }

  const allowed = new Set<string>(
    Array.isArray(data.rolePermissions) ? data.rolePermissions : [],
  );

  for (const override of Array.isArray(data.overrides) ? data.overrides : []) {
    if (override.effect === "ALLOW") {
      allowed.add(override.permissionKey);
    } else {
      allowed.delete(override.permissionKey);
    }
  }

  return permissionNames.filter((name) => {
    const key = modulePermissionKeys[name];
    return key ? allowed.has(key) : false;
  });
}

async function savePermissionOverrides(
  userId: string,
  roleName: Role,
  selectedModules: string[],
) {
  const response = await fetch(`${API_URL}/users/${userId}/permissions`, {
    credentials: "include",
  });
  const existing = await response.json().catch(() => ({}));
  const preserved = Array.isArray(existing.overrides)
    ? existing.overrides.filter(
        (override: any) => !managedPermissionKeys.has(override.permissionKey),
      )
    : [];

  const defaults = roleDefaults[roleName] ?? [];
  const overrides: Array<{ permissionKey: string; effect: "ALLOW" | "DENY" }> = [
    ...preserved,
  ];

  for (const name of permissionNames) {
    const key = modulePermissionKeys[name];
    if (!key) continue;

    const shouldAllow = selectedModules.includes(name);
    const roleAllows = defaults.includes(name);
    if (shouldAllow !== roleAllows) {
      overrides.push({
        permissionKey: key,
        effect: shouldAllow ? "ALLOW" : "DENY",
      });
    }
  }

  const saveResponse = await fetch(`${API_URL}/users/${userId}/permissions`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({ overrides }),
  });
  const saveData = await saveResponse.json().catch(() => ({}));

  if (!saveResponse.ok || !saveData.success) {
    throw new Error(saveData.message || "Unable to save user permissions.");
  }
}

export default function UserManagement({ notify }: { notify: (m: string) => void }) {
  const [users, setUsers] = useState<AppUser[]>([]),
    [mode, setMode] = useState<Mode>("list"),
    [selectedId, setSelectedId] = useState(""),
    [search, setSearch] = useState(""),
    [role, setRole] = useState("All Roles"),
    [status, setStatus] = useState("All Statuses"),
    [menu, setMenu] = useState<string | null>(null),
    [editing, setEditing] = useState(false),
    [dialog, setDialog] = useState<"status" | "reset" | null>(null);
  const [formRole, setFormRole] = useState<Role>("Cashier"),
    [formStatus, setFormStatus] = useState<UserStatus>("Active"),
    [permissions, setPermissions] = useState<string[]>(roleDefaults.Cashier),
    [userPermissions, setUserPermissions] = useState<Record<string, string[]>>({}),
    [password, setPassword] = useState(""),
    [confirmPassword, setConfirmPassword] = useState(""),
    [passwordError, setPasswordError] = useState("");
  const [loading, setLoading] = useState(true),
    [saving, setSaving] = useState(false),
    [listError, setListError] = useState(""),
    [formError, setFormError] = useState("");

  const loadUsers = async () => {
    setLoading(true);
    setListError("");
    try {
      const response = await fetch(`${API_URL}/users`, {
        credentials: "include",
      });
      const data = await response.json().catch(() => ({}));

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Unable to load users.");
      }

      const nextUsers = Array.isArray(data.users)
        ? data.users.map(normalizeUser)
        : [];
      setUsers(nextUsers);
      setSelectedId((current) =>
        nextUsers.some((user: AppUser) => user.id === current)
          ? current
          : nextUsers[0]?.id ?? "",
      );
    } catch (error) {
      setUsers([]);
      setListError(
        error instanceof Error ? error.message : "Unable to load users.",
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadUsers();
  }, []);

  const selected = users.find((x) => x.id === selectedId) ?? users[0];
  const filtered = useMemo(
    () =>
      users.filter(
        (x) =>
          [x.name, x.email, x.phone, x.username].some((v) =>
            v.toLowerCase().includes(search.toLowerCase()),
          ) &&
          (role === "All Roles" || x.role === role) &&
          (status === "All Statuses" || x.status === status),
      ),
    [users, search, role, status],
  );
  const openDetails = (u: AppUser) => {
    setSelectedId(u.id);
    setMenu(null);
    setMode("details");
    window.scrollTo(0, 0);

    void fetchEffectiveModules(u.id)
      .then((moduleNames) => {
        setUserPermissions((items) => ({ ...items, [u.id]: moduleNames }));
      })
      .catch(() => {
        /* Fall back to the role defaults if permissions cannot be loaded. */
      });
  };
  const openForm = (u?: AppUser) => {
    if (u) {
      setSelectedId(u.id);
      setFormRole(u.role);
      setFormStatus(u.status);
      setPermissions(userPermissions[u.id] ?? roleDefaults[u.role]);

      // Refresh the effective permissions (role grants + overrides) without
      // delaying the form so the existing UI stays responsive.
      void fetchEffectiveModules(u.id)
        .then((moduleNames) => {
          setPermissions(moduleNames);
          setUserPermissions((items) => ({ ...items, [u.id]: moduleNames }));
        })
        .catch(() => {
          /* Keep the role defaults if permissions cannot be loaded. */
        });
    } else {
      setFormRole("Cashier");
      setFormStatus("Active");
      setPermissions(roleDefaults.Cashier);
    }
    setPassword("");
    setConfirmPassword("");
    setPasswordError("");
    setFormError("");
    setEditing(!!u);
    setMenu(null);
    setMode("form");
    window.scrollTo(0, 0);
  };
  const setRoleAndPermissions = (r: Role) => {
    setFormRole(r);
    setPermissions([...roleDefaults[r]]);
  };
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (saving) return;

    setFormError("");
    setPasswordError("");

    if (!editing && password.length < 8) {
      setPasswordError("Password must contain at least 8 characters");
      return;
    }
    if (!editing && password !== confirmPassword) {
      setPasswordError("Passwords do not match");
      return;
    }

    const values = new FormData(e.currentTarget as HTMLFormElement);
    const name = String(values.get("fullName") ?? "").trim();
    const email = String(values.get("email") ?? "").trim();
    const phone = String(values.get("phone") ?? "").trim();
    const username = String(values.get("username") ?? "").trim();

    if (!name || !username) {
      setFormError("Full name and username are required.");
      return;
    }

    setSaving(true);

    try {
      if (editing) {
        if (!selected) {
          setFormError("No user is selected.");
          return;
        }

        const response = await fetch(`${API_URL}/users/${selected.id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({
            fullName: name,
            email,
            phone,
            username,
            role: formRole,
            status: formStatus,
          }),
        });
        const data = await response.json().catch(() => ({}));

        if (!response.ok || !data.success) {
          setFormError(data.message || "Failed to update user.");
          return;
        }

        try {
          await savePermissionOverrides(selected.id, formRole, permissions);
          setUserPermissions((items) => ({
            ...items,
            [selected.id]: [...permissions],
          }));
        } catch (error) {
          setListError(
            error instanceof Error
              ? error.message
              : "User saved, but permissions could not be updated.",
          );
        }

        await loadUsers();
        notify(data.message || `${name} updated successfully`);
        setMode("details");
      } else {
        const response = await fetch(`${API_URL}/users`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({
            fullName: name,
            email,
            phone,
            username,
            role: formRole,
            status: formStatus,
            password,
          }),
        });
        const data = await response.json().catch(() => ({}));

        if (!response.ok || !data.success) {
          setFormError(data.message || "Failed to create user.");
          return;
        }

        const newUserId =
          data.user?.id !== undefined ? String(data.user.id) : "";

        if (newUserId) {
          try {
            await savePermissionOverrides(newUserId, formRole, permissions);
            setUserPermissions((items) => ({
              ...items,
              [newUserId]: [...permissions],
            }));
          } catch (error) {
            setListError(
              error instanceof Error
                ? error.message
                : "User created, but permissions could not be updated.",
            );
          }
          setSelectedId(newUserId);
        }

        await loadUsers();
        notify(data.message || "New user account created");
        setMode("list");
      }
    } catch (error) {
      setFormError(
        error instanceof Error
          ? error.message
          : "Unable to connect to the server.",
      );
    } finally {
      setSaving(false);
    }
  };
  const toggleStatus = async () => {
    if (!selected) return;

    const nextStatus: UserStatus =
      selected.status === "Active" ? "Inactive" : "Active";
    setDialog(null);

    try {
      const response = await fetch(
        `${API_URL}/users/${selected.id}/status`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ status: nextStatus }),
        },
      );
      const data = await response.json().catch(() => ({}));

      if (!response.ok || !data.success) {
        notify(data.message || "Failed to update user status.");
        return;
      }

      await loadUsers();
      notify(
        data.message ||
          `${selected.name} ${
            nextStatus === "Inactive" ? "deactivated" : "activated"
          }`,
      );
    } catch {
      notify("Unable to connect to the server.");
    }
  };
  const resetPassword = async (newPassword: string) => {
    if (!selected) {
      return { success: false, message: "No user is selected." };
    }

    try {
      const response = await fetch(
        `${API_URL}/users/${selected.id}/reset-password`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ newPassword }),
        },
      );
      const data = await response.json().catch(() => ({}));

      return {
        success: response.ok && data.success === true,
        message:
          data.message ||
          (response.ok
            ? "Password reset successfully."
            : "Failed to reset password."),
      };
    } catch {
      return { success: false, message: "Unable to connect to the server." };
    }
  };
  if (mode === "form")
    return (
      <main className="dashboard repair-page users-page">
        <div className="repair-subheader">
          <button className="back-button" onClick={() => setMode(editing ? "details" : "list")}>
            <ArrowLeft size={17} />
          </button>
          <div>
            <span>
              Users / {editing ? selected.userCode ?? selected.id : "New User"}
            </span>
            <h2>{editing ? "Edit User" : "Add New User"}</h2>
            <p>Configure account credentials, role and system permissions.</p>
          </div>
          <span className="draft-indicator">
            {editing
              ? selected.userCode ?? selected.id
              : "New · Automatic ID"}
          </span>
        </div>
        <form className="job-form user-form" onSubmit={submit}>
          <section className="form-card">
            <div className="form-card-title">
              <span>
                <UserRound size={19} />
              </span>
              <div>
                <h3>Personal Information</h3>
                <p>Contact and account identification.</p>
              </div>
            </div>
            <div className="form-grid form-grid-3">
              <Field label="Full Name" required>
                <input
                  name="fullName"
                  required
                  defaultValue={editing ? selected.name : ""}
                  placeholder="Full name"
                />
              </Field>
              <Field label="Email Address" required>
                <input
                  name="email"
                  required
                  type="email"
                  defaultValue={editing ? selected.email : ""}
                  placeholder="user@autocare.lk"
                />
              </Field>
              <Field label="Phone Number" required>
                <input
                  name="phone"
                  required
                  pattern="(?:0|\+94)[0-9 ]{9,12}"
                  defaultValue={editing ? selected.phone : ""}
                  placeholder="077 123 4567"
                />
              </Field>
              <Field label="Username" required>
                <input
                  name="username"
                  required
                  minLength={4}
                  defaultValue={editing ? selected.username : ""}
                  placeholder="first.role"
                />
              </Field>
              <Field label="Role" required>
                <Select
                  value={formRole}
                  change={(e) => setRoleAndPermissions(e.target.value as Role)}
                >
                  {["Administrator", "Manager", "Cashier", "Mechanic", "Storekeeper"].map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </Select>
              </Field>
              <Field label="Account Status">
                <Select
                  value={formStatus}
                  change={(e) => setFormStatus(e.target.value as UserStatus)}
                >
                  <option>Active</option>
                  <option>Inactive</option>
                </Select>
              </Field>
            </div>
          </section>
          {!editing && (
            <section className="form-card">
              <div className="form-card-title">
                <span>
                  <KeyRound size={19} />
                </span>
                <div>
                  <h3>Login Credentials</h3>
                  <p>Create a secure initial password.</p>
                </div>
              </div>
              <div className="form-grid">
                <Field label="Password" required>
                  <input
                    className={passwordError ? "input-error" : ""}
                    required
                    type="password"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      setPasswordError("");
                    }}
                    placeholder="Minimum 8 characters"
                  />
                </Field>
                <Field label="Confirm Password" required>
                  <input
                    className={passwordError ? "input-error" : ""}
                    required
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      setPasswordError("");
                    }}
                    placeholder="Re-enter password"
                  />
                </Field>
              </div>
              {passwordError && (
                <div className="form-error">
                  <X size={13} />
                  {passwordError}
                </div>
              )}
            </section>
          )}
          <section className="form-card">
            <div className="form-card-title">
              <span>
                <ShieldCheck size={19} />
              </span>
              <div>
                <h3>Role Permissions</h3>
                <p>Select the modules this user can access.</p>
              </div>
            </div>
            <div className="permission-grid">
              {permissionNames.map((x) => (
                <label key={x} className={permissions.includes(x) ? "checked" : ""}>
                  <input
                    type="checkbox"
                    checked={permissions.includes(x)}
                    onChange={() =>
                      setPermissions((p) => (p.includes(x) ? p.filter((v) => v !== x) : [...p, x]))
                    }
                  />
                  <span>
                    <Check size={13} />
                  </span>
                  <b>{x}</b>
                  <small>{permissions.includes(x) ? "Access allowed" : "No access"}</small>
                </label>
              ))}
            </div>
          </section>
          {formError && (
            <div className="form-error">
              <X size={13} />
              {formError}
            </div>
          )}
          <div className="form-actions">
            <button
              type="button"
              disabled={saving}
              onClick={() => setMode(editing ? "details" : "list")}
            >
              Cancel
            </button>
            <button className="primary-action" type="submit" disabled={saving}>
              <CheckCircle2 size={15} />
              {saving
                ? editing
                  ? "Saving…"
                  : "Creating…"
                : editing
                  ? "Save Changes"
                  : "Create User"}
            </button>
          </div>
        </form>
      </main>
    );
  if (mode === "details")
    return (
      <main className="dashboard repair-page users-page">
        <div className="repair-subheader detail-header">
          <button className="back-button" onClick={() => setMode("list")}>
            <ArrowLeft size={17} />
          </button>
          <div>
            <span>Users / {selected.userCode ?? selected.id}</span>
            <h2>
              {selected.name} <UserStatus status={selected.status} />
            </h2>
            <p>
              {selected.role} · Joined {selected.joined}
            </p>
          </div>
          <div className="detail-actions">
            <button onClick={() => setDialog("reset")}>
              <KeyRound size={15} /> Reset Password
            </button>
            <button
              onClick={() => setDialog("status")}
              className={selected.status === "Active" ? "danger-action" : ""}
            >
              {selected.status === "Active" ? <UserX size={15} /> : <UserCheck size={15} />}{" "}
              {selected.status === "Active" ? "Deactivate" : "Activate"}
            </button>
            <button className="primary-action" onClick={() => openForm(selected)}>
              <Edit3 size={15} /> Edit User
            </button>
          </div>
        </div>
        <section className="user-profile-hero">
          <span style={{ background: `${selected.color}15`, color: selected.color }}>
            {selected.initials}
          </span>
          <div>
            <small>TEAM MEMBER</small>
            <h3>{selected.name}</h3>
            <p>@{selected.username}</p>
            <div>
              <b>
                <Mail size={13} />
                {selected.email}
              </b>
              <b>
                <Phone size={13} />
                {selected.phone}
              </b>
            </div>
          </div>
          <dl>
            <div>
              <dt>Role</dt>
              <dd>{selected.role}</dd>
            </div>
            <div>
              <dt>Last Login</dt>
              <dd>{selected.lastLogin}</dd>
            </div>
            <div>
              <dt>Account Status</dt>
              <dd>
                <UserStatus status={selected.status} />
              </dd>
            </div>
          </dl>
        </section>
        <div className="user-detail-grid">
          <article className="detail-card">
            <div className="detail-card-title">
              <div>
                <h3>Module Permissions</h3>
                <p>Access inherited from {selected.role} role</p>
              </div>
            </div>
            <div className="profile-permissions">
              {permissionNames.map((x) => {
                const allowed = (
                  userPermissions[selected.id] ?? roleDefaults[selected.role]
                ).includes(x);
                return (
                  <div className={allowed ? "allowed" : "denied"} key={x}>
                    <span>{allowed ? <Check size={13} /> : <X size={13} />}</span>
                    <b>{x}</b>
                    <small>{allowed ? "Full module access" : "Access restricted"}</small>
                  </div>
                );
              })}
            </div>
          </article>
          <aside>
            <article className="detail-card">
              <div className="detail-card-title">
                <h3>Account Activity</h3>
              </div>
              <div className="user-activity">
                <div>
                  <span>
                    <Activity size={14} />
                  </span>
                  <p>
                    <b>Signed in</b>
                    <small>{selected.lastLogin}</small>
                  </p>
                </div>
                <div>
                  <span>
                    <Eye size={14} />
                  </span>
                  <p>
                    <b>Viewed dashboard</b>
                    <small>Today, 8:14 AM</small>
                  </p>
                </div>
                <div>
                  <span>
                    <Edit3 size={14} />
                  </span>
                  <p>
                    <b>Updated repair job</b>
                    <small>Yesterday, 4:25 PM</small>
                  </p>
                </div>
              </div>
            </article>
            <article className="detail-card account-security">
              <div className="detail-card-title">
                <h3>Security</h3>
              </div>
              <p>
                <LockKeyhole size={14} />
                Password last changed <b>42 days ago</b>
              </p>
              <p>
                <Shield size={14} />
                Two-step verification <b>Not enabled</b>
              </p>
            </article>
          </aside>
        </div>
        {dialog && (
          <UserDialog
            type={dialog}
            user={selected}
            close={() => setDialog(null)}
            statusAction={toggleStatus}
            resetAction={resetPassword}
            notify={notify}
          />
        )}
      </main>
    );
  return (
    <main className="dashboard repair-page users-page">
      <div className="repair-header">
        <div>
          <h2>User Management</h2>
          <p>Manage staff accounts, roles and system access permissions.</p>
        </div>
        <button className="new-job-button" onClick={() => openForm()}>
          <Plus size={16} /> Add User
        </button>
      </div>
      <section className="repair-summary">
        {[
          ["Total Users", users.length, "All staff accounts", Users, "blue"],
          [
            "Active Users",
            users.filter((x) => x.status === "Active").length,
            "Can access the system",
            UserCheck,
            "green",
          ],
          [
            "Inactive Users",
            users.filter((x) => x.status === "Inactive").length,
            "Access disabled",
            UserX,
            "orange",
          ],
          [
            "Roles",
            new Set(users.map((x) => x.role)).size,
            "Permission groups",
            ShieldCheck,
            "violet",
          ],
        ].map(([a, b, c, I, t]) => {
          const Icon = I as typeof Users;
          return (
            <article key={a as string}>
              <span className={t as string}>
                <Icon size={20} />
              </span>
              <div>
                <small>{a as string}</small>
                <strong>{b as number}</strong>
                <p>{c as string}</p>
              </div>
            </article>
          );
        })}
      </section>
      <section className="panel entity-panel">
        {listError && (
          <div className="form-error" style={{ margin: "12px 16px 0" }}>
            <X size={13} />
            {listError}
          </div>
        )}
        <div className="user-filters">
          <label className="job-search">
            <Search size={15} />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, email, phone or username..."
            />
          </label>
          <FilterSelect
            label="Role"
            value={role}
            set={setRole}
            options={[
              "All Roles",
              "Administrator",
              "Manager",
              "Cashier",
              "Mechanic",
              "Storekeeper",
            ]}
          />
          <FilterSelect
            label="Status"
            value={status}
            set={setStatus}
            options={["All Statuses", "Active", "Inactive"]}
          />
          <button
            className="filter-button"
            onClick={() => {
              setSearch("");
              setRole("All Roles");
              setStatus("All Statuses");
            }}
          >
            <Filter size={15} />
          </button>
        </div>
        <div className="repair-table-heading">
          <div>
            <h3>System Users</h3>
            <p>Showing {filtered.length} user accounts</p>
          </div>
        </div>
        <div className="table-scroll">
          <table className="repair-table users-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Phone</th>
                <th>Role</th>
                <th>Status</th>
                <th>Last Login</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr>
                  <td colSpan={7} className="no-jobs">
                    <Users size={24} />
                    <b>Loading users…</b>
                    <span>Fetching accounts from the server.</span>
                  </td>
                </tr>
              )}
              {!loading && filtered.map((u) => (
                <tr key={u.id}>
                  <td>
                    <span className="customer-table-person">
                      <i style={{ background: `${u.color}15`, color: u.color }}>{u.initials}</i>
                      <span>
                        <b>{u.name}</b>
                        <small>@{u.username}</small>
                      </span>
                    </span>
                  </td>
                  <td>{u.email}</td>
                  <td>{u.phone}</td>
                  <td>
                    <span className={`role-badge ${u.role.toLowerCase()}`}>
                      <Shield size={12} />
                      {u.role}
                    </span>
                  </td>
                  <td>
                    <UserStatus status={u.status} />
                  </td>
                  <td>
                    <b>{u.lastLogin}</b>
                  </td>
                  <td className="action-cell">
                    <button
                      className="row-menu"
                      onClick={() => setMenu(menu === u.id ? null : u.id)}
                    >
                      <MoreHorizontal size={17} />
                    </button>
                    {menu === u.id && (
                      <div className="job-actions-menu">
                        <button onClick={() => openDetails(u)}>
                          <Eye size={14} /> View Profile
                        </button>
                        <button onClick={() => openForm(u)}>
                          <Edit3 size={14} /> Edit User
                        </button>
                        <button
                          onClick={() => {
                            setSelectedId(u.id);
                            setDialog("reset");
                          }}
                        >
                          <KeyRound size={14} /> Reset Password
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
              {!loading && !filtered.length && (
                <tr>
                  <td colSpan={7} className="no-jobs">
                    <Users size={24} />
                    <b>No users found</b>
                    <span>Try changing or resetting the filters.</span>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="repair-pagination">
          <span>
            Showing 1–{filtered.length} of {filtered.length} users
          </span>
          <div>
            <button disabled aria-label="Previous page"><ChevronLeft size={14} /></button>
            <button className="active">1</button>
            <button disabled aria-label="Next page"><ChevronRight size={14} /></button>
          </div>
        </div>
      </section>
      {dialog && (
        <UserDialog
          type={dialog}
          user={selected}
          close={() => setDialog(null)}
          statusAction={toggleStatus}
          resetAction={resetPassword}
          notify={notify}
        />
      )}
    </main>
  );
}
function Field({
  label,
  required,
  children,
}: {
  label: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <label className="job-field">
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
  children,
}: {
  value: string;
  change: React.ChangeEventHandler<HTMLSelectElement>;
  children: React.ReactNode;
}) {
  return (
    <span className="job-select-wrap">
      <select value={value} onChange={change}>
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
function UserStatus({ status }: { status: UserStatus }) {
  return (
    <span className={`customer-status ${status.toLowerCase()}`}>
      <i />
      {status}
    </span>
  );
}
function UserDialog({
  type,
  user,
  close,
  statusAction,
  resetAction,
  notify,
}: {
  type: "status" | "reset";
  user: AppUser;
  close: () => void;
  statusAction: () => void | Promise<void>;
  resetAction: (
    newPassword: string,
  ) => Promise<{ success: boolean; message: string }>;
  notify: (m: string) => void;
}) {
  const [temp, setTemp] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const handleReset = async () => {
    setError("");
    if (temp.length < 8) {
      setError("Temporary password must contain at least 8 characters.");
      return;
    }

    setBusy(true);
    try {
      const result = await resetAction(temp);
      if (!result.success) {
        setError(result.message);
        return;
      }
      notify(result.message || `Temporary password created for ${user.name}`);
      close();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="modal-backdrop" onMouseDown={busy ? undefined : close}>
      <div className="modal-card sales-modal" onMouseDown={(e) => e.stopPropagation()}>
        <button className="modal-close" onClick={close} disabled={busy}>
          <X size={18} />
        </button>
        <span
          className={`modal-icon ${type === "status" && user.status === "Active" ? "customer-warning" : ""}`}
        >
          {type === "reset" ? <KeyRound size={22} /> : <UserCog size={22} />}
        </span>
        <h3>
          {type === "reset"
            ? "Reset User Password"
            : `${user.status === "Active" ? "Deactivate" : "Activate"} User?`}
        </h3>
        {type === "reset" ? (
          <>
            <p>
              Create a temporary password for {user.name}. They will be asked to change it at next
              login.
            </p>
            <Field label="Temporary Password" required>
              <input
                type="password"
                minLength={8}
                value={temp}
                disabled={busy}
                onChange={(e) => {
                  setTemp(e.target.value);
                  setError("");
                }}
                placeholder="Minimum 8 characters"
              />
            </Field>
            {error && (
              <div className="form-error">
                <X size={13} />
                {error}
              </div>
            )}
          </>
        ) : (
          <p>
            {user.status === "Active"
              ? "This user will immediately lose access to Chamal Auto Parts."
              : "This user will be able to sign in and access their assigned modules."}
          </p>
        )}
        <div className="modal-actions">
          <button onClick={close} disabled={busy}>
            Cancel
          </button>
          <button
            disabled={busy}
            onClick={() => {
              if (type === "reset") {
                void handleReset();
              } else {
                void statusAction();
              }
            }}
          >
            {busy
              ? "Please wait…"
              : type === "reset"
                ? "Reset Password"
                : user.status === "Active"
                  ? "Deactivate"
                  : "Activate"}
          </button>
        </div>
      </div>
    </div>
  );
}
