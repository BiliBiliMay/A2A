"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarPlus, XCircle } from "lucide-react";

export function TaskActions({ taskId, status }: { taskId: string; status: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<"approve" | "cancel" | null>(null);
  const canApprove = status === "waiting_approval";
  const canCancel = !["confirmed", "cancelled"].includes(status);

  async function mutate(action: "approve" | "cancel") {
    setError(null);
    setPending(action);

    try {
      const response = await fetch(`/api/tasks/${taskId}/${action}`, {
        method: "POST",
      });
      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload.error ?? `${action} failed.`);
      }
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : `${action} failed.`);
    } finally {
      setPending(null);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() => mutate("approve")}
          disabled={!canApprove || pending !== null}
          className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-stone-950 px-4 text-sm font-semibold text-white transition hover:bg-stone-800 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <CalendarPlus size={16} aria-hidden />
          {pending === "approve" ? "Creating..." : "Approve and create Outlook event"}
        </button>
        <button
          type="button"
          onClick={() => mutate("cancel")}
          disabled={!canCancel || pending !== null}
          className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-stone-300 bg-white px-4 text-sm font-semibold text-stone-950 transition hover:border-stone-500 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <XCircle size={16} aria-hidden />
          {pending === "cancel" ? "Cancelling..." : "Cancel task"}
        </button>
      </div>
      {error ? <p className="text-sm text-red-700">{error}</p> : null}
    </div>
  );
}
