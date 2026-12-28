"use client";

import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { BadgePercent, Plus } from "lucide-react";
import SaleForm from "@/components/SaleForm";
import ShopAuthGuard from "@/components/ShopAuthGuard";
import ShopSidebar from "@/components/ShopSidebar";
import ShopTopbar from "@/components/ShopTopbar";
import Toast from "@/components/Toast";
import {
  discountLabel,
  removeSale,
  saleDates,
  saleError,
  salesQuery,
  saleStatus,
  scopeLabel,
  setSaleEnabled,
  type Sale,
} from "@/lib/sales";

const badge = {
  Live: "bg-emerald-100 text-emerald-800",
  Scheduled: "bg-blue-100 text-blue-800",
  Off: "bg-neutral-200 text-neutral-700",
  Ended: "bg-neutral-100 text-neutral-500",
};

function Sales() {
  const sales = useQuery(salesQuery, {});
  const setEnabled = useMutation(setSaleEnabled);
  const remove = useMutation(removeSale);
  const [editing, setEditing] = useState<Sale | "new" | null>(null);
  const [deleting, setDeleting] = useState<Sale | null>(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" } | null>(null);
  // Keeps Scheduled, Live and Ended current while the page stays open.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 15000);
    return () => clearInterval(timer);
  }, []);

  async function run(action: () => Promise<unknown>, message: string) {
    setBusy(true);
    try {
      await action();
      setNow(Date.now());
      setToast({ message, type: "success" });
    } catch (e) {
      setToast({ message: saleError(e), type: "error" });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-screen bg-[#FAFAFA]">
      <ShopSidebar activeItem="sales" />
      <div className="min-w-0 flex-1">
        <ShopTopbar title="Sales" description="Discount your store, a category or selected products.">
          <button
            onClick={() => setEditing("new")}
            className="flex h-9 items-center gap-2 rounded-lg bg-[#171717] px-4 text-sm font-medium text-white shadow-sm shadow-black/10 transition hover:bg-[#404040]"
          >
            <Plus size={16} aria-hidden="true" />
            Create sale
          </button>
        </ShopTopbar>
        <main className="p-6">
          {sales === undefined ? (
            <p role="status">Loading sales…</p>
          ) : sales.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-neutral-300 bg-white py-20 text-center shadow-sm">
              <BadgePercent size={28} className="text-neutral-500" aria-hidden="true" />
              <h2 className="mt-4 text-lg font-semibold text-neutral-800">No sales yet</h2>
              <p className="mt-1 px-4 text-sm text-neutral-500">
                Create one to lower prices now or on dates you choose.
              </p>
            </div>
          ) : (
            <ul className="space-y-3">
              {sales.map((sale) => {
                const status = saleStatus(sale, now);
                return (
                  <li
                    key={sale._id}
                    className="flex flex-wrap items-center gap-4 rounded-xl border border-neutral-200 bg-white p-4 shadow-sm"
                  >
                    <div className="min-w-0 flex-1 basis-64">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="wrap-anywhere font-semibold">{sale.name}</h2>
                        <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${badge[status]}`}>
                          {status}
                        </span>
                      </div>
                      <p className="mt-1 text-sm text-neutral-700">
                        {discountLabel(sale.discount)} · {scopeLabel(sale.scope)}
                      </p>
                      <p className="mt-0.5 text-sm text-neutral-500">{saleDates(sale)}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      {status !== "Ended" && (
                        <button
                          type="button"
                          role="switch"
                          aria-checked={sale.enabled}
                          aria-label={`${sale.name} on`}
                          disabled={busy}
                          onClick={() =>
                            void run(
                              () => setEnabled({ saleId: sale._id, enabled: !sale.enabled }),
                              sale.enabled ? "Sale turned off." : "Sale turned on.",
                            )
                          }
                          className={`flex h-6 w-11 items-center rounded-full p-0.5 transition-colors disabled:opacity-60 ${sale.enabled ? "bg-emerald-500" : "bg-neutral-400"}`}
                        >
                          <span
                            className={`size-5 rounded-full bg-white shadow-sm motion-safe:transition-transform ${sale.enabled ? "translate-x-5" : ""}`}
                          />
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => setEditing(sale)}
                        className="rounded-lg border px-3 py-2 text-sm font-medium hover:bg-neutral-50"
                      >
                        {status === "Ended" ? "Run again" : "Edit"}
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => setDeleting(sale)}
                        className="rounded-lg px-3 py-2 text-sm font-medium text-red-700 hover:bg-red-50"
                      >
                        Delete
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </main>

        {editing && (
          <SaleForm
            sale={editing === "new" ? undefined : editing}
            onClose={() => setEditing(null)}
            onSaved={() => {
              setEditing(null);
              setNow(Date.now());
              setToast({ message: "Sale saved.", type: "success" });
            }}
          />
        )}
        {deleting && (
          <ConfirmDelete
            sale={deleting}
            onClose={() => setDeleting(null)}
            onConfirm={() => {
              const { _id: saleId } = deleting;
              setDeleting(null);
              void run(() => remove({ saleId }), "Sale deleted.");
            }}
          />
        )}
        {toast && <Toast {...toast} onClose={() => setToast(null)} />}
      </div>
    </div>
  );
}

function ConfirmDelete({
  sale,
  onClose,
  onConfirm,
}: {
  sale: Sale;
  onClose: () => void;
  onConfirm: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (ref.current && !ref.current.open) ref.current.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby="delete-sale"
      onClose={onClose}
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-neutral-200 bg-white p-6 text-neutral-900 shadow-xl backdrop:bg-black/50"
    >
      <h2 id="delete-sale" className="wrap-anywhere text-lg font-semibold">
        Delete {sale.name}?
      </h2>
      <p className="mt-2 text-sm text-neutral-600">
        If it’s live, its discount ends now. You can’t undo this.
      </p>
      <div className="mt-5 flex justify-end gap-2">
        <button
          type="button"
          autoFocus
          onClick={() => ref.current?.close()}
          className="rounded-lg px-4 py-2 text-sm font-medium text-neutral-600 hover:bg-neutral-100"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={onConfirm}
          className="rounded-lg border border-red-200 px-4 py-2 text-sm font-medium text-red-700 hover:bg-red-50"
        >
          Delete sale
        </button>
      </div>
    </dialog>
  );
}

export default function SalesPage() {
  return (
    <ShopAuthGuard>
      <Sales />
    </ShopAuthGuard>
  );
}
