import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from "react";
import axios from "axios";
import { isStaff, areasOf, roleLabel, effectiveRole } from "./permissions";

const AdminContext = createContext();
export const useAdmin = () => useContext(AdminContext);

// Two ways to reach the Laravel backend:
//  • API_BACKEND_RESOLVE set when the CRM was built (it runs on the same
//    Hostinger server as Laravel): call this app's own /api. The proxy in
//    pages/api/[...path].js connects to Laravel over the loopback, skipping the
//    CDN edge. Same-origin, so no CORS preflight — on some networks the edge
//    answered the preflight without CORS headers and login failed.
//  • otherwise: call Laravel directly from the browser (it allows any origin).
const VIA_PROXY = !!process.env.NEXT_PUBLIC_API_VIA_PROXY;
export const API_BASE = VIA_PROXY ? "/api" : `${process.env.NEXT_PUBLIC_BACKEND_URL}/api`;
// Local dev only: /images goes through that proxy so uploads land on the live CDN.
const IMAGES_BASE = VIA_PROXY || process.env.NEXT_PUBLIC_IMAGES_VIA_PROXY ? "/api" : API_BASE;

const TOKEN_KEY = "ihw_admin_token";
const USER_KEY = "ihw_admin_user";

export const AdminProvider = ({ children }) => {
  const [adminToken, setAdminToken] = useState(null);
  const [adminUser, setAdminUser]   = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [newLeadsCount, setNewLeadsCount] = useState(0);
  const [newAppointmentsCount, setNewAppointmentsCount] = useState(0);
  // Leads who tapped "Call me" in the app and are waiting for a call.
  const [callMeCount, setCallMeCount] = useState(0);
  const [newEnquiriesCount, setNewEnquiriesCount] = useState(0);
  // Front desk works at one branch: { locked, branch: { id, name } | null }
  // from /my_access. Null until it has loaded.
  const [access, setAccess] = useState(null);

  const clearSession = useCallback(() => {
    setAdminToken(null);
    setAdminUser(null);
    setAccess(null);
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  }, []);

  useEffect(() => {
    const token = localStorage.getItem(TOKEN_KEY);
    const user  = localStorage.getItem(USER_KEY);
    if (token && user) {
      setAdminToken(token);
      setAdminUser(JSON.parse(user));
    }
    setAuthLoading(false);
  }, []);

  // Check the saved login with the server once per visit, so a changed role
  // or a deactivated account takes effect without waiting for a sign-out.
  useEffect(() => {
    if (!adminToken) return;
    let alive = true;
    axios.post(`${API_BASE}/validate_token`, {}, {
      headers: { Authorization: `Bearer ${adminToken}`, Accept: "application/json" },
    }).then(({ data }) => {
      if (!alive) return;
      if (data?.status && data.user && isStaff(data.user.role)) {
        setAdminUser(data.user);
        localStorage.setItem(USER_KEY, JSON.stringify(data.user));
      } else {
        clearSession();
      }
    }).catch((e) => {
      // Signed out on the server (token deleted). Network errors keep the session.
      if (alive && e?.response?.status === 401) clearSession();
    });
    return () => { alive = false; };
  }, [adminToken, clearSession]);

  const login = async (email, password) => {
    try {
      const { data } = await axios.post(`${API_BASE}/sign_in`, { email, password });
      if (data.status && data.access_token) {
        if (!isStaff(data.user?.role)) {
          return { success: false, message: "This account can't use the CRM. Ask a Super Admin for a CRM login." };
        }
        setAdminToken(data.access_token);
        setAdminUser(data.user);
        localStorage.setItem(TOKEN_KEY, data.access_token);
        localStorage.setItem(USER_KEY, JSON.stringify(data.user));
        return { success: true };
      }
      return { success: false, message: data.error_message || "Invalid credentials." };
    } catch {
      return { success: false, message: "Cannot connect to server. Is the backend running?" };
    }
  };

  const logout = () => {
    if (adminToken) {
      // Best effort: also end the login on the server.
      axios.post(`${API_BASE}/logout`, {}, { headers: { Authorization: `Bearer ${adminToken}` } }).catch(() => {});
    }
    clearSession();
  };

  const role = adminUser?.role;
  const areas = useMemo(() => areasOf(role), [role]);
  const can = useCallback((area) => areas.includes(area), [areas]);

  // Which branch this login may see. Asked again when the role changes, so a
  // Super Admin moving someone to another branch takes effect on reload.
  useEffect(() => {
    if (!adminToken || !isStaff(role)) return;
    let alive = true;
    axios.get(`${API_BASE}/my_access`, {
      headers: { Authorization: `Bearer ${adminToken}`, Accept: "application/json" },
    }).then(({ data }) => {
      if (alive) setAccess({ locked: !!data?.branch_locked, branch: data?.branch || null });
    }).catch(() => {
      // An older backend without /my_access: every branch, as before. The
      // server still keeps a front desk login to its branch when it can.
      if (alive) setAccess({ locked: false, branch: null });
    });
    return () => { alive = false; };
  }, [adminToken, role]);

  const api = useCallback(async (method, endpoint, body = null) => {
    const isFormData = body instanceof FormData;
    const headers = {
      Authorization: `Bearer ${adminToken}`,
      Accept: "application/json",
      ...(!isFormData && { "Content-Type": "application/json" }),
    };
    const base = /^\/images(\/|\?|$)/.test(endpoint) ? IMAGES_BASE : API_BASE;
    const url = `${base}${endpoint}`;
    if (method === "get")    return axios.get(url, { headers });
    if (method === "delete") return axios.delete(url, { headers });
    return axios[method](url, body, { headers });
  }, [adminToken]);

  const setNewLeadsCountFromCustomers = useCallback((list) => {
    const count = (Array.isArray(list) ? list : []).filter(
      (c) => (!c.lead_status || c.lead_status === "new") && !c.admin_viewed_at
    ).length;
    setNewLeadsCount(count);
  }, []);

  // Sidebar badges (Sales & Leads only). /leads_summary is small enough to ask
  // every minute, so "Call me" shows up while the CRM is open.
  const refreshLeadsSummary = useCallback(async () => {
    try {
      const res = await api("get", "/leads_summary");
      if (typeof res.data?.new_leads !== "number") return false;
      setNewLeadsCount(res.data.new_leads);
      setCallMeCount(Number(res.data.call_me) || 0);
      return true;
    } catch { return false; }
  }, [api]);

  // On an older backend: /crm_dashboard counts, or else the full customer list.
  const refreshNewLeadsCount = useCallback(async () => {
    if (await refreshLeadsSummary()) return;
    try {
      const res = await api("get", "/crm_dashboard");
      const n = res.data?.sales?.new_leads;
      if (typeof n === "number") { setNewLeadsCount(n); return; }
    } catch {}
    try {
      const res = await api("get", "/get_all_customers");
      setNewLeadsCountFromCustomers(Array.isArray(res.data?.customers) ? res.data.customers : []);
    } catch {}
  }, [api, refreshLeadsSummary, setNewLeadsCountFromCustomers]);

  const canSales = can("sales");
  const canQueue = can("queue");

  useEffect(() => {
    if (!adminToken || !canSales) return;
    refreshNewLeadsCount();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [adminToken, canSales]);

  // New appointment requests from the mobile app. Polled so a booking made
  // while the CRM is open shows up within a minute.
  const refreshAppointmentsCount = useCallback(async () => {
    try {
      const res = await api("get", "/appointments_summary");
      setNewAppointmentsCount(Number(res.data?.counts?.new) || 0);
    } catch {}
  }, [api]);

  // New website enquiries (contact form + carts below the minimum order).
  const refreshEnquiriesCount = useCallback(async () => {
    try {
      const res = await api("get", "/enquiries?status=new&per_page=10");
      setNewEnquiriesCount(Number(res.data?.counts?.new) || 0);
    } catch {}
  }, [api]);

  useEffect(() => {
    if (!adminToken || !(canSales || canQueue)) return;
    const refresh = () => {
      if (canQueue) refreshAppointmentsCount();
      if (canSales) { refreshEnquiriesCount(); refreshLeadsSummary(); }
    };
    refresh();
    const timer = setInterval(refresh, 60000);
    return () => clearInterval(timer);
  }, [adminToken, canSales, canQueue, refreshAppointmentsCount, refreshEnquiriesCount, refreshLeadsSummary]);

  return (
    <AdminContext.Provider value={{
      adminToken, adminUser, authLoading, login, logout, api,
      role, roleKey: effectiveRole(role), roleLabel: roleLabel(role), areas, can,
      // Front desk: branchLocked = true and staffBranch = { id, name } (null
      // until a Super Admin picks one). accessReady: /my_access has answered.
      accessReady: access !== null, branchLocked: !!access?.locked, staffBranch: access?.branch || null,
      newLeadsCount, setNewLeadsCount, refreshNewLeadsCount, setNewLeadsCountFromCustomers,
      callMeCount, setCallMeCount,
      newAppointmentsCount, refreshAppointmentsCount,
      newEnquiriesCount, setNewEnquiriesCount, refreshEnquiriesCount,
    }}>
      {children}
    </AdminContext.Provider>
  );
};
