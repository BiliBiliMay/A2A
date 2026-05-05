"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { SendHorizonal } from "lucide-react";

const demoPrompt =
  "Schedule a 45 minute meeting with alice@example.com and ben@example.com next week about VTG proposal";

export function SchedulingInput() {
  const router = useRouter();
  const [rawPrompt, setRawPrompt] = useState(demoPrompt);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const response = await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rawPrompt }),
      });
      const payload = await response.json();

      if (!response.ok) {
        throw new Error(payload.error ?? "Task creation failed.");
      }

      router.push(`/tasks/${payload.task.id}`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Task creation failed.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="mt-4">
      <label htmlFor="prompt" className="sr-only">
        What should your agent do?
      </label>
      <textarea
        id="prompt"
        value={rawPrompt}
        onChange={(event) => setRawPrompt(event.target.value)}
        placeholder="Schedule a 45 minute meeting with alice@example.com next week about research planning"
        rows={5}
        className="w-full resize-none rounded-2xl border border-stone-200 bg-stone-50 p-4 text-base leading-7 outline-none transition focus:border-emerald-500 focus:bg-white"
      />
      {error ? (
        <p className="mt-3 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-900">
          {error}
        </p>
      ) : null}
      <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm leading-6 text-stone-500">
          Example: {demoPrompt}
        </p>
        <button
          type="submit"
          disabled={submitting}
          className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-stone-950 px-4 text-sm font-semibold text-white transition hover:bg-stone-800 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <SendHorizonal size={17} aria-hidden />
          {submitting ? "Asking agents..." : "Ask agents for availability"}
        </button>
      </div>
    </form>
  );
}
