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

  callTimeout(perCallMs: number): number {
    return Math.min(perCallMs, this.remaining());
  }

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
