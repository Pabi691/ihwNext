// Server-side only: lets a CRM API route (pages/api/*) run only for a signed-in
// staff member whose role covers `area`.
//
//   const staff = await requireStaff(req, res, "sales");
//   if (!staff) return; // the 401/403 has already been sent
//
// The token is the one the CRM keeps in localStorage. It is checked against
// Laravel's /validate_token on every call, so a deactivated user or a changed
// role is refused straight away. Area names are the ones in
// components/permissions.js (and backend StaffRoles.php).
import { callBackend } from "./backend";
import { isStaff, areasOf, roleLabel } from "../components/permissions";

function deny(res, status, message) {
  // `error` for callers that read data.error, `message` for those that read data.message.
  res.status(status).json({ error: message, message });
  return null;
}

export async function requireStaff(req, res, area) {
  const match = /^Bearer\s+(\S+)$/i.exec(req.headers.authorization || "");
  if (!match) return deny(res, 401, "Please sign in to the CRM.");

  let r;
  try {
    r = await callBackend("POST", "/validate_token", { authorization: `Bearer ${match[1]}` });
  } catch (e) {
    console.error("[requireStaff] validate_token failed:", e?.message);
    return deny(res, 502, "Couldn't check your login. Please try again.");
  }
  if (r.status === 401) return deny(res, 401, "Your CRM login has expired. Please sign in again.");
  if (r.status !== 200) {
    console.error(`[requireStaff] validate_token → ${r.status}`);
    return deny(res, 502, "Couldn't check your login. Please try again.");
  }

  let data;
  try { data = JSON.parse(r.body.toString("utf8")); } catch { data = null; }
  const user = data?.status ? data.user : null;
  // status false = the account is deactivated.
  if (!user) return deny(res, 401, "Your CRM login has expired. Please sign in again.");
  if (!isStaff(user.role)) return deny(res, 403, "This needs a staff login.");
  if (area && !areasOf(user.role).includes(area)) {
    return deny(res, 403, `Your role (${roleLabel(user.role)}) can't do this.`);
  }
  return user;
}
