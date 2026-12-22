// A small in-memory limiter for the sign-in routes. It is per machine, which is
// fine while the API runs as a single machine (fly deploy --ha=false).
export class RateLimiter {
  private hits = new Map<string, number[]>();

  constructor(
    private readonly windowMs: number,
    private readonly max: number
  ) {
    setInterval(() => this.sweep(), windowMs).unref();
  }

  private recent(key: string): number[] {
    const cutoff = Date.now() - this.windowMs;
    const kept = (this.hits.get(key) ?? []).filter((time) => time > cutoff);
    if (kept.length > 0) this.hits.set(key, kept);
    else this.hits.delete(key);
    return kept;
  }

  private sweep() {
    for (const key of [...this.hits.keys()]) this.recent(key);
  }

  record(key: string) {
    const kept = this.recent(key);
    kept.push(Date.now());
    this.hits.set(key, kept);
  }

  // Seconds until another attempt is allowed, or 0 when the key is not limited.
  waitSeconds(key: string): number {
    const kept = this.recent(key);
    if (kept.length < this.max) return 0;
    const unblocksAt = kept[kept.length - this.max] + this.windowMs;
    return Math.max(1, Math.ceil((unblocksAt - Date.now()) / 1000));
  }

  reset(key: string) {
    this.hits.delete(key);
  }
}
