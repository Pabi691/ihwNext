import { useCallback, useEffect, useMemo, useState } from "react";
import Head from "next/head";
import Link from "next/link";
import { useAdmin } from "@/components/AdminContext";
import { useAuthGuard } from "@/components/useAuthGuard";
import AdminLayout from "@/components/AdminLayout";
import { SECTIONS } from "@/components/permissions";
import {
  FiUserPlus, FiSearch, FiEdit2, FiX, FiCheckCircle, FiAlertCircle, FiEye, FiEyeOff, FiShield, FiActivity,
} from "react-icons/fi";

const AREA_LABELS = Object.fromEntries(SECTIONS.map((s) => [s.area, s.label]));
AREA_LABELS.users = "Users & roles";
AREA_LABELS.queue = "Live queue & appointments";
AREA_LABELS.marketing = "Coupons & sale banner";

const ROLE_TONES = {
  super_admin: "bg-violet-50 text-violet-700 ring-violet-200",
  manager: "bg-sky-50 text-sky-700 ring-sky-200",
  sales: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  seo: "bg-amber-50 text-amber-800 ring-amber-200",
  design: "bg-pink-50 text-pink-700 ring-pink-200",
  finance: "bg-teal-50 text-teal-700 ring-teal-200",
  operations: "bg-orange-50 text-orange-700 ring-orange-200",
  frontdesk: "bg-indigo-50 text-indigo-700 ring-indigo-200",
};

const EMPTY = { name: "", email: "", mobile_no: "", role: "", branch_id: "", password: "", status: 1 };

function timeAgo(value) {
  if (!value) return "Never signed in";
  const then = new Date(String(value).replace(" ", "T") + (/[zZ+]/.test(String(value)) ? "" : "Z"));
  const mins = Math.round((Date.now() - then.getTime()) / 60000);
  if (!Number.isFinite(mins)) return "-";
  if (mins < 2) return "Active now";
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days} day${days === 1 ? "" : "s"} ago`;
  return then.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

function RoleChip({ user, roles }) {
  const key = user.role_key || user.role;
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-semibold ring-1 ${ROLE_TONES[key] || "bg-gray-50 text-gray-600 ring-gray-200"}`}
      title={user.legacy_role ? `Older role "${user.role}". It works as ${user.role_label}.` : roles.find((r) => r.key === key)?.description}>
      {user.role_label}{user.legacy_role ? " *" : ""}
    </span>
  );
}

// Front desk logins show their branch; a missing branch is flagged so it gets fixed.
function BranchNote({ user, roles }) {
  const needs = roles.find((r) => r.key === (user.role_key || user.role))?.needs_branch;
  if (!needs) return null;
  return user.branch_name
    ? <span className="block mt-1 text-xs text-gray-500">{user.branch_name}</span>
    : <span className="block mt-1 text-xs font-semibold text-amber-600">No branch chosen</span>;
}

function UserDialog({ user, roles, branches, me, onClose, onSaved, api }) {
  const isNew = !user;
  const [form, setForm] = useState(() => (isNew ? { ...EMPTY, role: "" } : {
    name: user.name || "", email: user.email || "", mobile_no: user.mobile_no || "",
    role: user.legacy_role ? user.role : user.role_key, branch_id: user.branch_id || "",
    password: "", status: user.active ? 1 : 0,
  }));
  const [showPw, setShowPw] = useState(false);
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const isSelf = !isNew && me?.email && user.email?.toLowerCase() === me.email.toLowerCase();
  // An older role (admin/master/system) isn't in the list; keeping it is fine.
  const roleRequired = isNew || !(user.legacy_role && form.role === user.role);
  // Front desk works at one branch and only sees that branch's queue and appointments.
  const needsBranch = !!roles.find((r) => r.key === form.role)?.needs_branch;
  const set = (k, v) => { setForm((f) => ({ ...f, [k]: v })); setErrors((e) => ({ ...e, [k]: undefined })); };

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true); setMessage(""); setErrors({});
    const body = { name: form.name, email: form.email, mobile_no: form.mobile_no || null };
    if (!isSelf) {
      body.role = form.role;
      body.status = form.status;
      // Only front desk works at one branch; the server clears it for other roles.
      body.branch_id = needsBranch ? form.branch_id || null : null;
    }
    if (isNew || form.password) body.password = form.password;
    try {
      const res = await api("post", isNew ? "/staff_users" : `/staff_users/${user.id}`, body);
      onSaved(res.data?.message || "Saved.");
    } catch (err) {
      const d = err?.response?.data || {};
      const flat = Object.fromEntries(Object.entries(d.errors || {}).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v]));
      setErrors(flat);
      setMessage(d.message || "Couldn't save. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const selected = roles.find((r) => r.key === form.role);
  const L = "block text-xs font-semibold text-gray-600 mb-1";
  const I = (k) => `w-full rounded-xl border px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-[#04A9FF] ${errors[k] ? "border-rose-300 bg-rose-50/40" : "border-gray-200"}`;
  const Err = ({ k }) => (errors[k] ? <p className="text-xs text-rose-600 mt-1">{errors[k]}</p> : null);

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-start sm:items-center justify-center p-3 overflow-y-auto" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <form onSubmit={submit} className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl my-6" role="dialog" aria-modal="true" aria-labelledby="user-dialog-title">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <h2 id="user-dialog-title" className="font-bold text-gray-900">{isNew ? "Add a CRM user" : `Edit ${user.name}`}</h2>
          <button type="button" onClick={onClose} className="text-gray-400 hover:text-gray-700" aria-label="Close"><FiX size={18} /></button>
        </div>

        <div className="p-6 space-y-5">
          {message && (
            <div className="flex items-start gap-2 rounded-xl bg-rose-50 border border-rose-100 text-rose-700 text-sm px-4 py-3">
              <FiAlertCircle className="mt-0.5 flex-shrink-0" size={15} /> {message}
            </div>
          )}

          <div className="grid sm:grid-cols-2 gap-4">
            <label className="block"><span className={L}>Name</span>
              <input value={form.name} onChange={(e) => set("name", e.target.value)} className={I("name")} required autoFocus />
              <Err k="name" />
            </label>
            <label className="block"><span className={L}>Email (used to sign in)</span>
              <input type="email" value={form.email} onChange={(e) => set("email", e.target.value)} className={I("email")} required />
              <Err k="email" />
            </label>
            <label className="block"><span className={L}>Mobile (optional)</span>
              <input inputMode="numeric" value={form.mobile_no} onChange={(e) => set("mobile_no", e.target.value.replace(/\D/g, "").slice(0, 10))}
                placeholder="10-digit number" className={I("mobile_no")} />
              <Err k="mobile_no" />
            </label>
            <label className="block"><span className={L}>{isNew ? "Password" : "New password (leave empty to keep)"}</span>
              <div className="relative">
                <input type={showPw ? "text" : "password"} value={form.password} onChange={(e) => set("password", e.target.value)}
                  className={`${I("password")} pr-10`} required={isNew} minLength={8} autoComplete="new-password" />
                <button type="button" onClick={() => setShowPw((s) => !s)} aria-label={showPw ? "Hide password" : "Show password"}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700">
                  {showPw ? <FiEyeOff size={15} /> : <FiEye size={15} />}
                </button>
              </div>
              <p className="text-xs text-gray-400 mt-1">At least 8 characters. Share it with them privately.</p>
              <Err k="password" />
            </label>
          </div>

          <fieldset disabled={isSelf}>
            <legend className={L}>Role {isSelf && <span className="font-normal text-gray-400">(you can&apos;t change your own role)</span>}</legend>
            <div className="grid sm:grid-cols-2 gap-2 mt-1">
              {roles.map((r) => (
                <label key={r.key}
                  className={`flex items-start gap-3 rounded-xl border p-3 cursor-pointer transition-colors ${form.role === r.key ? "border-[#04A9FF] bg-sky-50/60" : "border-gray-200 hover:border-gray-300"} ${isSelf ? "opacity-60 cursor-not-allowed" : ""}`}>
                  <input type="radio" name="role" value={r.key} checked={form.role === r.key} onChange={() => set("role", r.key)} className="mt-1 accent-[#04A9FF]" required={roleRequired} />
                  <span>
                    <span className="block text-sm font-semibold text-gray-800">{r.label}</span>
                    <span className="block text-xs text-gray-500 mt-0.5">{r.description}</span>
                  </span>
                </label>
              ))}
            </div>
            {!isNew && user.legacy_role && form.role === user.role && (
              <p className="text-xs text-gray-500 mt-2">
                Currently the older role &ldquo;{user.role}&rdquo;, which works as Super Admin. Pick a role above to replace it.
              </p>
            )}
            <Err k="role" />
          </fieldset>

          {needsBranch && (
            <label className="block">
              <span className={L}>Branch</span>
              <select value={form.branch_id} onChange={(e) => set("branch_id", e.target.value)} className={`${I("branch_id")} bg-white`}
                required disabled={isSelf}>
                <option value="">Choose the branch they work at…</option>
                {(branches || []).map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
              <p className="text-xs text-gray-400 mt-1">They only see this branch&apos;s live queue and appointments. Changing it takes effect straight away.</p>
              <Err k="branch_id" />
            </label>
          )}

          {selected && (
            <div className="rounded-xl bg-gray-50 px-4 py-3 text-xs text-gray-600">
              <span className="font-semibold text-gray-700">Can open: </span>
              {selected.areas.map((a) => AREA_LABELS[a] || a).join(" · ")}
            </div>
          )}

          {!isNew && !isSelf && (
            <label className="flex items-center justify-between gap-4 rounded-xl border border-gray-200 px-4 py-3 cursor-pointer">
              <span>
                <span className="block text-sm font-semibold text-gray-800">Active</span>
                <span className="block text-xs text-gray-500">Turn off to stop this person signing in. Their history stays.</span>
              </span>
              <button type="button" role="switch" aria-checked={form.status === 1} onClick={() => set("status", form.status === 1 ? 0 : 1)}
                className={`relative w-11 h-6 rounded-full flex-shrink-0 transition-colors ${form.status === 1 ? "bg-[#04A9FF]" : "bg-gray-300"}`}>
                <span className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${form.status === 1 ? "translate-x-5" : ""}`} />
              </button>
            </label>
          )}

          {!isNew && !isSelf && (
            <p className="text-xs text-gray-400">Changing the role or password, or turning the account off, signs this person out straight away.</p>
          )}
        </div>

        <div className="flex justify-end gap-2 px-6 py-4 border-t border-gray-100 bg-gray-50/60 rounded-b-2xl">
          <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl text-sm font-semibold text-gray-600 hover:bg-white">Cancel</button>
          <button type="submit" disabled={saving}
            className="px-5 py-2 rounded-xl text-sm font-semibold bg-[#04A9FF] text-white hover:bg-[#0396e3] disabled:opacity-60">
            {saving ? "Saving…" : isNew ? "Add user" : "Save changes"}
          </button>
        </div>
      </form>
    </div>
  );
}

export default function Users() {
  const { ready } = useAuthGuard();
  const { api, adminUser } = useAdmin();
  const [users, setUsers] = useState(null);
  const [roles, setRoles] = useState([]);
  const [branches, setBranches] = useState([]);
  const [loadError, setLoadError] = useState("");
  const [q, setQ] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [editing, setEditing] = useState(null); // null | "new" | user
  const [toast, setToast] = useState("");

  const load = useCallback(async () => {
    setLoadError("");
    try {
      const res = await api("get", "/staff_users");
      setUsers(res.data.users || []);
      setRoles(res.data.roles || []);
      setBranches(res.data.branches || []);
    } catch (e) {
      setLoadError(e?.response?.status === 403
        ? "Only a Super Admin can manage CRM users."
        : "Couldn't load the users. Check your connection and try again.");
    }
  }, [api]);

  useEffect(() => { if (ready) load(); }, [ready, load]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 4500);
    return () => clearTimeout(t);
  }, [toast]);

  const counts = useMemo(() => {
    const c = {};
    (users || []).forEach((u) => { c[u.role_key] = (c[u.role_key] || 0) + 1; });
    return c;
  }, [users]);

  const shown = useMemo(() => (users || []).filter((u) => {
    if (roleFilter !== "all" && u.role_key !== roleFilter) return false;
    const term = q.trim().toLowerCase();
    return !term || [u.name, u.email, u.mobile_no].some((v) => String(v || "").toLowerCase().includes(term));
  }), [users, q, roleFilter]);

  if (!ready) return null;

  return (
    <AdminLayout title="Users & roles">
      <Head><title>Users & roles — IHW Admin</title></Head>

      <div className="flex flex-wrap items-end justify-between gap-3 mb-5">
        <div>
          <h2 className="text-gray-900 text-lg font-bold">Users & roles</h2>
          <p className="text-gray-500 text-sm">Who can sign in to the CRM, and which parts each person sees.</p>
        </div>
        <button onClick={() => setEditing("new")} disabled={!roles.length}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#04A9FF] hover:bg-[#0396e3] text-white text-sm font-semibold shadow-sm disabled:opacity-50">
          <FiUserPlus size={15} /> Add user
        </button>
      </div>

      {loadError ? (
        <div className="max-w-md mx-auto mt-12 text-center">
          <FiAlertCircle className="mx-auto text-rose-400" size={28} />
          <p className="text-gray-700 font-semibold mt-3">{loadError}</p>
          <button onClick={load} className="mt-4 px-4 py-2 rounded-xl bg-[#04A9FF] text-white text-sm font-semibold">Try again</button>
        </div>
      ) : (
        <>
          {/* Roles overview */}
          <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-7 gap-2 mb-5">
            {roles.map((r) => (
              <button key={r.key} onClick={() => setRoleFilter(roleFilter === r.key ? "all" : r.key)} title={r.description}
                className={`text-left rounded-xl border px-3 py-2.5 transition-colors ${roleFilter === r.key ? "border-[#04A9FF] bg-sky-50" : "border-gray-100 bg-white hover:border-gray-200"}`}>
                <p className="text-[11px] font-semibold text-gray-500 truncate">{r.label}</p>
                <p className="text-lg font-bold text-gray-900">{counts[r.key] || 0}</p>
              </button>
            ))}
          </div>

          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
            <div className="flex flex-wrap items-center gap-3 px-4 py-3 border-b border-gray-100">
              <div className="relative flex-1 min-w-[200px]">
                <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={14} />
                <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, email or mobile"
                  className="w-full rounded-xl border border-gray-200 pl-9 pr-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#04A9FF]" />
              </div>
              {roleFilter !== "all" && (
                <button onClick={() => setRoleFilter("all")} className="inline-flex items-center gap-1 text-xs font-semibold text-gray-500 hover:text-gray-800">
                  <FiX size={12} /> Show all roles
                </button>
              )}
            </div>

            {!users ? (
              <div className="p-4 space-y-2">{[...Array(4)].map((_, i) => <div key={i} className="h-12 bg-gray-50 rounded-xl animate-pulse" />)}</div>
            ) : shown.length === 0 ? (
              <p className="px-6 py-10 text-center text-sm text-gray-400">No users match.</p>
            ) : (
              <table className="w-full text-sm">
                <thead className="hidden md:table-header-group">
                  <tr className="bg-gray-50 text-gray-500 text-xs uppercase tracking-wide">
                    <th className="px-5 py-2.5 text-left font-semibold">Person</th>
                    <th className="px-5 py-2.5 text-left font-semibold">Role</th>
                    <th className="px-5 py-2.5 text-left font-semibold">Last active</th>
                    <th className="px-5 py-2.5 text-left font-semibold">Status</th>
                    <th className="px-5 py-2.5" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {shown.map((u) => {
                    const isMe = adminUser?.email && u.email?.toLowerCase() === adminUser.email.toLowerCase();
                    return (
                      <tr key={u.id} className={`flex flex-wrap md:table-row items-center gap-x-3 px-4 py-3 md:p-0 ${u.active ? "" : "bg-gray-50/70"}`}>
                        <td className="md:px-5 md:py-3 w-full md:w-auto">
                          <div className="flex items-center gap-3">
                            <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0 ${u.active ? "bg-sky-100 text-sky-700" : "bg-gray-200 text-gray-500"}`}>
                              {(u.name || "?")[0].toUpperCase()}
                            </div>
                            <div className="min-w-0">
                              <p className="font-semibold text-gray-800 truncate">{u.name}{isMe && <span className="ml-1.5 text-xs font-medium text-gray-400">(you)</span>}</p>
                              <p className="text-xs text-gray-500 truncate">{u.email}{u.mobile_no ? ` · ${u.mobile_no}` : ""}</p>
                            </div>
                          </div>
                        </td>
                        <td className="md:px-5 md:py-3"><RoleChip user={u} roles={roles} /><BranchNote user={u} roles={roles} /></td>
                        <td className="md:px-5 md:py-3 text-xs text-gray-500">{timeAgo(u.last_active)}</td>
                        <td className="md:px-5 md:py-3">
                          {u.active
                            ? <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700"><span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />Active</span>
                            : <span className="inline-flex items-center gap-1 text-xs font-semibold text-gray-500"><span className="w-1.5 h-1.5 rounded-full bg-gray-400" />Off</span>}
                        </td>
                        <td className="md:px-5 md:py-3 ml-auto md:text-right whitespace-nowrap">
                          <Link href={`/activity?user=${u.id}`} title={`Everything ${u.name} changed in the CRM`}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 mr-1.5 rounded-lg border border-gray-200 text-xs font-semibold text-gray-600 hover:border-[#04A9FF] hover:text-[#04A9FF]">
                            <FiActivity size={12} /> Activity
                          </Link>
                          <button onClick={() => setEditing(u)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-200 text-xs font-semibold text-gray-600 hover:border-[#04A9FF] hover:text-[#04A9FF]">
                            <FiEdit2 size={12} /> Edit
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>

          {users?.some((u) => u.legacy_role) && (
            <p className="text-xs text-gray-400 mt-3 flex items-start gap-1.5">
              <FiShield size={12} className="mt-0.5 flex-shrink-0" />
              * Older role (admin, master or system). It keeps full access until you pick one of the roles above.
            </p>
          )}
        </>
      )}

      {editing && (
        <UserDialog user={editing === "new" ? null : editing} roles={roles} branches={branches} me={adminUser} api={api}
          onClose={() => setEditing(null)}
          onSaved={(msg) => { setEditing(null); setToast(msg); load(); }} />
      )}

      {toast && (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2 px-4 py-3 rounded-xl shadow-lg text-sm font-semibold max-w-sm bg-slate-900 text-white">
          <FiCheckCircle size={16} className="text-emerald-400 flex-shrink-0" /> {toast}
        </div>
      )}
    </AdminLayout>
  );
}
