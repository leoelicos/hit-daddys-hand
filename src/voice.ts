import { LINES, LINE_IDS, type LineId } from "./lines.ts";
import * as audio from "./audio.ts";
import type { Recording } from "./store.ts";

/**
 * Plays Daddy's lines. Priority:
 *   1. Daddy's own recording (if a parent made one for that line)
 *   2. the bundled Cantonese clip (public/voice/<id>.mp3, made with a Hong Kong male voice)
 *   3. the browser's Cantonese (zh-HK / yue) speech voice, only if the clip cannot be loaded
 * It never speaks the English-letter romanisation or a non-Cantonese voice. If nothing works,
 * the caption is still shown and the line stays silent.
 */

export type PlayedVia = "recording" | "clip" | "tts" | "silent";

const synth: SpeechSynthesis | undefined = "speechSynthesis" in window ? window.speechSynthesis : undefined;
const norm = (lang: string): string => lang.replace(/_/g, "-").toLowerCase();

/** The device's Cantonese speech voice, or null. Other Chinese voices are not used. */
export function cantoneseVoice(): SpeechSynthesisVoice | null {
  const voices = synth?.getVoices() ?? [];
  const hk = voices.filter((v) => {
    const l = norm(v.lang);
    return l === "zh-hk" || l.startsWith("yue") || /cantonese|sinji|sin-ji|粵/i.test(v.name);
  });
  return hk.find((v) => v.localService) ?? hk[0] ?? null;
}

export function clipUrl(id: LineId): string {
  return new URL("voice/" + id + ".mp3", document.baseURI).href;
}

export class Voice {
  private recordings = new Map<LineId, Recording>();
  private recBuffers = new Map<LineId, AudioBuffer>();
  private clipData = new Map<LineId, Promise<ArrayBuffer | null>>();
  private clipBuffers = new Map<LineId, AudioBuffer>();
  private source: AudioBufferSourceNode | HTMLAudioElement | undefined;
  /** Counts play() calls so a slow load cannot start a line after a newer one was asked for. */
  private turn = 0;
  /** Test hook: every line that was asked to play, and how it was played. */
  readonly log: { id: LineId; zh: string; via: PlayedVia }[] = [];

  setRecordings(list: Recording[]): void {
    this.recordings.clear();
    this.recBuffers.clear();
    for (const r of list) this.recordings.set(r.id, r);
  }

  setRecording(rec: Recording): void {
    this.recordings.set(rec.id, rec);
    this.recBuffers.delete(rec.id);
  }

  deleteRecording(id: LineId): void {
    this.recordings.delete(id);
    this.recBuffers.delete(id);
  }

  has(id: LineId): boolean {
    return this.recordings.has(id);
  }

  /** Fetch every bundled clip. Call after the Play tap. Decoding happens on first use. */
  preload(): void {
    for (const id of LINE_IDS) void this.fetchClip(id);
  }

  private fetchClip(id: LineId): Promise<ArrayBuffer | null> {
    let p = this.clipData.get(id);
    if (!p) {
      p = fetch(clipUrl(id))
        .then((r) => (r.ok ? r.arrayBuffer() : null))
        .catch(() => null)
        .then((data) => {
          // Allow a retry next time if the network failed.
          if (!data) this.clipData.delete(id);
          return data;
        });
      this.clipData.set(id, p);
    }
    return p;
  }

  /** A sentence for the parent settings describing what will be heard. */
  describe(): string {
    const hk = cantoneseVoice();
    return (
      "Lines without a recording play the built-in Cantonese voice clips that come with the game" +
      (hk ? " (backup: the device's Cantonese voice " + hk.name + ")" : "") +
      ". Record your own voice to make it sound like Daddy."
    );
  }

  stop(): void {
    this.turn += 1;
    synth?.cancel();
    const s = this.source;
    this.source = undefined;
    if (s instanceof HTMLAudioElement) s.pause();
    else {
      try {
        s?.stop();
      } catch {
        /* already stopped */
      }
    }
  }

  /** Play a line. Call from a tap or click so the browser allows it. */
  play(id: LineId): void {
    if (audio.isMuted()) return;
    this.stop();
    const turn = this.turn;
    void this.playNow(id, turn);
  }

  private async playNow(id: LineId, turn: number): Promise<void> {
    const entry = { id, zh: LINES[id].zh, via: "silent" as PlayedVia };
    this.log.push(entry);

    const rec = this.recordings.get(id);
    if (rec) {
      entry.via = "recording";
      await this.playRecording(rec);
      return;
    }

    if (await this.playClip(id, turn)) {
      entry.via = "clip";
      return;
    }
    if (turn !== this.turn) return;

    const hk = cantoneseVoice();
    if (synth && hk) {
      entry.via = "tts";
      const line = LINES[id];
      const u = new SpeechSynthesisUtterance(line.zh);
      u.lang = hk.lang;
      try {
        u.voice = hk;
      } catch {
        /* keep the zh-HK language */
      }
      u.rate = line.rate;
      u.pitch = line.pitch;
      synth.speak(u);
    }
    // Otherwise: silent. The caption still shows what Daddy says.
  }

  private async playClip(id: LineId, turn: number): Promise<boolean> {
    const ctx = audio.getContext();
    const out = audio.getOutput();
    if (!ctx || !out) return false;
    try {
      let buf = this.clipBuffers.get(id);
      if (!buf) {
        const data = await this.fetchClip(id);
        if (!data) return false;
        buf = await ctx.decodeAudioData(data.slice(0));
        this.clipBuffers.set(id, buf);
      }
      if (turn !== this.turn) return true; // a newer line took over
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.connect(out);
      this.source = src;
      src.start();
      return true;
    } catch {
      return false;
    }
  }

  private async playRecording(rec: Recording): Promise<void> {
    const ctx = audio.getContext();
    const out = audio.getOutput();
    try {
      if (!ctx || !out) throw new Error("no audio context");
      let buf = this.recBuffers.get(rec.id);
      if (!buf) {
        buf = await ctx.decodeAudioData(await rec.blob.arrayBuffer());
        this.recBuffers.set(rec.id, buf);
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.connect(out);
      this.source = src;
      src.start();
    } catch {
      // Some browsers cannot decode what they recorded; the audio element can usually play it.
      const url = URL.createObjectURL(rec.blob);
      const el = new Audio(url);
      el.onended = () => URL.revokeObjectURL(url);
      this.source = el;
      void el.play().catch(() => URL.revokeObjectURL(url));
    }
  }
}
