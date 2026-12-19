"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import { useConvexAuth, useMutation, useQuery } from "convex/react";
import { makeFunctionReference } from "convex/server";
import Toast from "./Toast";

const currentShop = makeFunctionReference<
  "query",
  Record<string, never>,
  { isOnline: boolean } | null
>("brandStores:getCurrentBrandStore");
const setOnline = makeFunctionReference<
  "mutation",
  { isOnline: boolean },
  boolean
>("brandStores:setOnline");

export default function ShopAvailability() {
  const { isAuthenticated } = useConvexAuth();
  const shop = useQuery(currentShop, isAuthenticated ? {} : "skip");
  const save = useMutation(setOnline);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const online = shop?.isOnline;

  async function toggle() {
    if (saving || online === undefined) return;
    setFailed(false);
    setSaving(true);
    try {
      await save({ isOnline: !online });
    } catch {
      setFailed(true);
    } finally {
      setSaving(false);
    }
  }

  if (online === undefined) {
    return (
      <p
        role="status"
        className="mt-4 px-1 py-3 text-center text-[10px] text-neutral-400 sm:px-3 sm:text-left sm:text-xs"
      >
        {shop === null ? "Shop unavailable" : "Loading…"}
      </p>
    );
  }

  const hint = online
    ? "Go offline to hide your products from customers."
    : "Go online to show your published products to customers.";

  return (
    <div className="mt-4">
      <button
        type="button"
        role="switch"
        aria-checked={online}
        aria-label="Shop online"
        aria-describedby="availability-hint"
        aria-busy={saving}
        title={hint}
        disabled={saving}
        onClick={toggle}
        className="flex min-h-12 w-full cursor-pointer flex-col-reverse items-center justify-between gap-1.5 rounded-lg bg-white/5 py-2.5 hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:cursor-wait disabled:opacity-70 sm:flex-row sm:px-3"
      >
        <span className="text-[10px] font-medium sm:text-sm">
          {saving ? "Saving…" : online ? "Online" : "Offline"}
        </span>
        <span
          aria-hidden="true"
          className={`flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition-colors ${online ? "bg-emerald-500" : "bg-neutral-500"}`}
        >
          <span
            className={`h-4 w-4 rounded-full bg-white shadow-sm motion-safe:transition-transform ${online ? "translate-x-4" : ""}`}
          />
        </span>
      </button>
      <p
        id="availability-hint"
        className="sr-only mt-2 px-3 text-xs leading-4 text-neutral-400 sm:not-sr-only sm:mt-2 sm:px-3"
      >
        {hint}
      </p>
      {failed &&
        createPortal(
          <div role="alert">
            <Toast
              message="Couldn’t update your shop status. Please try again."
              onClose={() => setFailed(false)}
            />
          </div>,
          document.body,
        )}
    </div>
  );
}
