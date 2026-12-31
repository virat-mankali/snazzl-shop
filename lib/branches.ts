import { makeFunctionReference } from "convex/server";

export type BranchDetails = {
  role: "shop-store";
  firstName: string;
  lastName: string;
  email: string;
  phoneNumber: string;
  storeName: string;
  address: {
    street: string;
    area: string;
    city: string;
    state: string;
    pincode: string;
    plusCode: string;
    phoneNumber: string;
  };
};

export type OwnerWorkspace = {
  kind: "owner";
  brandName: string;
  limit: number;
  stores: {
    id: string;
    storeName: string;
    area: string;
    city: string;
    manager: string;
    email: string;
    phoneNumber: string;
  }[];
  pending: BranchDetails[];
};

// Both lookups exist on the backend that predates multi-store accounts.
export const currentShop = makeFunctionReference<
  "query", Record<string, never>, { isOnline: boolean; isMultiStore?: boolean } | null
>("brandStores:getCurrentBrandStore");
export const shopReady = makeFunctionReference<
  "query", Record<string, never>, boolean
>("partnerShop:ready");

export const partnerWorkspace = makeFunctionReference<
  "query",
  Record<string, never>,
  OwnerWorkspace | { kind: "shop"; ready: boolean }
>("staffAccounts:partnerWorkspace");

export const deactivateBranch = makeFunctionReference<
  "mutation", { storeId: string }, null
>("staffAccounts:deactivateBranch");

export const createBranch = makeFunctionReference<
  "action",
  { details: BranchDetails; password: string },
  { email: string; role: "shop-store"; recovered: boolean }
>("staffAccounts:create");

export function branchRequest(form: FormData) {
  const field = (key: string) => String(form.get(key) ?? "");
  const password = field("password");
  if (password !== field("confirmPassword")) return null;
  const phoneNumber = field("phoneNumber");
  const details: BranchDetails = {
    role: "shop-store",
    firstName: field("firstName"),
    lastName: field("lastName"),
    email: field("email"),
    phoneNumber,
    storeName: field("storeName"),
    address: {
      street: field("street"),
      area: field("area"),
      city: field("city"),
      state: field("state"),
      pincode: field("pincode"),
      plusCode: field("plusCode"),
      phoneNumber,
    },
  };
  return { details, password };
}
