"use client";

import { useState } from "react";
import { useMutation } from "convex/react";
import { MAX_SALE_PRODUCTS, saleError, setProductsDiscount } from "@/lib/sales";

/** Actions for the products selected on the Products page. */
export default function BulkDiscountBar({
  productIds,
  onCreateSale,
  onDone,
}: {
  productIds: string[];
  onCreateSale: () => void;
  onDone: (message: string) => void;
}) {
  const apply = useMutation(setProductsDiscount);
  const [value, setValue] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const count = productIds.length;
  const tooMany = count > MAX_SALE_PRODUCTS;
  const disabled = saving || !count || tooMany;

  async function save(discount: number) {
    if (!(discount >= 0 && discount <= 99))
      return setError("Enter a percentage between 1 and 99.");
    setError("");
    setSaving(true);
    try {
      await apply({ productIds, discount });
      onDone(
        `${discount ? "Discount set" : "Discount removed"} for ${count} product${count === 1 ? "" : "s"}.`,
      );
    } catch (e) {
      setError(saleError(e));
    } finally {
      setSaving(false);
    }
  }

  return (
    <section
      aria-label="Selected products"
      className="sticky bottom-4 z-10 mt-6 rounded-xl border border-neutral-200 bg-white p-3 shadow-lg"
    >
      <div className="flex flex-wrap items-center gap-2">
        <span role="status" className="mr-auto px-1 text-sm font-semibold">
          {count} selected
        </span>
        <form
          className="flex items-center gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            void save(Number(value) || NaN);
          }}
        >
          <input
            aria-label="Discount percentage"
            inputMode="decimal"
            placeholder="%"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            className="h-9 w-20 rounded-lg border border-neutral-200 px-3 text-sm outline-none focus:border-[#171717]"
          />
          <button
            type="submit"
            disabled={disabled}
            className="h-9 rounded-lg border px-3 text-sm font-medium hover:bg-neutral-50 disabled:opacity-50"
          >
            Set discount
          </button>
        </form>
        <button
          type="button"
          disabled={disabled}
          onClick={() => void save(0)}
          className="h-9 rounded-lg border px-3 text-sm font-medium hover:bg-neutral-50 disabled:opacity-50"
        >
          Remove discount
        </button>
        <button
          type="button"
          disabled={disabled}
          onClick={onCreateSale}
          className="h-9 rounded-lg bg-[#171717] px-4 text-sm font-medium text-white hover:bg-[#404040] disabled:opacity-50"
        >
          Create sale
        </button>
      </div>
      {(error || tooMany) && (
        <p role="alert" className="mt-2 px-1 text-sm text-red-700">
          {error || `Select up to ${MAX_SALE_PRODUCTS} products at a time.`}
        </p>
      )}
    </section>
  );
}
