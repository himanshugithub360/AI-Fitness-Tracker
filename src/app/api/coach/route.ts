import { tool, type ModelMessage, type ToolSet } from "ai";
import { AiRateLimitError, getGateway } from "@/lib/ai";
import { getCurrentUser } from "@/lib/auth/session";
import {
  coachRequestSchema,
  coachSystemPrompt,
  COACH_TOOL_DESCRIPTIONS,
  coachToolSchemas,
  describeProposal,
  HISTORY_FOR_MODEL,
  MAX_MEMORIES,
  toProposal,
  type CoachEvent,
} from "@/lib/coach/coach";
import { dayRange, safeTimezone, todayIn } from "@/lib/dates/tz";
import { sumActivities, toActivityEntry } from "@/lib/activity/catalog";
import { sumEntries, toFoodEntry } from "@/lib/food/totals";
import { isMissingTable, waterTargetMl } from "@/lib/metrics/metrics";
import { GOAL_LABELS } from "@/lib/nutrition/labels";
import { createClient } from "@/lib/supabase/server";

// Free-tier models can take a while to start; give a slow answer time to finish.
export const maxDuration = 60;

// No `execute`: a call only proposes something, and the person decides.
const tools: ToolSet = {
  log_food: tool({
    description: COACH_TOOL_DESCRIPTIONS.log_food,
    inputSchema: coachToolSchemas.log_food,
  }),
  log_activity: tool({
    description: COACH_TOOL_DESCRIPTIONS.log_activity,
    inputSchema: coachToolSchemas.log_activity,
  }),
  log_water: tool({
    description: COACH_TOOL_DESCRIPTIONS.log_water,
    inputSchema: coachToolSchemas.log_water,
  }),
  remember: tool({
    description: COACH_TOOL_DESCRIPTIONS.remember,
    inputSchema: coachToolSchemas.remember,
  }),
};

type Supabase = Awaited<ReturnType<typeof createClient>>;

/** Everything the coach should know about today, read with the person's own permissions. */
async function loadContext(supabase: Supabase, userId: string, email: string | null) {
  const { data: profile } = await supabase
    .from("profiles")
    .select("display_name, timezone, weight_kg")
    .eq("id", userId)
    .maybeSingle();
  const timezone = safeTimezone(profile?.timezone);
  const today = todayIn(timezone);
  const range = dayRange(today, timezone);

  const [{ data: goal }, { data: foods }, { data: activities }, metrics, memories, history] =
    await Promise.all([
      supabase
        .from("goals")
        .select("goal_type, daily_calories, protein_g, carbs_g, fat_g")
        .eq("is_active", true)
        .maybeSingle(),
      supabase
        .from("food_logs")
        .select("id, name, meal_type, calories, protein_g, carbs_g, fat_g, logged_at")
        .gte("logged_at", range.start.toISOString())
        .lt("logged_at", range.end.toISOString())
        .order("logged_at")
        .limit(60),
      supabase
        .from("activity_logs")
        .select("id, name, duration_min, calories_burned, logged_at")
        .gte("logged_at", range.start.toISOString())
        .lt("logged_at", range.end.toISOString())
        .limit(60),
      supabase.from("daily_metrics").select("water_ml").eq("day", today).maybeSingle(),
      supabase.from("coach_memories").select("fact").order("created_at").limit(MAX_MEMORIES),
      supabase
        .from("coach_messages")
        .select("role, content")
        .order("created_at", { ascending: false })
        .limit(HISTORY_FOR_MODEL),
    ]);

  const foodEntries = (foods ?? []).map(toFoodEntry);
  const activity = sumActivities((activities ?? []).map(toActivityEntry));
  const weightKg = Number(profile?.weight_kg) || null;
  const goalType = goal?.goal_type as keyof typeof GOAL_LABELS | undefined;

  return {
    weightKg,
    // Without the coach tables the chat still works; it just forgets.
    storage: !isMissingTable(history.error) && !history.error,
    history: (history.data ?? []).reverse().map((row): ModelMessage => ({
      role: row.role === "assistant" ? "assistant" : "user",
      content: String(row.content).slice(0, 2000),
    })),
    memoryCount: memories.data?.length ?? 0,
    system: coachSystemPrompt({
      name: profile?.display_name ?? email?.split("@")[0] ?? "there",
      localTime: new Intl.DateTimeFormat("en-IN", {
        timeZone: timezone,
        weekday: "long",
        hour: "numeric",
        minute: "2-digit",
      }).format(new Date()),
      goal: goalType ? (GOAL_LABELS[goalType] ?? goalType) : null,
      targets: goal
        ? {
            calories: Number(goal.daily_calories) || 0,
            proteinG: Number(goal.protein_g) || 0,
            carbsG: Number(goal.carbs_g) || 0,
            fatG: Number(goal.fat_g) || 0,
          }
        : null,
      eaten: sumEntries(foodEntries),
      foodsToday: foodEntries.map((entry) => `${entry.name} (${Math.round(entry.calories)} kcal)`),
      activity: { minutes: activity.minutes, calories: activity.calories },
      waterMl: Number(metrics.data?.water_ml) || 0,
      waterTargetMl: waterTargetMl(weightKg),
      weightKg,
      memories: (memories.data ?? []).map((row) => String(row.fact)),
    }),
  };
}

function friendlyError(error: unknown): string {
  if (error instanceof AiRateLimitError) {
    return error.task
      ? `You have sent today's ${error.limit} coach messages. The coach will be back tomorrow.`
      : "You have reached today's AI limit. Try again tomorrow.";
  }
  return "The coach is busy right now. Try again in a minute.";
}

/**
 * Chat with the coach. Answers as a stream of JSON lines (see CoachEvent): text as it is
 * written, then any suggested entries for the person to approve. Nothing is logged here.
 */
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Sign in to chat with the coach." }, { status: 401 });

  const body = await request.json().catch(() => null);
  const parsed = coachRequestSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { error: parsed.error.issues[0]?.message ?? "Type a message." },
      { status: 400 },
    );
  }
  const message = parsed.data.message;

  const supabase = await createClient();
  const context = await loadContext(supabase, user.id, user.email);
  if (context.storage) {
    const { error } = await supabase
      .from("coach_messages")
      .insert({ user_id: user.id, role: "user", content: message });
    if (error) console.error("[coach] could not save the message:", error.message);
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: CoachEvent) =>
        controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));

      let text = "";
      const notes: string[] = [];
      let memoryCount = context.memoryCount;

      try {
        const events = getGateway().streamChat({
          task: "chat",
          userId: user.id,
          system: context.system,
          input: { messages: [...context.history, { role: "user", content: message }] },
          tools,
          temperature: 0.5,
          maxOutputTokens: 1200,
          timeoutMs: 40_000,
        });

        let calls = 0;
        for await (const event of events) {
          if (event.type === "text") {
            text += event.text;
            send({ type: "text", text: event.text });
          } else if (event.type === "tool-call") {
            calls += 1;
            const proposal = toProposal(
              event.name,
              event.input,
              context.weightKg,
              `${Date.now()}-${calls}`,
            );
            if (!proposal) continue;

            if (proposal.type === "memory") {
              // Memories save straight away; the page lists them so they can be deleted.
              if (!context.storage || memoryCount >= MAX_MEMORIES) continue;
              const { data, error } = await supabase
                .from("coach_memories")
                .upsert(
                  { user_id: user.id, fact: proposal.fact },
                  { onConflict: "user_id,fact", ignoreDuplicates: true },
                )
                .select("id")
                .maybeSingle();
              if (error) {
                console.error("[coach] could not save a memory:", error.message);
                continue;
              }
              memoryCount += 1;
              proposal.id = data?.id ?? null;
            }
            notes.push(describeProposal(proposal));
            send(proposal);
          }
        }

        // Some models call a tool without a word; say something so the card is not bare.
        if (!text.trim() && notes.some((note) => note.startsWith("Suggested"))) {
          text = "Here is what I would log. Check the amounts, then save.";
          send({ type: "text", text });
        }

        if (!text.trim() && notes.length === 0) {
          send({ type: "error", message: "The coach had nothing to say. Try asking another way." });
        } else if (context.storage) {
          const content = [text.trim(), ...notes.map((note) => `(${note})`)]
            .filter(Boolean)
            .join("\n\n")
            .slice(0, 8000);
          const { error } = await supabase
            .from("coach_messages")
            .insert({ user_id: user.id, role: "assistant", content });
          if (error) console.error("[coach] could not save the answer:", error.message);
        }
        send({ type: "done" });
      } catch (error) {
        if (!(error instanceof AiRateLimitError)) {
          console.error("[coach] failed:", error instanceof Error ? error.message : error);
        }
        send({ type: "error", message: friendlyError(error) });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
