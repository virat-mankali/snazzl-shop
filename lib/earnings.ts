export type EarningsOrder = {
  id: string;
  createdAt: number;
  status: string;
  paymentMethod: string;
  salesPaise: number;
  units: number;
};
export type EarningsPeriod = "month" | "lastMonth" | "90days";
const day = 86400000;
const ist = 330 * 60000;
export const dateLabel = (timestamp: number) =>
  new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    timeZone: "Asia/Kolkata",
  }).format(timestamp);
export const money = (paise: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(paise / 100);
export function periodRange(period: EarningsPeriod, now: number) {
  const local = new Date(now + ist);
  const year = local.getUTCFullYear(),
    month = local.getUTCMonth();
  const today = Date.UTC(year, month, local.getUTCDate()) - ist;
  if (period === "lastMonth")
    return {
      start: Date.UTC(year, month - 1, 1) - ist,
      end: Date.UTC(year, month, 1) - ist,
    };
  return {
    start:
      period === "month" ? Date.UTC(year, month, 1) - ist : today - 89 * day,
    end: today + day,
  };
}
const activeStatuses = new Set([
  "new",
  "pending",
  "placed",
  "confirmed",
  "started",
  "accepted",
  "assigned",
  "preparing",
  "ready_for_pickup",
  "shipped",
  "picked",
  "picked_up",
  "delivering",
  "out_for_delivery",
]);
export function orderGroup(status: string) {
  if (status === "delivered") return "delivered";
  return activeStatuses.has(status) ? "progress" : "excluded";
}
export function summarizeDays(
  rows: import("./partner").Day[],
  start: number,
  end: number,
) {
  const byDay = new Map(rows.map((row) => [row.day, row]));
  const daily = Array.from(
    { length: Math.ceil((end - start) / day) },
    (_, i) => {
      const timestamp = start + i * day;
      return {
        timestamp,
        label: dateLabel(timestamp),
        sales: byDay.get(timestamp)?.salesPaise ?? 0,
      };
    },
  );
  const totals = {
    earned: 0,
    pending: 0,
    delivered: 0,
    progress: 0,
    units: 0,
    total: 0,
    newCustomers: 0,
  };
  for (const row of rows) {
    if (row.day < start || row.day >= end) continue;
    totals.earned += row.salesPaise;
    totals.pending += row.pendingPaise;
    totals.delivered += row.delivered;
    totals.progress += row.active;
    totals.units += row.units;
    totals.total += row.orders;
    totals.newCustomers += row.newCustomers;
  }
  return {
    ...totals,
    daily,
    average: totals.delivered
      ? Math.round(totals.earned / totals.delivered)
      : 0,
  };
}
