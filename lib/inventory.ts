import {
  makeFunctionReference,
  type PaginationOptions,
  type PaginationResult,
} from "convex/server";
import type { ProductRecord } from "@/components/ProductDetailsModal";

export const inventory = makeFunctionReference<
  "query",
  {
    paginationOpts: PaginationOptions;
    search: string;
    category?: string;
    since: number;
    outOfStock: boolean;
  },
  PaginationResult<ProductRecord>
>("products:partnerInventory");

export function getSalePrice({ base_price, discount }: ProductRecord["price"]) {
  return discount > 0 ? Math.round(base_price * (1 - discount / 100)) : null;
}
