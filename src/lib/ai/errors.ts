import type { Attempt } from "./types";

export class AiRateLimitError extends Error {
  readonly limit: number;
  /** Set when a single feature's limit was reached rather than the overall one. */
  readonly task?: string;

  constructor(limit: number, task?: string) {
    super(
      task
        ? `Daily limit of ${limit} ${task} requests reached. Try again tomorrow.`
        : `Daily AI limit of ${limit} requests reached. Try again tomorrow.`,
    );
    this.name = "AiRateLimitError";
    this.limit = limit;
    this.task = task;
  }
}

export class AiUnavailableError extends Error {
  readonly attempts: Attempt[];

  constructor(attempts: Attempt[]) {
    const detail = attempts
      .map((a) => `${a.provider}/${a.model}: ${a.error ?? "failed"}`)
      .join("; ");
    super(`Every AI provider failed. ${detail}`);
    this.name = "AiUnavailableError";
    this.attempts = attempts;
  }
}

export class MissingKeyError extends Error {
  readonly variable: string;

  constructor(variable: string) {
    super(`${variable} is not set. Add it to .env.local.`);
    this.name = "MissingKeyError";
    this.variable = variable;
  }
}
