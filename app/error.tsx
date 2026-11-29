"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="p-8">
      <h1 className="text-xl font-semibold">
        Could not load your partner store
      </h1>
      <p className="my-3">
        Check your connection and that your account is linked to a store.
      </p>
      <button onClick={reset} className="rounded border px-4 py-2">
        Try again
      </button>
    </main>
  );
}
