"use client";

import { useState, type FormEvent } from "react";
import Image from "next/image";
import { useAction, useMutation } from "convex/react";
import { ConvexError } from "convex/values";
import { ArrowLeft, CheckCircle2, Plus, Store } from "lucide-react";
import { branchRequest, createBranch, deactivateBranch, type BranchDetails, type OwnerWorkspace } from "@/lib/branches";
import ProfileButton from "./ProfileButton";

const primary = "inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg bg-neutral-900 px-4 text-sm font-medium text-white hover:bg-neutral-700 disabled:cursor-not-allowed disabled:opacity-50";
const secondary = "inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg border border-neutral-300 bg-white px-4 text-sm font-medium hover:bg-neutral-100 disabled:opacity-50";
const input = "mt-1.5 block w-full rounded-lg border border-neutral-300 bg-white px-3 py-2.5 text-base text-neutral-900 outline-offset-2 focus:outline-neutral-900 read-only:bg-neutral-50 sm:text-sm";

export default function ManageStores({ workspace }: { workspace: OwnerWorkspace }) {
  const { brandName, stores, pending, limit } = workspace;
  const [form, setForm] = useState<"new" | BranchDetails | null>(null);
  const [success, setSuccess] = useState("");
  const used = stores.length + pending.length;

  function open(value: "new" | BranchDetails) {
    setSuccess("");
    setForm(value);
  }

  return (
    <div className="min-h-dvh bg-neutral-50 text-neutral-900">
      <header className="border-b border-neutral-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3 sm:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <Image src="/logo.png" width={36} height={36} alt="Snazzl" />
            <div className="min-w-0">
              <p className="truncate font-semibold">{brandName}</p>
              <p className="text-xs text-neutral-600">Brand owner</p>
            </div>
          </div>
          <ProfileButton />
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-7 sm:px-8 sm:py-10">
        {form ? (
          <BranchForm
            brandName={brandName}
            retry={form === "new" ? undefined : form}
            onClose={() => setForm(null)}
            onSuccess={message => { setForm(null); setSuccess(message); }}
          />
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h1 className="text-2xl font-semibold tracking-tight">Manage stores</h1>
                <p className="mt-1 text-sm text-neutral-600">
                  {stores.length} of {limit} stores linked{pending.length > 0 && ` · ${pending.length} pending`}
                </p>
              </div>
              {used > 0 && used < limit && (
                <button className={primary} onClick={() => open("new")}><Plus size={17} />Create store</button>
              )}
            </div>
            {success && (
              <div role="status" className="mt-5 flex gap-2 rounded-lg bg-emerald-50 p-4 text-sm text-emerald-900">
                <CheckCircle2 size={18} className="shrink-0" /><p className="min-w-0 [overflow-wrap:anywhere]">{success}</p>
              </div>
            )}
            {used === 0 ? (
              <section className="mt-6 rounded-2xl border border-neutral-200 bg-white px-6 py-14 text-center">
                <Store size={32} className="mx-auto mb-4" />
                <h2 className="text-lg font-semibold">Add your first store</h2>
                <p className="mx-auto mb-6 mt-2 max-w-sm text-sm leading-6 text-neutral-600">
                  Create a separate login for each store manager and save the branch’s pickup location.
                </p>
                <button className={primary} onClick={() => open("new")}><Plus size={17} />Create store</button>
              </section>
            ) : (
              <ul className="mt-6 divide-y divide-neutral-200 rounded-2xl border border-neutral-200 bg-white">
                {pending.map(details => (
                  <li key={details.email} className="flex flex-wrap items-center justify-between gap-3 p-5">
                    <div className="min-w-0">
                      <h2 className="break-words font-medium">{details.storeName}</h2>
                      <p className="mt-1 break-all text-sm text-amber-900">Setup pending · {details.email}</p>
                    </div>
                    <button className={secondary} onClick={() => open(details)}>Resume setup</button>
                  </li>
                ))}
                {stores.map(store => (
                  <li key={store.id} className="grid gap-3 p-5 sm:grid-cols-[1fr_1fr_auto] sm:items-center">
                    <div className="min-w-0">
                      <h2 className="break-words font-semibold">{store.storeName}</h2>
                      <p className="mt-1 break-words text-sm text-neutral-600">{store.area}, {store.city}</p>
                    </div>
                    <div className="min-w-0 text-sm">
                      <p className="break-words font-medium">{store.manager}</p>
                      <p className="mt-1 break-all text-neutral-600">{store.email}</p>
                      <p className="text-neutral-600">{store.phoneNumber}</p>
                    </div>
                    <DeactivateBranch store={store} onSuccess={setSuccess} />
                  </li>
                ))}
              </ul>
            )}
            {used >= limit && (
              <p className="mt-4 text-sm text-neutral-600">All {limit} store slots are in use.</p>
            )}
            <p className="mt-4 text-sm text-neutral-600">Stores stay private during setup. Manager dashboard access is coming later.</p>
          </>
        )}
      </main>
    </div>
  );
}

function DeactivateBranch({ store, onSuccess }: {
  store: OwnerWorkspace["stores"][number];
  onSuccess: (message: string) => void;
}) {
  const deactivate = useMutation(deactivateBranch);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function remove() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await deactivate({ storeId: store.id });
      onSuccess(`${store.storeName} was deactivated. You can now add another branch.`);
    } catch (err) {
      setError(err instanceof ConvexError && typeof err.data === "string"
        ? err.data : "Could not confirm deactivation. Check the store list and try again.");
      setBusy(false);
    }
  }

  if (!confirm) return (
    <button className={secondary} aria-label={`Deactivate ${store.storeName}`}
      onClick={() => { setConfirm(true); onSuccess(""); }}>Deactivate</button>
  );
  return (
    <div className="rounded-lg bg-neutral-50 p-4 text-sm sm:col-span-3">
      <p className="font-semibold [overflow-wrap:anywhere]">Deactivate {store.storeName}?</p>
      <p className="mt-1 text-neutral-600">This frees one store slot and keeps the branch history. The manager’s login will remain registered. You can’t undo this here.</p>
      {error && <p role="alert" className="mt-2 text-red-800">{error}</p>}
      <div className="mt-3 flex flex-wrap gap-2">
        <button className={secondary} disabled={busy} onClick={() => { setConfirm(false); setError(""); }}>Cancel</button>
        <button className="min-h-11 cursor-pointer rounded-lg bg-red-700 px-4 font-medium text-white hover:bg-red-800 disabled:opacity-50"
          disabled={busy} onClick={remove}>{busy ? "Deactivating…" : "Deactivate branch"}</button>
      </div>
    </div>
  );
}

function BranchForm({ brandName, retry, onClose, onSuccess }: {
  brandName: string;
  retry?: BranchDetails;
  onClose: () => void;
  onSuccess: (message: string) => void;
}) {
  const create = useAction(createBranch);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const request = branchRequest(new FormData(event.currentTarget));
    if (!request) { setError("Passwords do not match."); return; }
    setBusy(true);
    setError("");
    try {
      const result = await create(request);
      onSuccess(`${request.details.storeName} is linked to ${brandName}. ${result.recovered
        ? "The original password was kept."
        : "Keep the initial password safe for the manager."}`);
    } catch (err) {
      setError(err instanceof ConvexError && typeof err.data === "string"
        ? err.data
        : "Could not confirm setup. Check your store list and retry with the same details and original password.");
    } finally {
      setBusy(false);
    }
  }

  const defaults: Record<string, string | undefined> = { ...retry?.address, firstName: retry?.firstName,
    lastName: retry?.lastName, email: retry?.email, phoneNumber: retry?.phoneNumber, storeName: retry?.storeName };
  function field(name: string, label: string, type = "text", maxLength = 120) {
    const password = type === "password";
    return (
      <label className="min-w-0 text-sm font-medium text-neutral-700">{label}
        <input className={input} name={name} type={type} required defaultValue={defaults[name]}
          readOnly={Boolean(retry) && !password} autoComplete={password ? "new-password" : "off"}
          minLength={password ? 8 : undefined} maxLength={maxLength}
          inputMode={name === "pincode" ? "numeric" : undefined}
          pattern={name === "pincode" ? "[1-9][0-9]{5}" : undefined} />
      </label>
    );
  }

  return (
    <form onSubmit={submit} className="mx-auto max-w-3xl">
      <button type="button" className="mb-4 flex cursor-pointer items-center gap-2 text-sm text-neutral-600 hover:text-black" disabled={busy} onClick={onClose}>
        <ArrowLeft size={16} /> Manage stores
      </button>
      <h1 className="text-2xl font-semibold tracking-tight">{retry ? "Resume setup" : "Create store"}</h1>
      <p className="mt-1 break-words text-sm text-neutral-600">
        {retry ? "Enter the original password to finish linking this store." : `This branch will be linked to ${brandName}.`}
      </p>
      <fieldset disabled={busy} className="mt-6 min-w-0 divide-y divide-neutral-200 rounded-2xl border border-neutral-200 bg-white">
        <section className="p-5 sm:p-6">
          <h2 className="mb-4 font-semibold">Manager login</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {field("firstName", "First name", "text", 80)}
            {field("lastName", "Last name", "text", 80)}
            {field("email", "Login email", "email", 254)}
            {field("phoneNumber", "Phone number", "tel", 24)}
            {field("password", "Initial password", "password", 128)}
            {field("confirmPassword", "Confirm password", "password", 128)}
          </div>
          <p className="mt-3 text-xs text-neutral-600">Use at least 8 characters. You won’t be able to view this password later.</p>
        </section>
        <section className="p-5 sm:p-6">
          <h2 className="mb-4 font-semibold">Store and pickup location</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {field("storeName", "Store name")}
            {field("area", "Area")}
            {field("city", "City")}
            {field("state", "State")}
            {field("pincode", "PIN code", "text", 6)}
            {field("plusCode", "Full Plus Code", "text", 16)}
            <p className="text-xs leading-5 text-neutral-600 sm:col-span-2">
              Copy the full pickup code from the <a className="underline" href="https://plus.codes/map" target="_blank" rel="noreferrer">Plus Codes map</a>. Use 8 characters before + and at least 2 after it.
            </p>
            <label className="text-sm font-medium text-neutral-700 sm:col-span-2">Full address
              <textarea className={input} name="street" defaultValue={defaults.street} readOnly={Boolean(retry)}
                autoComplete="off" rows={2} maxLength={250} required />
            </label>
          </div>
        </section>
      </fieldset>
      {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 p-4 text-sm text-red-800">{error}</p>}
      <div className="mt-5 flex justify-end gap-3">
        <button type="button" className={secondary} onClick={onClose} disabled={busy}>Cancel</button>
        <button type="submit" className={primary} disabled={busy}>{busy ? "Linking store…" : retry ? "Finish setup" : "Create store"}</button>
      </div>
    </form>
  );
}
