import { LINES, type LineId } from "./lines.ts";
import * as audio from "./audio.ts";
import type { Recording } from "./store.ts";

/**
 * Plays Daddy's lines. A recording of Daddy's own voice always wins;
 * otherwise the browser's Cantonese text-to-speech voice is used.
 */

export type VoiceKind = "hk" | "tw" | "zh" | "none";

export interface VoicePick {
  voice: SpeechSynthesisVoice | null;
  kind: VoiceKind;
}

const norm = (lang: string): string => lang.replace(/_/g, "-").toLowerCase();

/** Prefer zh-HK (or any Cantonese "yue"), then zh-TW / Traditional, then any Chinese voice. */
export function pickVoice(voices: SpeechSynthesisVoice[]): VoicePick {
  const prefer = (list: SpeechSynthesisVoice[]) => list.find((v) => v.localService) ?? list[0] ?? null;
  const hk = voices.filter((v) => {
    const l = norm(v.lang);
    return l === "zh-hk" || l.startsWith("yue") || /cantonese|sinji|sin-ji|粵/i.test(v.name);
  });
  if (hk.length) return { voice: prefer(hk), kind: "hk" };
  const tw = voices.filter((v) => /^zh-(tw|hant)/.test(norm(v.lang)));
  if (tw.length) return { voice: prefer(tw), kind: "tw" };
  const zh = voices.filter((v) => /^(zh|cmn)/.test(norm(v.lang)));
  if (zh.length) return { voice: prefer(zh), kind: "zh" };
  return { voice: null, kind: "none" };
}

const synth: SpeechSynthesis | undefined = "speechSynthesis" in window ? window.speechSynthesis : undefined;

export class Voice {
  private recordings = new Map<LineId, Recording>();
  private buffers = new Map<LineId, AudioBuffer>();
  private source: AudioBufferSourceNode | HTMLAudioElement | undefined;
  /** Test hook: every line that was asked to play. */
  readonly log: { id: LineId; zh: string; via: "recording" | "tts" }[] = [];

  setRecordings(list: Recording[]): void {
    this.recordings.clear();
    this.buffers.clear();
    for (const r of list) this.recordings.set(r.id, r);
  }

  setRecording(rec: Recording): void {
    this.recordings.set(rec.id, rec);
    this.buffers.delete(rec.id);
  }

  deleteRecording(id: LineId): void {
    this.recordings.delete(id);
    this.buffers.delete(id);
  }

  has(id: LineId): boolean {
    return this.recordings.has(id);
  }

  current(): VoicePick {
    return pickVoice(synth?.getVoices() ?? []);
  }

  /** A sentence for the parent settings describing what will be heard. */
  describe(): string {
    if (!synth) return "This browser has no built-in voice. Record Daddy's voice below, or the game will stay quiet.";
    const { voice, kind } = this.current();
    const name = voice ? voice.name + " (" + voice.lang + ")" : "";
    switch (kind) {
      case "hk":
        return "Cantonese voice found: " + name + ".";
      case "tw":
        return "No Hong Kong Cantonese voice on this device, so it is using " + name + ". Recording your own voice is best.";
      case "zh":
        return "No Cantonese voice on this device, so it is using " + name + " (Mandarin). Recording your own voice is best.";
      default:
        return "No Chinese voice on this device, so the built-in voice says the English-letter version. Recording your own voice is best.";
    }
  }

  stop(): void {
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
    const rec = this.recordings.get(id);
    if (rec) {
      this.log.push({ id, zh: LINES[id].zh, via: "recording" });
      void this.playRecording(rec);
    } else {
      this.log.push({ id, zh: LINES[id].zh, via: "tts" });
      this.speak(id);
    }
  }

  private speak(id: LineId): void {
    if (!synth) return;
    const line = LINES[id];
    const { voice, kind } = this.current();
    const u = new SpeechSynthesisUtterance(kind === "none" ? line.roman : line.zh);
    u.lang = voice?.lang ?? (kind === "none" ? "en-AU" : "zh-HK");
    if (voice) u.voice = voice;
    u.rate = line.rate;
    u.pitch = line.pitch;
    u.volume = 1;
    synth.speak(u);
  }

  private async playRecording(rec: Recording): Promise<void> {
    const ctx = audio.getContext();
    const out = audio.getOutput();
    try {
      if (!ctx || !out) throw new Error("no audio context");
      let buf = this.buffers.get(rec.id);
      if (!buf) {
        buf = await ctx.decodeAudioData(await rec.blob.arrayBuffer());
        this.buffers.set(rec.id, buf);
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
