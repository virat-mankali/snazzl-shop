"use client";

import { Bell } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import ProfileButton from "./ProfileButton";

type ShopTopbarProps = {
  title: string;
  description?: string;
  children?: ReactNode;
};

export default function ShopTopbar({
  title,
  description,
  children,
}: ShopTopbarProps) {
  return (
    <header className="sticky top-0 z-20 border-b border-neutral-200/80 bg-white/85 backdrop-blur-xl">
      <div className="flex min-h-16 items-center justify-between gap-4 px-6 py-3">
        <div>
          <h1 className="text-[22px] font-semibold leading-7 text-[#171717]">
            {title}
          </h1>
          {description && (
            <p className="mt-0.5 text-sm text-neutral-500">{description}</p>
          )}
        </div>

        <div className="flex items-center gap-3">
          {children}
          <Link
            href="/orders?group=new"
            title="Orders awaiting acceptance"
            aria-label="Orders awaiting acceptance"
            className="rounded-lg border p-2"
          >
            <Bell size={17} />
          </Link>
          <ProfileButton />
        </div>
      </div>
    </header>
  );
}
