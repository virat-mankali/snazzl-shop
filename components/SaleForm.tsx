"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useMutation, usePaginatedQuery, useQuery } from "convex/react";
import { X } from "lucide-react";
import { getSalePrice, inventory } from "@/lib/inventory";
import { productOptions } from "@/lib/productCategories";
import {
  discountLabel,
  fromIstInput,
  MAX_SALE_PRODUCTS,
  parseDiscount,
  saleError,
  salePreview,
  saveSale,
  toIstInput,
  type Sale,
  type SaleDiscount,
  type SaleScope,
} from "@/lib/sales";

const field =
  "w-full rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm outline-none focus:border-[#171717] focus:ring-3 focus:ring-[#D4D4D4]";
const label = "mb-1.5 block text-sm font-medium";
const option =
  "shrink-0 rounded-lg border border-neutral-200 px-3 py-2 text-sm font-medium hover:bg-neutral-50 aria-pressed:border-[#171717] aria-pressed:bg-[#171717] aria-pressed:text-white";

/** Create a sale, optionally for products already selected, or edit an existing one. */
export default function SaleForm({
  sale,
  productIds = [],
  onClose,
  onSaved,
}: {
  sale?: Sale;
  productIds?: string[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const id = useId();
  const options = useQuery(productOptions, {});
  const save = useMutation(saveSale);
  const [name, setName] = useState(sale?.name ?? "");
  const [scopeKind, setScopeKind] = useState<SaleScope["kind"]>(
    sale?.scope.kind ?? (productIds.length ? "products" : "store"),
  );
  const category = sale?.scope.kind === "category" ? sale.scope : undefined;
  const [main, setMain] = useState(category?.main_category ?? "");
  const [sub, setSub] = useState(category?.sub_category ?? "");
  const [picked, setPicked] = useState(
    sale?.scope.kind === "products" ? sale.scope.productIds : productIds,
  );
  const [kind, setKind] = useState<SaleDiscount["kind"]>(
    sale?.discount.kind ?? "percent",
  );
  const [value, setValue] = useState(sale ? String(sale.discount.value) : "");
  const initialStart = sale ? toIstInput(sale.startsAt) : "";
  const [start, setStart] = useState(initialStart);
  const [end, setEnd] = useState(sale?.endsAt ? toIstInput(sale.endsAt) : "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  const sections =
    options?.categories.find((c) => c.label === main)?.sections ?? [];
  const discount = parseDiscount(kind, value);
  const scope: SaleScope | null =
    scopeKind === "store"
      ? { kind: "store" }
      : scopeKind === "category"
        ? main
          ? { kind: "category", main_category: main, ...(sub && { sub_category: sub }) }
          : null
        : picked.length
          ? { kind: "products", productIds: picked }
          : null;
  const preview = useQuery(
    salePreview,
    scope && discount ? { scope, discount } : "skip",
  );

  async function submit() {
    if (!name.trim()) return setError("Enter a sale name.");
    if (!scope)
      return setError(
        scopeKind === "category" ? "Choose a category." : "Select at least one product.",
      );
    if (!discount)
      return setError(
        kind === "percent"
          ? "Enter a percentage between 1 and 99."
          : "Enter a whole rupee amount of ₹1 or more.",
      );
    // Untouched fields keep the exact saved time, which can include seconds.
    const startsAt = !start
      ? undefined
      : sale && start === initialStart
        ? sale.startsAt
        : fromIstInput(start);
    const endsAt = end ? fromIstInput(end) : undefined;
    if (Number.isNaN(startsAt) || Number.isNaN(endsAt))
      return setError("Enter a valid date and time.");
    setError("");
    setSaving(true);
    try {
      await save({
        ...(sale && { saleId: sale._id }),
        name: name.trim(),
        scope,
        discount,
        ...(startsAt !== undefined && { startsAt }),
        ...(endsAt !== undefined && { endsAt }),
      });
      onSaved();
    } catch (e) {
      setError(saleError(e));
      setSaving(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={`${id}-title`}
      onClose={onClose}
      onCancel={(event) => {
        if (saving) event.preventDefault();
      }}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-xl overscroll-contain rounded-2xl border border-neutral-200 bg-white p-0 text-neutral-900 shadow-xl backdrop:bg-black/50"
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <header className="sticky top-0 z-10 flex items-center justify-between border-b border-neutral-200 bg-white px-5 py-4">
          <h2 id={`${id}-title`} className="text-lg font-semibold">
            {sale ? "Edit sale" : "Create sale"}
          </h2>
          <button
            type="button"
            aria-label="Close"
            disabled={saving}
            onClick={() => dialogRef.current?.close()}
            className="rounded-lg p-2 text-neutral-600 hover:bg-neutral-100"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </header>

        <div className="space-y-5 p-5">
          <div>
            <label htmlFor={`${id}-name`} className={label}>
              Sale name
            </label>
            <input
              id={`${id}-name`}
              value={name}
              maxLength={60}
              onChange={(e) => setName(e.target.value)}
              placeholder="Weekend sale"
              className={field}
            />
            <p className="mt-1 text-xs text-neutral-500">Only you see this name.</p>
          </div>

          <fieldset>
            <legend className={label}>Applies to</legend>
            <div className="flex flex-wrap gap-2">
              {(
                [
                  ["store", "Whole store"],
                  ["category", "Category"],
                  ["products", "Selected products"],
                ] as const
              ).map(([value, text]) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={scopeKind === value}
                  onClick={() => setScopeKind(value)}
                  className={option}
                >
                  {text}
                </button>
              ))}
            </div>
            {scopeKind === "category" && (
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <select
                  aria-label="Category"
                  value={main}
                  onChange={(e) => {
                    setMain(e.target.value);
                    setSub("");
                  }}
                  className={field}
                >
                  <option value="">Choose a category</option>
                  {main && !options?.categories.some((c) => c.label === main) && (
                    <option value={main}>{main}</option>
                  )}
                  {options?.categories.map((c) => (
                    <option key={c.label} value={c.label}>
                      {c.label}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Subcategory"
                  value={sub}
                  disabled={!main}
                  onChange={(e) => setSub(e.target.value)}
                  className={field}
                >
                  <option value="">All subcategories</option>
                  {sub && !sections.some((s) => s.title === sub) && (
                    <option value={sub}>{sub}</option>
                  )}
                  {sections.map((s) => (
                    <option key={s.title} value={s.title}>
                      {s.title}
                    </option>
                  ))}
                </select>
              </div>
            )}
            {scopeKind === "products" && (
              <ProductPicker picked={picked} onChange={setPicked} />
            )}
          </fieldset>

          <fieldset>
            <legend className={label}>Discount</legend>
            <div className="flex gap-2">
              <button
                type="button"
                aria-pressed={kind === "percent"}
                onClick={() => setKind("percent")}
                className={option}
              >
                % off
              </button>
              <button
                type="button"
                aria-pressed={kind === "fixed"}
                onClick={() => setKind("fixed")}
                className={option}
              >
                ₹ off
              </button>
              <input
                aria-label={kind === "percent" ? "Percentage off" : "Rupees off each product"}
                inputMode="decimal"
                value={value}
                onChange={(e) => setValue(e.target.value)}
                placeholder={kind === "percent" ? "20" : "200"}
                className={field}
              />
            </div>
          </fieldset>

          <div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor={`${id}-start`} className={label}>
                  Starts
                </label>
                <input
                  id={`${id}-start`}
                  type="datetime-local"
                  value={start}
                  onChange={(e) => setStart(e.target.value)}
                  className={field}
                />
              </div>
              <div>
                <label htmlFor={`${id}-end`} className={label}>
                  Ends
                </label>
                <input
                  id={`${id}-end`}
                  type="datetime-local"
                  value={end}
                  onChange={(e) => setEnd(e.target.value)}
                  className={field}
                />
              </div>
            </div>
            <p className="mt-1 text-xs text-neutral-500">
              Indian time. Leave Starts empty to begin now, and Ends empty to run
              until you turn it off.
            </p>
          </div>

          {scope && discount && (
            <div role="status" className="rounded-lg bg-neutral-100 p-3 text-sm">
              {preview === undefined ? (
                "Checking products…"
              ) : (
                <>
                  <p className="font-medium">
                    {discountLabel(discount)} on {preview.products}
                    {preview.capped ? "+" : ""} product
                    {preview.products === 1 ? "" : "s"}
                    {preview.lowestPrice !== null &&
                      ` · lowest price ₹${preview.lowestPrice.toLocaleString("en-IN")}`}
                  </p>
                  {preview.skipped > 0 && (
                    <p className="mt-1 text-neutral-600">
                      {preview.skipped} skipped because they cost{" "}
                      ₹{discount.value.toLocaleString("en-IN")} or less.
                    </p>
                  )}
                  <p className="mt-1 text-neutral-600">
                    Products with a bigger discount keep it. Discounts don’t add up.
                  </p>
                </>
              )}
            </div>
          )}
          {error && (
            <p role="alert" className="text-sm text-red-700">
              {error}
            </p>
          )}
        </div>

        <footer className="sticky bottom-0 flex justify-end gap-2 border-t border-neutral-200 bg-white px-5 py-4">
          <button
            type="button"
            disabled={saving}
            onClick={() => dialogRef.current?.close()}
            className="rounded-lg px-4 py-2 text-sm font-medium text-neutral-600 hover:bg-neutral-100"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-[#171717] px-4 py-2 text-sm font-medium text-white hover:bg-[#404040] disabled:opacity-60"
          >
            {saving ? "Saving…" : sale ? "Save changes" : "Create sale"}
          </button>
        </footer>
      </form>
    </dialog>
  );
}

function ProductPicker({
  picked,
  onChange,
}: {
  picked: string[];
  onChange: (ids: string[]) => void;
}) {
  const [search, setSearch] = useState("");
  const { results, status, loadMore } = usePaginatedQuery(
    inventory,
    { search, since: 0, outOfStock: false },
    { initialNumItems: 20 },
  );
  return (
    <div className="mt-3 rounded-lg border border-neutral-200 p-3">
      <div className="flex items-center gap-3">
        <input
          type="search"
          aria-label="Search products to include"
          placeholder="Search products"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.preventDefault();
          }}
          className={field}
        />
        <span className="shrink-0 text-sm font-medium">{picked.length} selected</span>
      </div>
      <ul className="mt-2 max-h-56 overflow-y-auto">
        {results.map((product) => (
          <li key={product._id}>
            <label className="flex cursor-pointer items-center gap-3 rounded-lg px-1 py-2 text-sm hover:bg-neutral-50">
              <input
                type="checkbox"
                checked={picked.includes(product._id)}
                disabled={
                  !picked.includes(product._id) && picked.length >= MAX_SALE_PRODUCTS
                }
                onChange={(e) =>
                  onChange(
                    e.target.checked
                      ? [...picked, product._id]
                      : picked.filter((p) => p !== product._id),
                  )
                }
                className="size-4 accent-[#171717]"
              />
              <span className="min-w-0 flex-1 truncate">{product.product_name}</span>
              <span className="text-neutral-500">
                ₹{getSalePrice(product.price) ?? product.price.base_price}
              </span>
            </label>
          </li>
        ))}
      </ul>
      {status === "LoadingFirstPage" || status === "LoadingMore" ? (
        <p className="py-2 text-sm text-neutral-500">Loading products…</p>
      ) : status === "CanLoadMore" ? (
        <button
          type="button"
          onClick={() => loadMore(20)}
          className="mt-2 text-sm font-medium underline underline-offset-4"
        >
          Load more
        </button>
      ) : results.length === 0 ? (
        <p className="py-2 text-sm text-neutral-500">No matching products.</p>
      ) : null}
    </div>
  );
}
