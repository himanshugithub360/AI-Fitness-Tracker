import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { CoachChat, type ChatMessage, type Memory } from "@/components/coach/coach-chat";
import { requireUser } from "@/lib/auth/session";
import { HISTORY_ON_PAGE, MAX_MEMORIES } from "@/lib/coach/coach";
import { safeTimezone, todayIn } from "@/lib/dates/tz";
import { isMissingTable } from "@/lib/metrics/metrics";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Coach | APEX" };

export default function CoachPage() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-5 py-8 sm:px-8 sm:py-12">
      <Suspense fallback={<CoachSkeleton />}>
        <CoachContent />
      </Suspense>
    </main>
  );
}

async function CoachContent() {
  // Each person's chat is different, so skip prerendering.
  await connection();
  const user = await requireUser();
  const supabase = await createClient();

  const { data: profile } = await supabase
    .from("profiles")
    .select("timezone, onboarded, display_name")
    .eq("id", user.id)
    .maybeSingle();
  if (profile && !profile.onboarded) redirect("/onboarding");

  const [messages, memories] = await Promise.all([
    supabase
      .from("coach_messages")
      .select("id, role, content")
      .order("created_at", { ascending: false })
      .limit(HISTORY_ON_PAGE),
    supabase.from("coach_memories").select("id, fact").order("created_at").limit(MAX_MEMORIES),
  ]);

  const ready = !isMissingTable(messages.error) && !isMissingTable(memories.error);
  const history: ChatMessage[] = (messages.data ?? []).reverse().map((row) => ({
    id: String(row.id),
    role: row.role === "assistant" ? "assistant" : "user",
    text: String(row.content),
    proposals: [],
  }));
  const remembered: Memory[] = (memories.data ?? []).map((row) => ({
    id: String(row.id),
    fact: String(row.fact),
  }));

  return (
    <CoachChat
      initialMessages={history}
      initialMemories={remembered}
      today={todayIn(safeTimezone(profile?.timezone))}
      name={profile?.display_name ?? user.email?.split("@")[0] ?? "there"}
      ready={ready}
    />
  );
}

function CoachSkeleton() {
  return (
    <div className="flex flex-col gap-6" aria-busy="true" aria-label="Loading the coach">
      <div className="h-12 w-48 animate-pulse rounded-xl bg-white/10" />
      <div className="h-96 w-full animate-pulse rounded-3xl bg-white/5" />
    </div>
  );
}
