import { redirect } from "next/navigation";
import { Bot, CalendarCheck2, LockKeyhole, Network } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { isDemoMode, isMicrosoftOAuthConfigured } from "@/lib/env";
import { SignInButtons } from "@/components/sign-in-buttons";

const agentPreviewRows = [
  {
    title: "Requester agent",
    body: "Checks Hunter availability privately",
    icon: CalendarCheck2,
  },
  {
    title: "Alice agent",
    body: "Returns free/busy slots only",
    icon: Network,
  },
  {
    title: "Ben agent",
    body: "Returns free/busy slots only",
    icon: Network,
  },
];

export default async function Home() {
  const user = await getCurrentUser();
  if (user) redirect("/dashboard");

  return (
    <main className="min-h-screen px-5 py-5 sm:px-8 lg:px-10">
      <section className="mx-auto flex min-h-[calc(100vh-40px)] max-w-6xl flex-col rounded-[28px] border border-stone-200 bg-white shadow-sm">
        <header className="flex items-center justify-between gap-4 border-b border-stone-100 px-5 py-4 sm:px-8">
          <div className="flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-xl bg-lime-300 text-stone-950">
              <Bot size={21} aria-hidden />
            </div>
            <span className="text-base font-semibold tracking-tight">AgentMeet</span>
          </div>
          <SignInButtons
            microsoftConfigured={isMicrosoftOAuthConfigured()}
            demoMode={isDemoMode()}
            compact
          />
        </header>

        <div className="grid flex-1 gap-8 px-5 py-10 sm:px-8 lg:grid-cols-[0.95fr_1.05fr] lg:px-12 lg:py-14">
          <div className="flex max-w-xl flex-col justify-center">
            <h1 className="text-4xl font-semibold tracking-tight text-stone-950 sm:text-6xl">
              AgentMeet
            </h1>
            <p className="mt-5 max-w-lg text-xl leading-8 text-stone-700">
              Personal agents that schedule meetings with each other.
            </p>
            <p className="mt-4 max-w-xl text-base leading-7 text-stone-600">
              Connect Outlook Calendar, create your scheduling agent, and ask it to find
              time with other in-platform users without exposing calendar details.
            </p>
            <div className="mt-8">
              <SignInButtons
                microsoftConfigured={isMicrosoftOAuthConfigured()}
                demoMode={isDemoMode()}
              />
            </div>
            <div className="mt-8 flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm leading-6 text-emerald-950">
              <LockKeyhole size={18} className="mt-0.5 shrink-0" aria-hidden />
              <span>
                Agents only exchange free/busy availability. Calendar event titles and
                details are never shared.
              </span>
            </div>
          </div>

          <div className="flex items-center">
            <div className="w-full rounded-3xl border border-stone-200 bg-[#fbfbf8] p-4 shadow-sm">
              <div className="rounded-2xl border border-stone-200 bg-white">
                <div className="flex items-center justify-between border-b border-stone-100 px-5 py-4">
                  <div>
                    <p className="text-sm font-medium text-stone-500">Scheduling task</p>
                    <h2 className="mt-1 text-lg font-semibold text-stone-950">VTG proposal</h2>
                  </div>
                  <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-900">
                    waiting approval
                  </span>
                </div>
                <div className="grid gap-3 p-5">
                  {agentPreviewRows.map(({ title, body, icon: Icon }) => (
                    <div
                      key={String(title)}
                      className="flex items-center gap-3 rounded-2xl border border-stone-100 bg-stone-50 px-4 py-3"
                    >
                      <div className="flex size-9 items-center justify-center rounded-lg bg-white text-emerald-700">
                        <Icon size={18} aria-hidden />
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-stone-950">{title}</p>
                        <p className="text-sm text-stone-600">{body}</p>
                      </div>
                    </div>
                  ))}
                  <div className="rounded-2xl bg-stone-950 px-4 py-4 text-white">
                    <p className="text-xs font-medium uppercase tracking-[0.18em] text-lime-200">
                      Proposed slot
                    </p>
                    <p className="mt-2 text-2xl font-semibold">Tue 10:15 AM</p>
                    <p className="mt-1 text-sm text-stone-300">
                      45 minutes, Australia/Perth
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
