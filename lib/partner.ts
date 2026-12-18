import {
  makeFunctionReference,
  type PaginationOptions,
  type PaginationResult,
} from "convex/server";
export type PartnerOrder = import("@/components/PidgeDelivery").PidgeOrder & {
  _id: string;
  singleStore: boolean;
  orderId: string;
  customerName: string;
  deliveryAddress: string;
  createdAt: number;
  orderStatus: string;
  paymentMethod: string;
  amount: number;
  items: {
    productId: string;
    productName: string;
    productImage?: string | null;
    selectedColor: string;
    selectedSize: import("./sizes").ProductSize;
    price: number;
    quantity: number;
  }[];
};
export type Day = {
  pendingPaise: number;
  newCustomers: number;
  day: number;
  orders: number;
  active: number;
  delivered: number;
  units: number;
  salesPaise: number;
};
export const overview = makeFunctionReference<
  "query",
  { start: number; end: number },
  {
    storeName: string;
    daily: Day[];
  }
>("partnerShop:overview");
export const activityQuery = makeFunctionReference<
  "query",
  Record<string, never>,
  { latest: PartnerOrder | null; recent: PartnerOrder[] }
>("partnerShop:activity");
export const earningsQuery = makeFunctionReference<
  "query",
  {
    start: number;
    end: number;
    search: string;
    group: string;
    paginationOpts: PaginationOptions;
  },
  PaginationResult<import("./earnings").EarningsOrder>
>("partnerShop:earnings");
export const ordersQuery = makeFunctionReference<
  "query",
  { group?: string; search: string; paginationOpts: PaginationOptions },
  PaginationResult<PartnerOrder>
>("partnerShop:orders");
export const changeStatus = makeFunctionReference<
  "mutation",
  { orderId: string; status: "accepted" | "rejected" },
  string
>("orders:updateOrderStatus");
