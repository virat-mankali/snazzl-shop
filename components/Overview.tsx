"use client";
import Link from "next/link";
import { useState, useEffect } from "react";
import { useQuery, useMutation } from "convex/react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  dateLabel,
  money,
  periodRange,
  summarizeDays,
  type EarningsPeriod,
} from "@/lib/earnings";
import {
  activityQuery,
  overview,
  changeStatus,
  type PartnerOrder,
} from "@/lib/partner";
import PidgeDelivery from "./PidgeDelivery";
import ShopSidebar from "./ShopSidebar";
import ShopTopbar from "./ShopTopbar";

function OrderSummary({ order }: { order: PartnerOrder }) {
  const update = useMutation(changeStatus);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function decide(status: "accepted" | "rejected") {
    setBusy(true);
    setError("");
    try {
      await update({ orderId: order.orderId, status });
    } catch {
      setError(
        "Could not update this order. Check its current status and retry.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <article className="space-y-2 border-t border-neutral-200 py-4">
      <div className="flex justify-between gap-2">
        <strong>{order.customerName}</strong>
        <span>{money(Math.round(order.amount * 100))}</span>
      </div>
      <p className="text-xs text-neutral-500">
        {order.orderId} · {dateLabel(order.createdAt)} ·{" "}
        {order.orderStatus.replaceAll("_", " ")}
      </p>
      <p className="text-sm">
        {order.items.map((i) => i.productName + " × " + i.quantity).join(", ")}
      </p>
      <PidgeDelivery order={order} />
      {order.singleStore &&
        ["new", "pending", "confirmed"].includes(order.orderStatus) && (
          <div className="flex gap-2">
            {(["accepted", "rejected"] as const).filter(status => status !== "accepted" || !order.pidgeEligible).map((status) => (
              <button
                className="rounded border px-3 py-1 text-sm disabled:opacity-50"
                disabled={busy}
                key={status}
                onClick={() => decide(status)}
              >
                {status === "accepted" ? "Accept" : "Reject"}
              </button>
            ))}
          </div>
        )}
      {error && <p role="alert">{error}</p>}
    </article>
  );
}

export default function Overview({
  analytics = false,
}: {
  analytics?: boolean;
}) {
  const [period, setPeriod] = useState<EarningsPeriod>("month");
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60000);
    return () => clearInterval(timer);
  }, []);
  const range = periodRange(period, now);
  const data = useQuery(overview, range);
  const activity = useQuery(activityQuery, analytics ? "skip" : {});
  const previousRange = {
    start: range.start - (range.end - range.start),
    end: range.start,
  };
  const previous = useQuery(overview, previousRange);
  const totals = summarizeDays(data?.daily ?? [], range.start, range.end);
  const prior = summarizeDays(
    previous?.daily ?? [],
    previousRange.start,
    previousRange.end,
  );
  const cards = [
    ["Delivered merchandise sales", "earned"],
    ["Orders placed", "total"],
    ["First-time customers", "newCustomers"],
    ["Still in progress", "progress"],
    ["Delivered orders", "delivered"],
    ["Units delivered", "units"],
  ] as const;
  const panel = "rounded-xl border border-neutral-200 bg-white p-5 shadow-sm";
  return (
    <div className="flex min-h-screen bg-neutral-50 text-neutral-900">
      <ShopSidebar activeItem={analytics ? "analytics" : "overview"} />
      <div className="min-w-0 flex-1">
        <ShopTopbar
          title={analytics ? "Analytics" : "Overview"}
          description={data?.storeName}
        >
          <form action="/orders" className="hidden md:block">
            <input
              aria-label="Search orders"
              name="q"
              placeholder="Search orders"
              className="rounded border p-2 text-sm"
            />
          </form>
          <select
            aria-label="Report period"
            className="rounded-lg border bg-white p-2 text-sm"
            value={period}
            onChange={(e) => setPeriod(e.target.value as EarningsPeriod)}
          >
            <option value="month">This month</option>
            <option value="lastMonth">Last month</option>
            <option value="90days">Last 90 days</option>
          </select>
        </ShopTopbar>
        <main className="space-y-6 p-4 sm:p-6">
          {!data || (!analytics && !activity) ? (
            <p role="status">Loading store activity…</p>
          ) : (
            <>
              <p className="text-sm text-neutral-600">
                Orders placed {dateLabel(range.start)} –{" "}
                {dateLabel(range.end - 1)} (IST)
              </p>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {cards.map(([label, key]) => {
                  const delta = totals[key] - prior[key];
                  return (
                    <section key={key} className={panel}>
                      <h2 className="text-sm text-neutral-600">{label}</h2>
                      <p className="mt-2 text-2xl font-semibold">
                        {key === "earned" ? money(totals[key]) : totals[key]}
                      </p>
                      {previous && (
                        <p className="mt-2 text-xs text-neutral-500">
                          {delta > 0 ? "+" : ""}
                          {key === "earned" ? money(delta) : delta} vs previous{" "}
                          {(range.end - range.start) / 86400000} days
                        </p>
                      )}
                    </section>
                  );
                })}
              </div>
              <section className={panel}>
                <h2 className="mb-4 font-semibold">
                  Delivered sales by order date
                </h2>
                {totals.delivered ? (
                  <div className="h-64">
                    <ResponsiveContainer>
                      <AreaChart data={totals.daily}>
                        <CartesianGrid vertical={false} />
                        <XAxis dataKey="label" minTickGap={30} />
                        <YAxis
                          tickFormatter={(paise) =>
                            "₹" + (paise / 100).toLocaleString("en-IN")
                          }
                        />
                        <Tooltip formatter={(v: number) => money(v)} />
                        <Area dataKey="sales" stroke="#365c48" fill="#dce9df" />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <p>No delivered orders in this period.</p>
                )}
              </section>
              {analytics ? (
                <section className={panel}>
                  <h2 className="font-semibold">Order performance</h2>
                  <p className="mt-3">
                    Average delivered order value ·{" "}
                    {totals.delivered
                      ? money(Math.round(totals.earned / totals.delivered))
                      : "—"}
                  </p>
                  <p>
                    Share of placed orders delivered ·{" "}
                    {totals.total
                      ? Math.round((100 * totals.delivered) / totals.total) +
                        "%"
                      : "—"}
                  </p>
                </section>
              ) : (
                <div className="grid gap-4 lg:grid-cols-2">
                  <section className={panel}>
                    <h2 className="font-semibold">Latest order</h2>
                    {activity?.latest ? (
                      <OrderSummary
                        key={activity?.latest._id}
                        order={activity?.latest}
                      />
                    ) : (
                      <p>No orders yet.</p>
                    )}
                  </section>
                  <section className={panel}>
                    <div className="flex justify-between">
                      <h2 className="font-semibold">
                        Newest orders awaiting acceptance
                      </h2>
                      <Link href="/orders" className="text-sm underline">
                        View orders
                      </Link>
                    </div>
                    {activity?.recent.length ? (
                      activity.recent.map((o) => (
                        <OrderSummary key={o._id} order={o} />
                      ))
                    ) : (
                      <p>No orders awaiting acceptance.</p>
                    )}
                  </section>
                </div>
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
