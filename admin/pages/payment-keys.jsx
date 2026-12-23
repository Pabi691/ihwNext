import { useCallback, useEffect, useState } from "react";
import Head from "next/head";
import { useAdmin } from "@/components/AdminContext";
import { useAuthGuard } from "@/components/useAuthGuard";
import AdminLayout from "@/components/AdminLayout";
import {
  FiKey, FiEye, FiEyeOff, FiCheckCircle, FiAlertTriangle, FiAlertCircle, FiRefreshCw, FiTrash2,
  FiExternalLink, FiLock, FiXCircle, FiServer,
} from "react-icons/fi";

// CRM → Administration → Payment keys (Super Admin). The Razorpay Key Id and
// Key Secret that the website checkout, the mobile app and the server's
// payment checks use (backend App\Support\RazorpayKeys). Keys saved here win
// over the server's .env. The secret is write-only: the server never sends
// it back, only its last 4 characters.

const KEY_ID = /^rzp_(live|test)_[A-Za-z0-9]{8,40}$/;
// Built into the mobile app (and the website's fallback) before the key came from here.
const BUILT_IN_KEY_ID = "rzp_live_KeivW5UKhTBEPL";

const L = "block text-xs font-semibold text-gray-600 mb-1";
const CARD = "bg-white rounded-2xl border border-gray-100 shadow-sm";

function when(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
}

function ModeBadge({ mode }) {
  if (!mode) return null;
  return mode === "live"
    ? <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-100">Live</span>
    : <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200">Test mode</span>;
}

function Row({ label, children }) {
  return (
    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 py-2 border-t border-gray-50 first:border-t-0">
      <dt className="w-24 flex-shrink-0 text-xs font-semibold text-gray-500">{label}</dt>
      <dd className="text-sm text-gray-800 min-w-0 break-all flex items-center gap-2 flex-wrap">{children}</dd>
    </div>
  );
}

function Note({ tone, icon: Icon, children, role }) {
  const tones = {
    green: "bg-emerald-50 border-emerald-100 text-emerald-800",
    amber: "bg-amber-50 border-amber-200 text-amber-800",
    red: "bg-rose-50 border-rose-100 text-rose-700",
    blue: "bg-sky-50 border-sky-100 text-sky-800",
  };
  return (
    <div role={role} className={`flex items-start gap-2 rounded-xl border text-sm px-4 py-3 ${tones[tone]}`}>
      <Icon className="mt-0.5 flex-shrink-0" size={15} /> <div className="min-w-0">{children}</div>
    </div>
  );
}

function InUse({ keys, onCheck, checking, checked }) {
  const { source } = keys;
  return (
    <section className={`${CARD} p-5 sm:p-6`} aria-labelledby="in-use-title">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <h3 id="in-use-title" className="font-semibold text-gray-900">In use now</h3>
          <p className="text-xs text-gray-500 mt-0.5">
            {source === "crm" && "Keys saved here in the CRM."}
            {source === "server" && "Keys from the server's settings file (.env). Save keys below to manage them here instead."}
            {source === "none" && "No Razorpay Key Secret is set anywhere."}
          </p>
        </div>
        {source !== "none" && (
          <button type="button" onClick={onCheck} disabled={checking}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-semibold border border-gray-200 text-gray-700 hover:border-[#04A9FF] hover:text-[#0070CC] disabled:opacity-60">
            <FiRefreshCw size={14} className={checking ? "animate-spin" : ""} /> {checking ? "Checking…" : "Check with Razorpay"}
          </button>
        )}
      </div>

      {source !== "none" ? (
        <dl className="mt-4">
          <Row label="Key Id"><code className="font-mono text-[13px]">{keys.key_id}</code> <ModeBadge mode={keys.mode} /></Row>
          <Row label="Key Secret">
            {source === "crm"
              ? <span className="inline-flex items-center gap-1.5"><FiLock size={13} className="text-gray-400" /> Saved, ends in <code className="font-mono">{keys.secret_hint || "····"}</code></span>
              : <span className="inline-flex items-center gap-1.5"><FiServer size={13} className="text-gray-400" /> Set on the server</span>}
          </Row>
          {source === "crm" && (keys.saved_by || keys.saved_at) && (
            <Row label="Saved">{[keys.saved_by, when(keys.saved_at)].filter(Boolean).join(" · ")}</Row>
          )}
        </dl>
      ) : (
        <div className="mt-4">
          <Note tone="amber" icon={FiAlertTriangle}>
            Online payments are recorded without being checked with Razorpay, and paid app bookings can&apos;t be confirmed
            automatically. Enter the keys below.
          </Note>
        </div>
      )}

      {keys.mode === "test" && (
        <div className="mt-3">
          <Note tone="amber" icon={FiAlertTriangle}>These are test keys. Real customers can&apos;t pay with them, so use the Live keys for the website.</Note>
        </div>
      )}

      {checked && (
        <div className="mt-3" role="status">
          <Note tone={checked.result === "ok" ? "green" : checked.result === "rejected" ? "red" : "amber"}
            icon={checked.result === "ok" ? FiCheckCircle : checked.result === "rejected" ? FiXCircle : FiAlertTriangle}>
            {checked.message}
          </Note>
        </div>
      )}
    </section>
  );
}

function KeyForm({ keys, api, onSaved }) {
  const savedId = keys.crm_key_id || "";
  const [keyId, setKeyId] = useState(savedId || keys.server?.key_id || "");
  const [secret, setSecret] = useState("");
  const [show, setShow] = useState(false);
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState(null);
  const [saving, setSaving] = useState(false);

  const id = keyId.trim();
  const canKeep = keys.source === "crm" && id === savedId;
  const unchanged = canKeep && secret.trim() === "";

  const submit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!KEY_ID.test(id)) errs.key_id = "Enter the Key Id from Razorpay. It starts with rzp_live_ (or rzp_test_ for test mode).";
    if (!secret.trim() && !canKeep) {
      errs.key_secret = keys.source === "crm" ? "A new Key Id needs its own Key Secret. Enter the secret that came with it." : "Enter the Key Secret.";
    }
    setErrors(errs);
    setMessage(null);
    if (Object.keys(errs).length || unchanged) return;

    setSaving(true);
    try {
      const res = await api("post", "/payment_keys", { key_id: id, key_secret: secret.trim() });
      onSaved(res.data?.keys, res.data?.message || "Saved."); // remounts this form, emptying the secret box
    } catch (err) {
      const d = err?.response?.data || {};
      const flat = Object.fromEntries(Object.entries(d.errors || {}).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v]));
      setErrors(flat);
      setMessage(d.message || "Couldn't save. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const I = (k) => `w-full rounded-xl border px-3 py-2.5 text-sm font-mono placeholder:font-sans outline-none focus:ring-2 focus:ring-[#04A9FF] ${errors[k] ? "border-rose-300 bg-rose-50/40" : "border-gray-200"}`;
  const Err = ({ k }) => (errors[k] ? <p id={`${k}-error`} className="text-xs text-rose-600 mt-1">{errors[k]}</p> : null);

  return (
    <form onSubmit={submit} className={`${CARD} p-5 sm:p-6 space-y-4`} aria-labelledby="form-title" noValidate>
      <div>
        <h3 id="form-title" className="font-semibold text-gray-900">{keys.source === "crm" ? "Change the keys" : "Save keys here"}</h3>
        <p className="text-xs text-gray-500 mt-0.5">The server asks Razorpay to check the pair before saving. Nothing is saved if Razorpay doesn&apos;t accept it.</p>
      </div>

      {message && <Note tone="red" icon={FiAlertCircle} role="alert">{message}</Note>}

      <label className="block">
        <span className={L}>Key Id</span>
        <input value={keyId} onChange={(e) => { setKeyId(e.target.value.trim()); setErrors({}); setMessage(null); }}
          placeholder="rzp_live_…" spellCheck={false} autoComplete="off" name="razorpay-key-id"
          aria-invalid={!!errors.key_id} aria-describedby={errors.key_id ? "key_id-error" : undefined} className={I("key_id")} />
        <Err k="key_id" />
      </label>

      <label className="block">
        <span className={L}>Key Secret</span>
        <div className="relative">
          <input type={show ? "text" : "password"} value={secret}
            onChange={(e) => { setSecret(e.target.value); setErrors((x) => ({ ...x, key_secret: undefined })); setMessage(null); }}
            placeholder={canKeep ? `Leave empty to keep ····${keys.secret_hint || ""}` : "Paste the Key Secret"}
            spellCheck={false} autoComplete="new-password" name="razorpay-key-secret"
            aria-invalid={!!errors.key_secret} aria-describedby={errors.key_secret ? "key_secret-error" : undefined}
            className={`${I("key_secret")} pr-10`} />
          <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? "Hide the Key Secret" : "Show the Key Secret"}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700">
            {show ? <FiEyeOff size={15} /> : <FiEye size={15} />}
          </button>
        </div>
        <p className="text-xs text-gray-400 mt-1">Kept encrypted on the server. It is never shown again, not even here.</p>
        <Err k="key_secret" />
      </label>

      {KEY_ID.test(id) && id !== BUILT_IN_KEY_ID && id !== savedId && (
        <Note tone="blue" icon={FiAlertTriangle}>
          The mobile app has the current Key Id (<code className="font-mono">{BUILT_IN_KEY_ID}</code>) built in. App payments keep using it
          until the app is updated to read the key from here, so keep that key active in Razorpay until then.
        </Note>
      )}

      <div className="flex justify-end">
        <button type="submit" disabled={saving || unchanged}
          className="px-5 py-2.5 rounded-xl text-sm font-semibold bg-[#04A9FF] text-white hover:bg-[#0396e3] disabled:opacity-50 disabled:cursor-not-allowed">
          {saving ? "Checking with Razorpay…" : "Check and save"}
        </button>
      </div>
    </form>
  );
}

function RemoveKeys({ keys, api, onSaved }) {
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const serverReady = !!(keys.server?.key_id && keys.server?.has_secret);

  const remove = async () => {
    setBusy(true); setError("");
    try {
      const res = await api("post", "/payment_keys/remove");
      setAsking(false);
      onSaved(res.data?.keys, res.data?.message);
    } catch (err) {
      setError(err?.response?.data?.message || "Couldn't remove the keys. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className={`${CARD} p-5 sm:p-6`} aria-labelledby="remove-title">
      <h3 id="remove-title" className="font-semibold text-gray-900">Remove the keys saved here</h3>
      <p className="text-xs text-gray-500 mt-0.5">
        {serverReady
          ? "The website, the app and the payment checks go back to the keys in the server's settings file."
          : "The server's settings file has no keys, so payments would no longer be checked with Razorpay."}
      </p>
      {error && <div className="mt-3"><Note tone="red" icon={FiAlertCircle} role="alert">{error}</Note></div>}
      {asking ? (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="text-sm text-gray-700 mr-1">Remove them now?</span>
          <button type="button" onClick={remove} disabled={busy}
            className="px-4 py-2 rounded-xl text-sm font-semibold bg-rose-600 text-white hover:bg-rose-700 disabled:opacity-60">
            {busy ? "Removing…" : "Yes, remove"}
          </button>
          <button type="button" onClick={() => setAsking(false)} disabled={busy} className="px-4 py-2 rounded-xl text-sm font-semibold text-gray-600 hover:bg-gray-50">Cancel</button>
        </div>
      ) : (
        <button type="button" onClick={() => setAsking(true)}
          className="mt-3 inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-semibold border border-rose-200 text-rose-600 hover:bg-rose-50">
          <FiTrash2 size={14} /> Remove…
        </button>
      )}
    </section>
  );
}

function WhereToFind() {
  return (
    <section className={`${CARD} p-5 sm:p-6`} aria-labelledby="help-title">
      <h3 id="help-title" className="font-semibold text-gray-900">Where to find the keys</h3>
      <ol className="mt-3 space-y-2 text-sm text-gray-700 list-decimal pl-5">
        <li>
          Sign in to the{" "}
          <a href="https://dashboard.razorpay.com/app/website-app-settings/api-keys" target="_blank" rel="noopener noreferrer"
            className="text-[#0070CC] font-semibold hover:underline inline-flex items-center gap-1">
            Razorpay Dashboard <FiExternalLink size={12} />
          </a>{" "}
          and switch it to <b>Live mode</b>.
        </li>
        <li>Open <b>Account &amp; Settings → API Keys</b>. The Key Id is shown there.</li>
        <li>
          Razorpay shows the <b>Key Secret only once</b>, when a key is generated. If nobody kept it, generate a new key there
          and paste both the new Key Id and the new Key Secret here straight away. A new key replaces the old one.
        </li>
      </ol>
    </section>
  );
}

export default function PaymentKeys() {
  const { ready } = useAuthGuard();
  const { api } = useAdmin();
  const [keys, setKeys] = useState(null);
  const [error, setError] = useState("");
  const [checking, setChecking] = useState(false);
  const [checked, setChecked] = useState(null);
  const [notice, setNotice] = useState("");
  const [formKey, setFormKey] = useState(0);

  const load = useCallback(async () => {
    setError("");
    try {
      const res = await api("get", "/payment_keys");
      setKeys(res.data?.keys || null);
    } catch (err) {
      setError(err?.response?.status === 403
        ? "Only a Super Admin can see the payment keys."
        : err?.response?.data?.message || "Couldn't load the payment keys. Please try again.");
    }
  }, [api]);

  useEffect(() => { if (ready) load(); }, [ready, load]);

  const check = async () => {
    setChecking(true); setChecked(null); setNotice("");
    try {
      const res = await api("get", "/payment_keys/check");
      setChecked({ result: res.data?.result, message: res.data?.message });
      if (res.data?.keys) setKeys(res.data.keys);
    } catch (err) {
      setChecked({ result: "unavailable", message: err?.response?.data?.message || "Couldn't check just now. Please try again." });
    } finally {
      setChecking(false);
    }
  };

  // After a save or remove: the new status, and a fresh form (secret box emptied).
  const saved = (next, message) => {
    if (next) setKeys(next);
    setChecked(null);
    setNotice(message || "");
    setFormKey((k) => k + 1);
  };

  if (!ready) return null;

  return (
    <AdminLayout title="Payment keys">
      <Head><title>Payment keys — IHW Admin</title></Head>
      <div className="max-w-3xl space-y-4">
        <div className="mb-2">
          <h2 className="font-bold text-gray-900 text-xl flex items-center gap-2"><FiKey className="text-[#04A9FF]" /> Razorpay payment keys</h2>
          <p className="text-sm text-gray-500 mt-0.5">
            The website checkout and the mobile app take payments with this Key Id, and the server checks every payment with the
            Key Secret. Only Super Admins can open this page.
          </p>
        </div>

        {error && <Note tone="red" icon={FiAlertCircle} role="alert">{error}</Note>}
        {notice && <Note tone="green" icon={FiCheckCircle} role="status">{notice}</Note>}

        {!keys && !error && (
          <div className="space-y-4" aria-busy="true">
            <div className={`${CARD} h-40 animate-pulse`} />
            <div className={`${CARD} h-64 animate-pulse`} />
          </div>
        )}

        {keys && (
          <>
            {keys.unreadable && (
              <Note tone="red" icon={FiAlertCircle} role="alert">
                A Key Secret was saved here, but the server can no longer read it (the server&apos;s APP_KEY has changed).
                {keys.source === "server" ? " The server's own keys are being used for now." : " No keys are in use."} Enter the Key Id and Key Secret again.
              </Note>
            )}
            <InUse keys={keys} onCheck={check} checking={checking} checked={checked} />
            <KeyForm key={formKey} keys={keys} api={api} onSaved={saved} />
            {keys.source === "crm" && <RemoveKeys keys={keys} api={api} onSaved={saved} />}
            <WhereToFind />
          </>
        )}
      </div>
    </AdminLayout>
  );
}
