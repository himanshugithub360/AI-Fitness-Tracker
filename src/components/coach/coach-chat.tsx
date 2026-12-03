"use client";

import { Fragment, useEffect, useRef, useState, useTransition } from "react";
import {
  ArrowUp,
  Brain,
  CircleCheck,
  Droplets,
  LoaderCircle,
  RotateCcw,
  Sparkles,
  X,
} from "lucide-react";
import { forgetMemory, clearCoachChat } from "@/app/app/coach/actions";
import { addWaterMl } from "@/app/app/body/actions";
import { ActivityReview } from "@/components/food/activity-review";
import { FoodReview } from "@/components/food/food-review";
import { Button } from "@/components/ui/button";
import { MAX_MESSAGE_CHARS, type CoachEvent, type Proposal } from "@/lib/coach/coach";
import { toReviewItems } from "@/lib/food-review/review";
import { MEAL_LABELS, mealForHour } from "@/lib/food/meals";
import { cn } from "@/lib/utils";

export type Memory = { id: string; fact: string };

type ProposalState = { proposal: Proposal; status: "open" | "saved" | "dismissed"; note?: string };

export type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  text: string;
  proposals: ProposalState[];
  error?: string;
};

const STARTERS = [
  "What should I eat for dinner to hit my protein?",
  "I had 2 roti, dal and a bowl of curd for lunch",
  "Give me a 20-minute workout I can do at home",
  "How am I doing today?",
];

/** Bold (**like this**) is the only formatting the coach uses that we draw. */
function RichText({ text }: { text: string }) {
  return (
    <>
      {text.split(/(\*\*[^*]+\*\*)/g).map((part, index) =>
        part.startsWith("**") && part.endsWith("**") && part.length > 4 ? (
          <strong key={index} className="text-foreground font-semibold">
            {part.slice(2, -2)}
          </strong>
        ) : (
          <Fragment key={index}>{part}</Fragment>
        ),
      )}
    </>
  );
}

/** Reads the coach's answer, one JSON event per line, and hands each event over. */
async function readEvents(response: Response, onEvent: (event: CoachEvent) => void) {
  const reader = response.body?.getReader();
  if (!reader) throw new Error("No answer");
  const decoder = new TextDecoder();
  let buffer = "";
  for (;;) {
    const { value, done } = await reader.read();
    buffer += decoder.decode(value, { stream: !done });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const line of lines) {
      if (line.trim()) onEvent(JSON.parse(line) as CoachEvent);
    }
    if (done) break;
  }
  if (buffer.trim()) onEvent(JSON.parse(buffer) as CoachEvent);
}

/**
 * Chat with the AI coach. Its answers stream in; when it suggests logging food, activity
 * or water, the suggestion appears as a card that saves only when the person approves it.
 */
export function CoachChat({
  initialMessages,
  initialMemories,
  today,
  name,
  ready,
}: {
  initialMessages: ChatMessage[];
  initialMemories: Memory[];
  today: string;
  name: string;
  ready: boolean;
}) {
  const [messages, setMessages] = useState<ChatMessage[]>(initialMessages);
  const [memories, setMemories] = useState<Memory[]>(initialMemories);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [pending, startTransition] = useTransition();
  const [notice, setNotice] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end", behavior: "smooth" });
  }, [messages]);

  function updateMessage(id: string, change: (message: ChatMessage) => ChatMessage) {
    setMessages((current) =>
      current.map((message) => (message.id === id ? change(message) : message)),
    );
  }

  function setProposal(messageId: string, proposalId: string, change: Partial<ProposalState>) {
    updateMessage(messageId, (message) => ({
      ...message,
      proposals: message.proposals.map((item) =>
        item.proposal.id === proposalId ? { ...item, ...change } : item,
      ),
    }));
  }

  async function send(text: string) {
    const message = text.trim();
    if (!message || sending) return;
    const stamp = Date.now();
    const answerId = `a-${stamp}`;
    setDraft("");
    setNotice(null);
    setSending(true);
    setMessages((current) => [
      ...current,
      { id: `u-${stamp}`, role: "user", text: message, proposals: [] },
      { id: answerId, role: "assistant", text: "", proposals: [] },
    ]);

    try {
      const response = await fetch("/api/coach", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message }),
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as { error?: string } | null;
        throw new Error(body?.error ?? "The coach is busy right now. Try again in a minute.");
      }
      await readEvents(response, (event) => {
        if (event.type === "text") {
          updateMessage(answerId, (m) => ({ ...m, text: m.text + event.text }));
        } else if (event.type === "error") {
          updateMessage(answerId, (m) => ({ ...m, error: event.message }));
        } else if (event.type === "memory") {
          const { id, fact } = event;
          if (id) setMemories((current) => [...current, { id, fact }]);
          updateMessage(answerId, (m) => ({
            ...m,
            proposals: [...m.proposals, { proposal: event, status: "saved" }],
          }));
        } else if (event.type !== "done") {
          updateMessage(answerId, (m) => ({
            ...m,
            proposals: [...m.proposals, { proposal: event, status: "open" }],
          }));
        }
      });
    } catch (error) {
      updateMessage(answerId, (m) => ({
        ...m,
        error:
          error instanceof Error && error.message !== "Failed to fetch"
            ? error.message
            : "Could not reach the coach. Check your connection.",
      }));
    } finally {
      setSending(false);
      inputRef.current?.focus();
    }
  }

  function clearChat() {
    startTransition(async () => {
      const result = await clearCoachChat();
      if (result.ok) setMessages([]);
      else setNotice(result.error);
    });
  }

  function forget(memory: Memory) {
    startTransition(async () => {
      const result = await forgetMemory(memory.id);
      if (result.ok) setMemories((current) => current.filter((item) => item.id !== memory.id));
      else setNotice(result.error);
    });
  }

  function addWater(messageId: string, proposalId: string, ml: number) {
    startTransition(async () => {
      const result = await addWaterMl(ml);
      if (result.ok) {
        setProposal(messageId, proposalId, {
          status: "saved",
          note: `Added ${ml} ml. ${(result.totalMl / 1000).toFixed(2)} L today.`,
        });
      } else {
        setProposal(messageId, proposalId, { note: result.error });
      }
    });
  }

  const meal = mealForHour(new Date().getHours());

  return (
    <div className="flex flex-1 flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <span className="eyebrow">AI coach</span>
          <h1 className="text-4xl font-bold sm:text-5xl">Coach</h1>
        </div>
        {messages.length > 0 && ready && (
          <Button variant="ghost" size="sm" disabled={pending || sending} onClick={clearChat}>
            <RotateCcw /> Clear chat
          </Button>
        )}
      </div>

      {!ready && (
        <p className="border-border rounded-2xl border bg-white/[.03] p-4 text-sm">
          The coach works, but it cannot remember anything yet. Run{" "}
          <code className="font-mono text-xs">supabase/migrations/20261204000300_coach.sql</code> in
          the Supabase SQL Editor to keep your chat and what it learns about you.
        </p>
      )}

      {notice && (
        <p role="alert" className="text-destructive text-sm">
          {notice}
        </p>
      )}

      <section aria-label="Conversation" className="flex flex-1 flex-col gap-4">
        {messages.length === 0 ? (
          <div className="glass relative overflow-hidden rounded-3xl p-6">
            <div className="aurora pointer-events-none absolute inset-0 opacity-40" aria-hidden />
            <div className="relative flex flex-col gap-4">
              <Sparkles className="text-primary size-6" aria-hidden />
              <div className="flex flex-col gap-1">
                <p className="text-xl font-bold">Hi {name}, what can I help with?</p>
                <p className="text-muted-foreground text-sm">
                  I can see today&apos;s food, activity, water and your targets. Tell me what you
                  ate and I will set it up for you to log.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {STARTERS.map((starter) => (
                  <Button
                    key={starter}
                    variant="outline"
                    size="sm"
                    disabled={sending}
                    onClick={() => send(starter)}
                    className="h-auto py-2 text-left whitespace-normal"
                  >
                    {starter}
                  </Button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <ol className="flex flex-col gap-4">
            {messages.map((message) => (
              <li
                key={message.id}
                className={cn(
                  "flex flex-col gap-3",
                  message.role === "user" ? "items-end" : "items-start",
                )}
              >
                {message.role === "user" ? (
                  <p className="bg-primary text-primary-foreground max-w-[85%] rounded-3xl rounded-br-md px-4 py-2.5 text-sm whitespace-pre-wrap">
                    {message.text}
                  </p>
                ) : (
                  (message.text || (!message.error && message.proposals.length === 0)) && (
                    <div className="glass max-w-[92%] rounded-3xl rounded-bl-md px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap">
                      {message.text ? (
                        <RichText text={message.text} />
                      ) : (
                        <span className="text-muted-foreground flex items-center gap-2">
                          <LoaderCircle className="size-4 animate-spin" aria-hidden /> Thinking
                        </span>
                      )}
                    </div>
                  )
                )}

                {message.proposals.map(({ proposal, status, note }) => (
                  <div key={proposal.id ?? proposal.type} className="w-full">
                    {proposal.type === "memory" ? (
                      <p className="text-muted-foreground flex items-center gap-1.5 text-xs">
                        <Brain className="size-3.5" aria-hidden /> Remembered: {proposal.fact}
                      </p>
                    ) : status === "saved" ? (
                      <p className="text-ok flex items-center gap-2 text-sm font-semibold">
                        <CircleCheck className="size-4" aria-hidden /> {note ?? "Saved."}
                      </p>
                    ) : status === "dismissed" ? null : (
                      <div className="glass flex flex-col gap-3 rounded-3xl p-4 sm:p-5">
                        {proposal.type === "food" && (
                          <FoodReview
                            initialItems={toReviewItems(proposal.items, `coach-${proposal.id}`)}
                            day={today}
                            defaultMeal={proposal.meal ?? meal}
                            source="coach"
                            onCancel={() =>
                              setProposal(message.id, proposal.id, { status: "dismissed" })
                            }
                            onSaved={(count, savedMeal) =>
                              setProposal(message.id, proposal.id, {
                                status: "saved",
                                note: `Added ${count} ${count === 1 ? "food" : "foods"} to ${MEAL_LABELS[savedMeal]}.`,
                              })
                            }
                          />
                        )}
                        {proposal.type === "activity" && (
                          <>
                            <ActivityReview
                              initial={proposal.items}
                              day={today}
                              source="coach"
                              onSaved={(count) =>
                                setProposal(message.id, proposal.id, {
                                  status: "saved",
                                  note: `Added ${count} ${count === 1 ? "activity" : "activities"}.`,
                                })
                              }
                            />
                            <Button
                              variant="ghost"
                              size="sm"
                              className="self-start"
                              onClick={() =>
                                setProposal(message.id, proposal.id, { status: "dismissed" })
                              }
                            >
                              Not now
                            </Button>
                          </>
                        )}
                        {proposal.type === "water" && (
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <p className="flex items-center gap-2 font-semibold">
                              <Droplets className="text-primary size-5" aria-hidden /> Add{" "}
                              {proposal.ml} ml of water to today?
                            </p>
                            <div className="flex gap-2">
                              <Button
                                variant="ghost"
                                size="sm"
                                disabled={pending}
                                onClick={() =>
                                  setProposal(message.id, proposal.id, { status: "dismissed" })
                                }
                              >
                                Not now
                              </Button>
                              <Button
                                size="sm"
                                disabled={pending}
                                onClick={() => addWater(message.id, proposal.id, proposal.ml)}
                              >
                                Add water
                              </Button>
                            </div>
                            {note && (
                              <p role="alert" className="text-destructive w-full text-sm">
                                {note}
                              </p>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                ))}

                {message.error && (
                  <p role="alert" className="text-destructive text-sm">
                    {message.error}
                  </p>
                )}
              </li>
            ))}
          </ol>
        )}
        {/* Leaves room for the message box that sits over the bottom of the chat. */}
        <div ref={endRef} className="scroll-mb-44 md:scroll-mb-24" />
      </section>

      <form
        className="glass sticky bottom-24 flex items-end gap-2 rounded-3xl p-2 md:bottom-4"
        onSubmit={(event) => {
          event.preventDefault();
          send(draft);
        }}
      >
        <label htmlFor="coach-input" className="sr-only">
          Message the coach
        </label>
        <textarea
          id="coach-input"
          ref={inputRef}
          rows={1}
          value={draft}
          maxLength={MAX_MESSAGE_CHARS}
          placeholder="Ask anything, or tell me what you ate"
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
              event.preventDefault();
              send(draft);
            }
          }}
          className="placeholder:text-muted-foreground [field-sizing:content] max-h-40 min-h-10 flex-1 resize-none bg-transparent px-3 py-2.5 text-sm outline-none"
        />
        <Button
          type="submit"
          size="icon"
          aria-label="Send"
          disabled={sending || !draft.trim()}
          className="shrink-0 rounded-full"
        >
          {sending ? <LoaderCircle className="animate-spin" /> : <ArrowUp />}
        </Button>
      </form>

      {memories.length > 0 && (
        <details className="border-border rounded-2xl border bg-white/[.03] p-4 text-sm">
          <summary className="flex cursor-pointer items-center gap-2 font-semibold">
            <Brain className="size-4" aria-hidden /> What the coach remembers ({memories.length})
          </summary>
          <ul className="mt-3 flex flex-col gap-1.5">
            {memories.map((memory) => (
              <li key={memory.id} className="flex items-center justify-between gap-3">
                <span className="text-muted-foreground">{memory.fact}</span>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Forget: ${memory.fact}`}
                  disabled={pending}
                  onClick={() => forget(memory)}
                >
                  <X />
                </Button>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
