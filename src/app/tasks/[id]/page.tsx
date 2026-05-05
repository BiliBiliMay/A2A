import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, CalendarCheck, Clock, MessageSquareText, Users } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { deserializeSlots, getTaskForUser } from "@/lib/tasks";
import { StatusPill } from "@/components/status-pill";
import { TaskActions } from "@/components/task-actions";

export default async function TaskDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/");

  const { id } = await params;
  const task = await getTaskForUser(user.id, id);
  if (!task) notFound();

  const proposedSlots = deserializeSlots(task.proposedSlotsJson);

  return (
    <main className="min-h-screen px-4 py-5 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-5xl">
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-2 text-sm font-medium text-stone-600 hover:text-stone-950"
        >
          <ArrowLeft size={16} aria-hidden />
          Dashboard
        </Link>

        <section className="mt-5 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <div className="flex items-center gap-2">
                <MessageSquareText size={20} className="text-emerald-700" aria-hidden />
                <p className="text-sm font-medium text-stone-500">Scheduling task</p>
              </div>
              <h1 className="mt-2 text-3xl font-semibold tracking-tight">{task.title}</h1>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-stone-600">{task.rawPrompt}</p>
            </div>
            <StatusPill status={task.status} />
          </div>

          {task.errorMessage ? (
            <div className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm leading-6 text-red-900">
              {task.errorMessage}
            </div>
          ) : null}

          <div className="mt-6 grid gap-4 sm:grid-cols-3">
            <InfoTile icon={Clock} label="Duration" value={`${task.durationMinutes ?? 0} minutes`} />
            <InfoTile icon={CalendarCheck} label="Timezone" value={task.timezone} />
            <InfoTile icon={Users} label="Participants" value={`${task.participants.length}`} />
          </div>
        </section>

        <section className="mt-5 grid gap-5 lg:grid-cols-[0.9fr_1.1fr]">
          <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
            <h2 className="text-lg font-semibold tracking-tight">Progress</h2>
            <div className="mt-4 grid gap-2">
              {[
                "parsing",
                "contacting_agents",
                "checking_calendars",
                "ranking_slots",
                "waiting_approval",
                "confirmed",
              ].map((status) => (
                <div
                  key={status}
                  className={`flex items-center justify-between rounded-xl px-3 py-2 text-sm ${
                    task.status === status
                      ? "bg-lime-100 text-stone-950"
                      : statusReached(task.status, status)
                        ? "bg-stone-100 text-stone-700"
                        : "bg-stone-50 text-stone-400"
                  }`}
                >
                  <span>{humanize(status)}</span>
                  {task.status === status ? <span className="font-medium">current</span> : null}
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
            <h2 className="text-lg font-semibold tracking-tight">Participant responses</h2>
            <div className="mt-4 grid gap-3">
              {task.participants.map((participant) => {
                const slots = availabilityCount(participant.availabilityJson);
                return (
                  <div
                    key={participant.id}
                    className="rounded-xl border border-stone-100 bg-stone-50 p-4"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="font-medium text-stone-950">{participant.email}</p>
                        <p className="mt-1 text-sm text-stone-500">
                          {slots > 0
                            ? `${slots} privacy-safe availability windows returned`
                            : "No availability artifact yet"}
                        </p>
                      </div>
                      <StatusPill status={participant.status} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        <section className="mt-5 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-lg font-semibold tracking-tight">Proposed slots</h2>
              <p className="mt-1 text-sm text-stone-600">
                Ranked by overlap, working hours, lunch avoidance, and earlier dates.
              </p>
            </div>
            <TaskActions taskId={task.id} status={task.status} />
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {proposedSlots.length === 0 ? (
              <p className="rounded-xl bg-stone-50 p-4 text-sm text-stone-600">
                No proposed slots yet.
              </p>
            ) : (
              proposedSlots.map((slot, index) => (
                <div
                  key={`${slot.start.toISOString()}-${slot.end.toISOString()}`}
                  className={`rounded-xl border p-4 ${
                    index === 0
                      ? "border-lime-300 bg-lime-50"
                      : "border-stone-100 bg-stone-50"
                  }`}
                >
                  <p className="text-sm font-medium text-stone-500">
                    {index === 0 ? "Best option" : `Option ${index + 1}`}
                  </p>
                  <p className="mt-2 text-lg font-semibold">{formatSlot(slot.start, slot.end)}</p>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </main>
  );
}

function InfoTile({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Clock;
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-xl bg-stone-50 p-4">
      <Icon size={18} className="text-emerald-700" aria-hidden />
      <p className="mt-3 text-sm text-stone-500">{label}</p>
      <p className="mt-1 font-semibold">{value}</p>
    </div>
  );
}

function statusReached(current: string, candidate: string) {
  const order = [
    "parsing",
    "contacting_agents",
    "checking_calendars",
    "ranking_slots",
    "waiting_approval",
    "confirmed",
  ];
  return order.indexOf(candidate) < order.indexOf(current);
}

function availabilityCount(value: unknown): number {
  if (!value || typeof value !== "object" || !("available_slots" in value)) return 0;
  const slots = (value as { available_slots?: unknown }).available_slots;
  return Array.isArray(slots) ? slots.length : 0;
}

function humanize(status: string) {
  return status.replaceAll("_", " ");
}

function formatSlot(start: Date, end: Date) {
  const formatter = new Intl.DateTimeFormat("en-AU", {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
  const timeFormatter = new Intl.DateTimeFormat("en-AU", {
    hour: "numeric",
    minute: "2-digit",
  });
  return `${formatter.format(start)} - ${timeFormatter.format(end)}`;
}
