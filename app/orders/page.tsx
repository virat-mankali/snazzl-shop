"use client";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { usePaginatedQuery, useMutation } from "convex/react";
import { makeFunctionReference } from "convex/server";
import ShopAuthGuard from "@/components/ShopAuthGuard";
import ShopSidebar from "@/components/ShopSidebar";
import ShopTopbar from "@/components/ShopTopbar";
import PidgeDelivery from "@/components/PidgeDelivery";
import OTPVerificationModal from "@/components/OTPVerificationModal";
import { ordersQuery, changeStatus, type PartnerOrder } from "@/lib/partner";
import { dateLabel, money } from "@/lib/earnings";
import { flushSync } from "react-dom";

const verify = makeFunctionReference<
  "mutation",
  { orderId: string; otp: string },
  { success: boolean; message: string }
>("orders:verifyShopOTP");
const tabs = [
  ["", "All orders"],
  ["new", "New"],
  ["processing", "Processing"],
  ["transit", "In transit"],
  ["delivered", "Delivered"],
  ["closed", "Closed"],
];

function OrderItems({ order }: { order: PartnerOrder }) {
  return (
    <ul className="divide-y">
      {order.items.map((item, i) => (
        <li className="flex justify-between gap-3 py-2" key={i}>
          {item.productImage && (
            <img
              src={item.productImage}
              alt=""
              width={44}
              height={44}
              className="h-11 w-11 rounded object-cover print:hidden"
            />
          )}
          <span className="flex-1">
            {item.productName} · {item.selectedColor} · Size {item.selectedSize}{" "}
            × {item.quantity}
          </span>
          <span>{money(Math.round(item.price * item.quantity * 100))}</span>
        </li>
      ))}
    </ul>
  );
}

function OrderRoute() {
  const params = useSearchParams();
  return (
    <Orders
      key={params.toString()}
      initialGroup={params.get("group") === "new" ? "new" : ""}
      initialSearch={params.get("q") ?? ""}
    />
  );
}
function Orders({
  initialGroup,
  initialSearch,
}: {
  initialGroup: string;
  initialSearch: string;
}) {
  const [group, setGroup] = useState(initialGroup);
  const [search, setSearch] = useState(initialSearch);
  const [otp, setOtp] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [print, setPrint] = useState<{
    order: PartnerOrder;
    title: string;
  } | null>(null);
  const update = useMutation(changeStatus);
  const verifyPickup = useMutation(verify);
  const { results, status, loadMore } = usePaginatedQuery(
    ordersQuery,
    { search, ...(group ? { group } : {}) },
    { initialNumItems: 25 },
  );
  async function decide(orderId: string, status: "accepted" | "rejected") {
    setError("");
    setBusy(true);
    try {
      await update({ orderId, status });
    } catch {
      setError(
        "Could not update the order. Check its current status and try again.",
      );
    } finally {
      setBusy(false);
    }
  }
  function printOrder(order: PartnerOrder, title: string) {
    flushSync(() => setPrint({ order, title }));
    window.print();
  }
  return (
    <>
      <div className="flex min-h-screen bg-neutral-50 text-neutral-900 print:hidden">
        <ShopSidebar activeItem="orders" />
        <div className="min-w-0 flex-1">
          <ShopTopbar title="Orders">
            <input
              aria-label="Search orders"
              placeholder="Order ID, customer or status"
              className="min-w-0 rounded border p-2"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </ShopTopbar>
          <main className="space-y-3 p-4 sm:p-6">
            <div className="flex flex-wrap gap-1">
              {tabs.map(([value, label]) => (
                <button
                  key={value}
                  aria-pressed={group === value}
                  onClick={() => setGroup(value)}
                  className={
                    group === value
                      ? "rounded bg-black px-3 py-2 text-white"
                      : "rounded border bg-white px-3 py-2"
                  }
                >
                  {label}
                </button>
              ))}
            </div>
            {error && <p role="alert">{error}</p>}
            {status === "LoadingFirstPage" && (
              <p role="status">Loading orders…</p>
            )}
            {status === "Exhausted" && !results.length && (
              <p>No matching orders.</p>
            )}
            {results.map((order) => (
              <article
                key={order._id}
                className="space-y-3 rounded-xl border bg-white p-4"
              >
                <header className="flex flex-wrap justify-between gap-2">
                  <div>
                    <strong>{order.customerName}</strong>
                    <p className="text-sm">
                      {order.orderId} · {dateLabel(order.createdAt)}
                    </p>
                  </div>
                  <span>{order.orderStatus.replaceAll("_", " ")}</span>
                </header>
                {!order.singleStore && (
                  <p className="text-sm">
                    Contact operations to update this multi-store order.
                  </p>
                )}
                <OrderItems order={order} />
                <PidgeDelivery order={order} />
                <div className="flex justify-between">
                  <span>
                    {order.paymentMethod === "cod"
                      ? "Cash on delivery"
                      : order.paymentMethod}
                  </span>
                  <strong>{money(Math.round(order.amount * 100))}</strong>
                </div>
                <div className="flex flex-wrap gap-2 text-sm">
                  {order.singleStore && !order.pidgeEligible &&
                    ["new", "pending", "confirmed"].includes(
                      order.orderStatus,
                    ) && (
                      <button
                        disabled={busy}
                        onClick={() => decide(order.orderId, "accepted")}
                      >
                        Accept order
                      </button>
                    )}
                  {order.singleStore && !order.pidge?.cancelAs && !order.pidge?.review &&
                    [
                      "new",
                      "pending",
                      "confirmed",
                      "accepted",
                      "started",
                      "assigned",
                    ].includes(order.orderStatus) && (
                      <button
                        disabled={busy}
                        onClick={() => { if (!order.pidge || window.confirm("Flag this delivery for cancellation? Contact operations to cancel it in Pidge.")) void decide(order.orderId, "rejected"); }}
                      >
                        {order.singleStore &&
                        ["new", "pending", "confirmed"].includes(
                          order.orderStatus,
                        )
                          ? "Reject order"
                          : order.pidge ? "Flag for cancellation" : "Cancel order"}
                      </button>
                    )}
                  {order.singleStore && !order.pidge && order.orderStatus === "started" && (
                    <button onClick={() => setOtp(order.orderId)}>
                      Verify pickup OTP
                    </button>
                  )}
                  <button onClick={() => printOrder(order, "Packing label")}>
                    Print packing label
                  </button>
                  {order.orderStatus === "delivered" && (
                    <button
                      onClick={() => printOrder(order, "Merchandise receipt")}
                    >
                      Print merchandise receipt
                    </button>
                  )}
                </div>
              </article>
            ))}
            {status === "CanLoadMore" && (
              <button onClick={() => loadMore(25)}>Load more orders</button>
            )}
            {status === "LoadingMore" && <p>Loading more orders…</p>}
          </main>
        </div>
        <OTPVerificationModal
          isOpen={!!otp}
          onClose={() => setOtp("")}
          orderId={otp}
          onVerify={(code) => verifyPickup({ orderId: otp, otp: code })}
        />
      </div>
      {print && (
        <section className="hidden p-8 text-black print:block">
          <h1 className="text-2xl font-bold">{print.title}</h1>
          <p>
            {print.order.orderId} ·{" "}
            {new Date(print.order.createdAt).toLocaleDateString("en-IN", {
              timeZone: "Asia/Kolkata",
            })}
          </p>
          <h2 className="mt-4 font-bold">{print.order.customerName}</h2>
          <p>{print.order.deliveryAddress}</p>
          <OrderItems order={print.order} />
          <p>
            Merchandise total · {money(Math.round(print.order.amount * 100))}
          </p>
        </section>
      )}
    </>
  );
}
export default function Page() {
  return (
    <ShopAuthGuard>
      <Suspense fallback={<p>Loading orders…</p>}>
        <OrderRoute />
      </Suspense>
    </ShopAuthGuard>
  );
}
