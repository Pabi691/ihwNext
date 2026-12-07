import { useEffect, useState } from "react";
import { fetchPublicSettings } from "@/utils/publicSettings";

// Same default as the backend (App\Support\ShopRules) for when the CRM has
// never saved a value or the settings can't be read. The backend checks
// again when the order is placed, so this only decides what the cart shows.
export const DEFAULT_MIN_ORDER = 1500;

/**
 * Minimum cart total (₹, before coupons) the website accepts as an order,
 * from CRM → Products → Shop settings. 0 = no minimum.
 */
export function useMinOrder() {
  const [minOrder, setMinOrder] = useState(DEFAULT_MIN_ORDER);
  useEffect(() => {
    let alive = true;
    fetchPublicSettings()
      .then((s) => {
        const raw = s?.min_order_amount;
        const n = Number(raw);
        if (alive && raw !== undefined && raw !== "" && Number.isFinite(n) && n >= 0) setMinOrder(Math.round(n));
      })
      .catch(() => {});
    return () => { alive = false; };
  }, []);
  return minOrder;
}

export const formatRupees = (n) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(Number(n) || 0);
