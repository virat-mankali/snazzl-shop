"use client";

import { useClerk } from "@clerk/nextjs";
import { useShopAuth } from "../hooks/useShopAuth";
import { ReactNode } from "react";
import { makeFunctionReference } from "convex/server";
import { useConvexAuth, useQuery } from "convex/react";
import Toast from "./Toast";

const readyQuery = makeFunctionReference<
  "query",
  Record<string, never>,
  boolean
>("partnerShop:ready");

export default function ShopAuthGuard({ children }: { children: ReactNode }) {
  const { isLoading, isAuthorized, showError, setShowError } = useShopAuth();

  const { signOut } = useClerk();
  const session = useConvexAuth();
  const ready = useQuery(
    readyQuery,
    isAuthorized && session.isAuthenticated ? {} : "skip",
  );
  if (isLoading || (isAuthorized && session.isLoading)) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-neutral-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#171717] mx-auto"></div>
          <p className="mt-4 text-neutral-500">Verifying access...</p>
        </div>
      </div>
    );
  }

  if (!isAuthorized) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-neutral-50">
        {showError && (
          <Toast
            message="You are not eligible to access this interface. Only shop accounts are allowed."
            type="error"
            onClose={() => setShowError(false)}
          />
        )}
        <div className="text-center">
          <p className="text-neutral-500">Redirecting...</p>
        </div>
      </div>
    );
  }

  if (!session.isAuthenticated)
    return (
      <main className="p-8">
        Could not connect your shop session.{" "}
        <button
          onClick={() => signOut({ redirectUrl: "/sign-in" })}
          className="underline"
        >
          Sign in again
        </button>
      </main>
    );
  if (!ready)
    return (
      <main className="p-8" role="status">
        {ready === false
          ? "Preparing your store’s order history…"
          : "Loading your store…"}
      </main>
    );
  return <>{children}</>;
}
