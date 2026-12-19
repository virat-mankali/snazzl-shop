import { Clock, Mail, Phone } from "lucide-react";
import ShopSidebar from "@/components/ShopSidebar";
import ShopTopbar from "@/components/ShopTopbar";
import { support } from "@/lib/support";

const cardClass = "rounded-2xl border border-neutral-200 bg-white p-5";
const linkClass =
  "mt-1 inline-block break-all text-lg font-semibold text-[#171717] underline-offset-4 hover:underline";

// No ShopAuthGuard: support must stay reachable when store data fails to load.
// proxy.ts still requires sign-in.
export default function SupportPage() {
  return (
    <div className="flex min-h-screen bg-[#fafafa]">
      <ShopSidebar activeItem="support" />
      <div className="min-w-0 flex-1">
        <ShopTopbar
          title="Contact Support"
          description="Get help with your store, orders or account."
        />
        <main className="mx-auto grid max-w-[1440px] gap-4 px-4 py-6 sm:px-7 lg:grid-cols-3">
          <section className={cardClass}>
            <Phone size={20} aria-hidden="true" />
            <h2 className="mt-4 text-sm text-neutral-500">Call us</h2>
            <a href={`tel:${support.phone}`} className={linkClass}>
              {support.phoneLabel}
            </a>
          </section>
          <section className={cardClass}>
            <Mail size={20} aria-hidden="true" />
            <h2 className="mt-4 text-sm text-neutral-500">Email us</h2>
            <a href={`mailto:${support.email}`} className={linkClass}>
              {support.email}
            </a>
          </section>
          <section className={cardClass}>
            <Clock size={20} aria-hidden="true" />
            <h2 className="mt-4 text-sm text-neutral-500">Support hours</h2>
            <p className="mt-1 text-lg font-semibold text-[#171717]">
              {support.days}
            </p>
            <p className="text-sm text-neutral-600">{support.hours}</p>
          </section>
        </main>
      </div>
    </div>
  );
}
