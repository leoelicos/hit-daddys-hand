/** Game rules and timing. No DOM in here, so it is easy to test and to reason about. */

export type Pose = "down" | "half" | "up";
export type Phase = "idle" | "down" | "up" | "closing" | "fake" | "reacting" | "won" | "paused";
export type TapResult = "hit" | "miss" | "ignored";

export const HITS_TO_WIN = 3;

export interface Timing {
  /** Palm-down wait before the next flip, in ms. */
  downMin: number;
  downMax: number;
  /** How long the palm stays up at first, in ms. */
  upMin: number;
  upMax: number;
  /** Extra forgiving time after the hand starts flipping back down. */
  graceMs: number;
  /** Chance (0..1) of a teasing half-flip before a real one. */
  fakeChance: number;
  fakeMs: number;
  /** The up window is multiplied by this after every hit (1 = never speeds up). */
  shrink: number;
  /** How long Daddy's reaction to hit 1, 2 and 3 lasts. */
  reactMs: [number, number, number];
  /** Extra calm pause after a reaction. */
  breatherMs: number;
  /** Allow a fake-out on the very first cycle (only the tests want that). */
  fakeFirst: boolean;
}

export const defaultTiming: Timing = {
  downMin: 900,
  downMax: 2200,
  upMin: 1200,
  upMax: 1800,
  graceMs: 250,
  fakeChance: 0.25,
  fakeMs: 460,
  shrink: 0.9,
  reactMs: [1500, 1900, 2700],
  breatherMs: 500,
  fakeFirst: false,
};

/** Fast, deterministic timing for the automated tests (?test=1). */
export const testTiming: Timing = {
  downMin: 150,
  downMax: 150,
  upMin: 8000,
  upMax: 8000,
  graceMs: 100,
  fakeChance: 0,
  fakeMs: 600,
  shrink: 1,
  reactMs: [250, 250, 350],
  breatherMs: 0,
  fakeFirst: true,
};

export interface Handlers {
  pose(pose: Pose): void;
  phase(phase: Phase): void;
  hit(count: number): void;
  reactEnd(count: number): void;
  miss(kind: "down" | "fake"): void;
  win(): void;
}

export class Game {
  hits = 0;
  phase: Phase = "idle";
  private timer: number | undefined;
  private cycles = 0;
  private lastWasFake = false;
  private fakeOutsOn = true;

  private timing: Timing;
  private on: Handlers;
  private rand: () => number;

  constructor(timing: Timing, on: Handlers, rand: () => number = Math.random) {
    this.timing = timing;
    this.on = on;
    this.rand = rand;
  }

  setFakeOuts(enabled: boolean): void {
    this.fakeOutsOn = enabled;
  }

  /** Begin (or restart) a round. */
  start(): void {
    this.clear();
    this.hits = 0;
    this.cycles = 0;
    this.lastWasFake = false;
    this.waitDown(this.timing.breatherMs + 400);
  }

  pause(): void {
    if (this.phase === "idle" || this.phase === "won" || this.phase === "paused") return;
    this.clear();
    this.setPose("down");
    this.setPhase("paused");
  }

  resume(): void {
    if (this.phase !== "paused") return;
    this.waitDown(this.timing.breatherMs);
  }

  tap(): TapResult {
    switch (this.phase) {
      case "up":
      case "closing":
        return this.registerHit();
      case "down":
      case "fake":
        this.on.miss(this.phase);
        return "miss";
      default:
        return "ignored";
    }
  }

  private registerHit(): TapResult {
    this.clear();
    this.hits += 1;
    const n = this.hits;
    this.setPhase("reacting");
    this.setPose("up");
    this.on.hit(n);
    const ms = this.timing.reactMs[Math.min(n, HITS_TO_WIN) - 1];
    this.after(ms, () => {
      this.on.reactEnd(n);
      if (n >= HITS_TO_WIN) {
        this.setPhase("won");
        this.on.win();
      } else {
        this.waitDown(this.timing.breatherMs);
      }
    });
    return "hit";
  }

  private waitDown(extra = 0): void {
    this.setPhase("down");
    this.setPose("down");
    this.after(this.range(this.timing.downMin, this.timing.downMax) + extra, () => this.next());
  }

  private next(): void {
    const canFake = this.fakeOutsOn && !this.lastWasFake && (this.cycles > 0 || this.timing.fakeFirst);
    const fake = canFake && this.rand() < this.timing.fakeChance;
    this.cycles += 1;
    if (fake) {
      this.lastWasFake = true;
      this.setPhase("fake");
      this.setPose("half");
      this.after(this.timing.fakeMs, () => {
        this.setPhase("down");
        this.setPose("down");
        this.after(this.range(450, 900), () => this.next());
      });
    } else {
      this.lastWasFake = false;
      this.openPalm();
    }
  }

  private openPalm(): void {
    this.setPhase("up");
    this.setPose("up");
    const windowMs = this.range(this.timing.upMin, this.timing.upMax) * Math.pow(this.timing.shrink, this.hits);
    this.after(windowMs, () => {
      this.setPhase("closing");
      this.setPose("down");
      this.after(this.timing.graceMs, () => this.waitDown());
    });
  }

  private setPose(p: Pose): void {
    this.on.pose(p);
  }

  private setPhase(p: Phase): void {
    this.phase = p;
    this.on.phase(p);
  }

  private range(min: number, max: number): number {
    return min + this.rand() * (max - min);
  }

  private after(ms: number, fn: () => void): void {
    this.clear();
    this.timer = window.setTimeout(fn, ms);
  }

  private clear(): void {
    if (this.timer !== undefined) window.clearTimeout(this.timer);
    this.timer = undefined;
  }
}
