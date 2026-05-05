const styles: Record<string, string> = {
  connected: "bg-emerald-100 text-emerald-900",
  "demo mode": "bg-sky-100 text-sky-900",
  "not connected": "bg-stone-100 text-stone-700",
  parsing: "bg-stone-100 text-stone-700",
  contacting_agents: "bg-sky-100 text-sky-900",
  checking_calendars: "bg-cyan-100 text-cyan-900",
  checking_calendar: "bg-cyan-100 text-cyan-900",
  ranking_slots: "bg-amber-100 text-amber-900",
  waiting_approval: "bg-lime-100 text-lime-950",
  confirmed: "bg-emerald-100 text-emerald-900",
  failed: "bg-red-100 text-red-900",
  cancelled: "bg-stone-200 text-stone-700",
  pending: "bg-stone-100 text-stone-700",
  unsupported: "bg-red-100 text-red-900",
  available: "bg-emerald-100 text-emerald-900",
};

export function StatusPill({ status }: { status: string }) {
  return (
    <span
      className={`inline-flex min-h-7 items-center rounded-full px-3 py-1 text-xs font-semibold ${
        styles[status] ?? "bg-stone-100 text-stone-700"
      }`}
    >
      {status.replaceAll("_", " ")}
    </span>
  );
}
