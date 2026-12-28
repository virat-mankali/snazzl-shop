import { makeFunctionReference } from "convex/server";
import { ConvexError } from "convex/values";

export type SaleScope =
  | { kind: "store" }
  | { kind: "category"; main_category: string; sub_category?: string }
  | { kind: "products"; productIds: string[] };
export type SaleDiscount = { kind: "percent" | "fixed"; value: number };
export type Sale = {
  _id: string;
  name: string;
  scope: SaleScope;
  discount: SaleDiscount;
  startsAt: number;
  endsAt?: number;
  enabled: boolean;
};
export type SalePreview = {
  products: number;
  skipped: number;
  capped: boolean;
  lowestPrice: number | null;
};

export const MAX_SALE_PRODUCTS = 500;

export const salesQuery = makeFunctionReference<
  "query",
  Record<string, never>,
  Sale[]
>("sales:list");
export const salePreview = makeFunctionReference<
  "query",
  { scope: SaleScope; discount: SaleDiscount },
  SalePreview
>("sales:preview");
export const saveSale = makeFunctionReference<
  "mutation",
  {
    saleId?: string;
    name: string;
    scope: SaleScope;
    discount: SaleDiscount;
    startsAt?: number;
    endsAt?: number;
  },
  string
>("sales:save");
export const setSaleEnabled = makeFunctionReference<
  "mutation",
  { saleId: string; enabled: boolean },
  null
>("sales:setEnabled");
export const removeSale = makeFunctionReference<
  "mutation",
  { saleId: string },
  null
>("sales:remove");
export const setProductsDiscount = makeFunctionReference<
  "mutation",
  { productIds: string[]; discount: number },
  null
>("sales:setProductsDiscount");

export type SaleStatus = "Live" | "Scheduled" | "Off" | "Ended";
export function saleStatus(
  sale: Pick<Sale, "enabled" | "startsAt" | "endsAt">,
  now: number,
): SaleStatus {
  if (sale.endsAt !== undefined && sale.endsAt <= now) return "Ended";
  if (!sale.enabled) return "Off";
  return sale.startsAt > now ? "Scheduled" : "Live";
}

/** Null when the entered amount cannot be a sale. Mirrors the backend limits. */
export function parseDiscount(
  kind: SaleDiscount["kind"],
  text: string,
): SaleDiscount | null {
  const value = text.trim() ? Number(text) : NaN;
  const valid =
    kind === "percent"
      ? value >= 1 && value <= 99
      : Number.isSafeInteger(value) && value >= 1 && value <= 1000000;
  return valid ? { kind, value } : null;
}

const rupees = (value: number) => `₹${value.toLocaleString("en-IN")}`;
export const discountLabel = ({ kind, value }: SaleDiscount) =>
  `${kind === "percent" ? `${value}%` : rupees(value)} off`;
export function scopeLabel(scope: SaleScope) {
  if (scope.kind === "store") return "Whole store";
  if (scope.kind === "category")
    return [scope.main_category, scope.sub_category].filter(Boolean).join(" / ");
  return `${scope.productIds.length} selected product${scope.productIds.length === 1 ? "" : "s"}`;
}

const dates = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Kolkata",
});
export const saleDates = ({ startsAt, endsAt }: Pick<Sale, "startsAt" | "endsAt">) =>
  `${dates.format(startsAt)} – ${endsAt === undefined ? "until you turn it off" : dates.format(endsAt)}`;

// datetime-local fields hold Indian time, whatever the computer's own time zone is.
const IST = 330 * 60000;
export const toIstInput = (timestamp: number) =>
  new Date(timestamp + IST).toISOString().slice(0, 16);
export const fromIstInput = (value: string) => Date.parse(`${value}:00+05:30`);

export const saleError = (error: unknown) =>
  error instanceof ConvexError && typeof error.data === "string"
    ? error.data
    : "Something went wrong. Please try again.";
