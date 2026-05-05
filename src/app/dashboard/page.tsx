import Link from "next/link";
import { redirect } from "next/navigation";
import { Bot, CalendarDays, ClipboardList, ShieldCheck } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { appBaseUrl, isDemoMode } from "@/lib/env";
import { listTasksForUser } from "@/lib/tasks";
import { SchedulingInput } from "@/components/scheduling-input";
import { SignOutButton } from "@/components/sign-out-button";
import { StatusPill } from "@/components/status-pill";

export default async function DashboardPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/");

  const tasks = await listTasksForUser(user.id);
  const microsoftConnected = user.accounts.some(
    (account) => account.provider === "azure-ad" && Boolean(account.access_token),
  );
  const agentCardUrl = user.agent
    ? `${appBaseUrl()}/api/a2a/agents/${user.agent.id}/card`
    : "Agent will be created on first task";

  return (
    <main className="min-h-screen px-4 py-5 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl">
        <header className="flex flex-col gap-4 border-b border-stone-200 pb-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex size-11 items-center justify-center rounded-xl bg-lime-300">
              <Bot size={22} aria-hidden />
            </div>
            <div>
              <p className="text-sm text-stone-500">AgentMeet</p>
              <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
            </div>
          </div>
          <SignOutButton />
        </header>

        <section className="mt-6 grid gap-4 lg:grid-cols-3">
          <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
            <div className="flex items-center gap-3">
              <CalendarDays className="text-emerald-700" size={20} aria-hidden />
              <h2 className="font-semibold">Signed in</h2>
            </div>
            <p className="mt-3 text-lg font-medium">{user.name ?? user.email}</p>
            <p className="mt-1 text-sm text-stone-500">{user.email}</p>
            <p className="mt-3 text-sm text-stone-600">Timezone: {user.timezone}</p>
          </div>

          <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
            <div className="flex items-center gap-3">
              <ShieldCheck className="text-emerald-700" size={20} aria-hidden />
              <h2 className="font-semibold">Calendar</h2>
            </div>
            <div className="mt-4">
              <StatusPill
                status={microsoftConnected ? "connected" : isDemoMode() ? "demo mode" : "not connected"}
              />
            </div>
            <p className="mt-3 text-sm leading-6 text-stone-600">
              {microsoftConnected
                ? "Outlook Calendar is connected through Microsoft Graph."
                : isDemoMode()
                  ? "Demo calendar data is active. Microsoft credentials are optional locally."
                  : "Microsoft calendar is not connected."}
            </p>
          </div>

          <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
            <div className="flex items-center gap-3">
              <ClipboardList className="text-emerald-700" size={20} aria-hidden />
              <h2 className="font-semibold">Agent card</h2>
            </div>
            <p className="mt-3 break-all rounded-xl bg-stone-50 p-3 text-sm leading-6 text-stone-700">
              {agentCardUrl}
            </p>
          </div>
        </section>

        <section className="mt-5 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm leading-6 text-emerald-950">
          Agents only exchange free/busy availability. Calendar event titles and details
          are never shared.
        </section>

        <section className="mt-6 grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
          <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
            <h2 className="text-lg font-semibold tracking-tight">What should your agent do?</h2>
            <SchedulingInput />
          </div>

          <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg font-semibold tracking-tight">Recent meeting tasks</h2>
              <span className="text-sm text-stone-500">{tasks.length}</span>
            </div>
            <div className="mt-4 grid gap-3">
              {tasks.length === 0 ? (
                <p className="rounded-xl bg-stone-50 p-4 text-sm leading-6 text-stone-600">
                  No tasks yet. Try the demo prompt to see agents negotiate availability.
                </p>
              ) : (
                tasks.map((task) => (
                  <Link
                    key={task.id}
                    href={`/tasks/${task.id}`}
                    className="rounded-xl border border-stone-100 bg-stone-50 p-4 transition hover:border-stone-300 hover:bg-white"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-medium text-stone-950">{task.title}</p>
                        <p className="mt-1 text-sm text-stone-500">
                          {task.participants.map((participant) => participant.email).join(", ")}
                        </p>
                      </div>
                      <StatusPill status={task.status} />
                    </div>
                  </Link>
                ))
              )}
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
