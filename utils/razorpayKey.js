import { fetchPublicSettings } from "@/utils/publicSettings";

// The Razorpay Key Id the website opens Checkout with. It is set in the CRM
// (Administration → Payment keys) and comes with the public settings; a key
// id is public by design, the secret never leaves the server.
//
// The key the website used before it came from the CRM. Used whenever the
// setting can't be read (not saved yet, old backend, slow network) so
// checkout keeps working.
export const BUILT_IN_RAZORPAY_KEY_ID = "rzp_live_KeivW5UKhTBEPL";

const KEY_ID = /^rzp_(live|test)_[A-Za-z0-9]{8,40}$/;
const WAIT_MS = 4000;

export async function razorpayKeyId() {
  try {
    const settings = await Promise.race([
      fetchPublicSettings(),
      new Promise((resolve) => setTimeout(() => resolve(null), WAIT_MS)),
    ]);
    const id = typeof settings?.razorpay_key_id === "string" ? settings.razorpay_key_id.trim() : "";
    if (KEY_ID.test(id)) return id;
  } catch {
    /* fall back below */
  }
  return BUILT_IN_RAZORPAY_KEY_ID;
}
