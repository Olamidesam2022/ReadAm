/**
 * Time budgets: 25 s per model call (MODEL_TIMEOUT_MS) inside 45 s for the whole request
 * (REQUEST_TIMEOUT_MS). A retry happens only if the remaining budget allows it.
 */
export class Deadline {
  private readonly endsAt: number;

  constructor(
    totalMs: number,
    private readonly now: () => number = Date.now,
  ) {
    this.endsAt = now() + totalMs;
  }

  remaining(): number {
    return Math.max(0, this.endsAt - this.now());
  }

  /** Timeout for the next model call: the per-call limit, capped by what is left of the request. */
  callTimeout(perCallMs: number): number {
    return Math.min(perCallMs, this.remaining());
  }

  /** Whether there is enough time left for another model call to be worth starting. */
  allows(minMs: number): boolean {
    return this.remaining() >= minMs;
  }
}

export class TimeoutError extends Error {
  constructor() {
    super('timeout');
    this.name = 'TimeoutError';
  }
}

/** Rejects with TimeoutError if the promise does not settle within ms. */
export async function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new TimeoutError()), ms);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

/** Measures named steps for the timing log. */
export class StepTimer {
  private readonly start = performance.now();
  private last = this.start;
  readonly steps: Record<string, number> = {};

  mark(step: string): void {
    const t = performance.now();
    this.steps[step] = Math.round(t - this.last);
    this.last = t;
  }

  total(): number {
    return Math.round(performance.now() - this.start);
  }
}
