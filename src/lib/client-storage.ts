import type { Order } from "@/lib/types";

export const LAST_ORDER_KEY = "gully-gravity-last-order";

export function writeLastOrder(order: Order): void {
  try {
    window.sessionStorage.setItem(LAST_ORDER_KEY, JSON.stringify(order));
  } catch {
    // The success screen can still load the order from MongoDB.
  }
}

export function readLastOrder(orderId?: string): Order | null {
  try {
    const raw = window.sessionStorage.getItem(LAST_ORDER_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<Order> | null;
    if (!parsed || typeof parsed.orderId !== "string") return null;
    if (orderId && parsed.orderId !== orderId) return null;
    return parsed as Order;
  } catch {
    return null;
  }
}

export function clearLastOrder(): void {
  try {
    window.sessionStorage.removeItem(LAST_ORDER_KEY);
  } catch {
    // Nothing to clear.
  }
}
