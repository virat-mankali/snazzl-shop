"use client";

import { useAction, useMutation } from "convex/react";
import { makeFunctionReference } from "convex/server";
import { useState } from "react";

type Estimate = { network: string; price: number; pickupNow: boolean };
type Parcel = { orderId: string; packedWeightGrams: number };
const check = makeFunctionReference<"action", Parcel, Estimate[]>(
  "pidge:quote",
);
const accept = makeFunctionReference<
  "mutation",
  Parcel & { status: "accepted" },
  string
>("orders:updateOrderStatus");

export type PidgeOrder = {
  orderId: string;
  pidgeEligible?: boolean;
  pidge?: {
    state: string;
    weightGrams?: number;
    pickupCode?: string;
    cancelAs?: string;
    review?: boolean;
    rider?: string;
  };
};

export default function PidgeDelivery({ order }: { order: PidgeOrder }) {
  const estimate = useAction(check);
  const dispatch = useMutation(accept);
  const [grams, setGrams] = useState("500");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [confirm, setConfirm] = useState(false);
  const { pidge, orderId } = order;
  const weight = Number(grams);
  const valid = Number.isInteger(weight) && weight >= 500 && weight <= 2000;
  async function submit(book: boolean) {
    if (!valid || busy) return;
    setBusy(true);
    setMessage("");
    try {
      const parcel = { orderId, packedWeightGrams: weight };
      if (book) {
        await dispatch({ ...parcel, status: "accepted" });
      } else {
        const quotes = await estimate(parcel);
        setMessage(
          quotes.length
            ? quotes
                .map(
                  (q) =>
                    q.network +
                    " · ₹" +
                    q.price.toFixed(2) +
                    (q.pickupNow
                      ? " estimated"
                      : " · immediate pickup unavailable"),
                )
                .join(" / ")
            : "No Hyderabad quote available. Check coverage before booking.",
        );
      }
    } catch {
      setMessage(
        book
          ? "Could not confirm booking. Refresh the order and check its status before trying again."
          : "Quote unavailable. Check the pickup and delivery details.",
      );
    } finally {
      setBusy(false);
      setConfirm(false);
    }
  }
  if (!order.pidgeEligible && !pidge) return null;
  return (
    <section className="my-3 space-y-2 rounded-xl border border-neutral-200 bg-neutral-50 p-4 text-sm text-neutral-900 print:hidden">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <strong>Pidge delivery</strong>
        {pidge?.weightGrams && <span>{pidge.weightGrams} g</span>}
      </div>
      {pidge ? (
        <div aria-live="polite" className="space-y-2">
          {pidge.review ? (
            <p role="alert">
              Contact operations before handing over this parcel. Check the
              existing booking in Pidge.
            </p>
          ) : pidge.cancelAs ? (
            <p>Cancellation requested. Keep the parcel until Pidge confirms.</p>
          ) : (
            <>
              <p>
                {pidge.state.replaceAll("_", " ").toLowerCase()}
                {pidge.rider && " · " + pidge.rider}
              </p>
              {pidge.pickupCode && (
                <div className="rounded-lg border bg-white px-3 py-2">
                  <p className="text-xs font-medium uppercase tracking-wide">
                    Pickup OTP
                  </p>
                  <strong className="text-2xl tabular-nums tracking-[0.2em]">
                    {pidge.pickupCode}
                  </strong>
                  <p className="text-xs text-neutral-600">
                    Match the rider and order first. Share this code in person
                    when handing over the sealed parcel.
                  </p>
                </div>
              )}
            </>
          )}
        </div>
      ) : (
        <>
          <label className="flex flex-wrap items-center gap-2">
            Packed weight (g)
            <input
              type="number"
              min="500"
              max="2000"
              step="1"
              value={grams}
              disabled={busy || confirm}
              onChange={(e) => {
                setGrams(e.target.value);
                setMessage("");
              }}
              className="w-24 rounded-md border bg-white px-2 py-1.5 tabular-nums"
            />
          </label>
          {!valid && (
            <p role="alert">Enter 500 to 2,000 grams for one parcel.</p>
          )}
          <p className="text-xs text-neutral-600">
            {confirm
              ? "This requests a real rider for " +
                orderId +
                " and may incur a delivery fee."
              : "Weigh the packed order. Checking the price does not book a rider."}
          </p>
          {message && <p role="status">{message}</p>}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy || !valid}
              className="rounded-lg border bg-white px-3 py-2 disabled:opacity-50"
              onClick={() => (confirm ? setConfirm(false) : void submit(false))}
            >
              {confirm ? "Back" : "Check price"}
            </button>
            <button
              type="button"
              disabled={busy || !valid}
              className="rounded-lg bg-neutral-900 px-3 py-2 text-white disabled:opacity-50"
              onClick={() => (confirm ? void submit(true) : setConfirm(true))}
            >
              {busy
                ? "Please wait…"
                : confirm
                  ? "Confirm paid booking"
                  : "Accept and book Pidge"}
            </button>
          </div>
        </>
      )}
    </section>
  );
}
