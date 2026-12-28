"use client";

import {
  BadgePercent,
  BarChart2,
  ClipboardList,
  Headset,
  LayoutDashboard,
  Package,
  Wallet,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import ShopAvailability from "./ShopAvailability";

type ShopSidebarItem =
  | "overview"
  | "products"
  | "sales"
  | "orders"
  | "earnings"
  | "analytics"
  | "support";

type ShopSidebarProps = {
  activeItem: ShopSidebarItem;
};

const navItems = [
  {
    id: "overview",
    label: "Overview",
    href: "/",
    icon: LayoutDashboard,
  },
  {
    id: "products",
    label: "Product",
    href: "/products",
    icon: Package,
  },
  { id: "sales", label: "Sales", href: "/sales", icon: BadgePercent },
  {
    id: "orders",
    label: "Orders",
    href: "/orders",
    icon: ClipboardList,
  },
  { id: "earnings", label: "Earnings", href: "/earnings", icon: Wallet },
  {
    id: "analytics",
    label: "Analytics",
    href: "/analytics",
    icon: BarChart2,
  },
  {
    id: "support",
    label: "Contact Support",
    href: "/support",
    icon: Headset,
  },
] satisfies {
  id: ShopSidebarItem;
  label: string;
  href: string | null;
  icon: typeof LayoutDashboard;
}[];

export default function ShopSidebar({ activeItem }: ShopSidebarProps) {
  return (
    <aside className="w-16 sm:w-[248px] shrink-0 border-r border-neutral-200/80 bg-[#171717] text-white">
      <div className="sticky top-0 flex h-dvh flex-col overflow-y-auto px-2 sm:px-4 py-5">
        <div className="flex items-center gap-3 rounded-xl bg-white/5 px-1 sm:px-3 py-3 ring-1 ring-white/10">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-white">
            <Image
              src="/logo.png"
              alt="Snazzl Logo"
              width={28}
              height={28}
              className="rounded"
            />
          </div>
          <div className="hidden sm:block">
            <span className="block text-sm font-semibold leading-4">
              Snazzl
            </span>
            <span className="text-xs text-neutral-400">Shop workspace</span>
          </div>
        </div>

        {activeItem !== "support" && <ShopAvailability />}

        <nav className="mt-5 mb-5 space-y-1.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeItem === item.id;
            const className = `flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${
              isActive
                ? "bg-white text-[#171717] shadow-lg shadow-black/10"
                : "text-neutral-400 hover:bg-white/10 hover:text-white"
            }`;

            return (
              <Link
                key={item.id}
                href={item.href}
                aria-label={item.label}
                aria-current={isActive ? "page" : undefined}
                className={className}
              >
                <Icon size={18} />
                <span className="hidden sm:inline">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="mt-auto hidden sm:block rounded-xl bg-white/5 p-3 ring-1 ring-white/10">
          <div className="text-xs font-medium text-neutral-400">Today</div>
          <div className="mt-1 text-lg font-semibold">Live operations</div>
          <p className="mt-1 text-xs leading-5 text-neutral-400">
            Track orders, stock and delivered sales.
          </p>
        </div>
      </div>
    </aside>
  );
}
