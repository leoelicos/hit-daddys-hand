/** Microphone recording for "Record Daddy's voice". Fails politely. */

export type RecordErrorKind = "unsupported" | "denied" | "no-device" | "failed";

export class RecordError extends Error {
  kind: RecordErrorKind;
  constructor(kind: RecordErrorKind, message: string) {
    super(message);
    this.kind = kind;
  }
}

export interface RecordingResult {
  blob: Blob;
  mime: string;
  ms: number;
}

export interface ActiveRecording {
  /** Resolves when recording stops (by stop() or the time limit). Rejects if nothing usable was captured. */
  result: Promise<RecordingResult>;
  stop(): void;
  cancel(): void;
}

export function canRecord(): boolean {
  return typeof MediaRecorder !== "undefined" && !!navigator.mediaDevices?.getUserMedia;
}

function pickMime(): string | undefined {
  const options = ["audio/webm;codecs=opus", "audio/mp4", "audio/webm", "audio/ogg;codecs=opus"];
  return options.find((t) => MediaRecorder.isTypeSupported(t));
}

export async function startRecording(maxMs = 6000): Promise<ActiveRecording> {
  if (!canRecord()) throw new RecordError("unsupported", "This browser cannot record audio.");
  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  } catch (err) {
    const name = err instanceof DOMException ? err.name : "";
    if (name === "NotAllowedError" || name === "SecurityError")
      throw new RecordError("denied", "Microphone permission was not given.");
    if (name === "NotFoundError" || name === "OverconstrainedError")
      throw new RecordError("no-device", "No microphone was found.");
    throw new RecordError("failed", "The microphone could not be started.");
  }

  const mime = pickMime();
  let recorder: MediaRecorder;
  try {
    recorder = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
  } catch {
    stream.getTracks().forEach((t) => t.stop());
    throw new RecordError("unsupported", "This browser cannot record audio.");
  }

  const chunks: Blob[] = [];
  const startedAt = performance.now();
  let cancelled = false;
  let limit: number | undefined;

  const result = new Promise<RecordingResult>((resolve, reject) => {
    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunks.push(e.data);
    };
    recorder.onerror = () => reject(new RecordError("failed", "Recording stopped unexpectedly."));
    recorder.onstop = () => {
      window.clearTimeout(limit);
      stream.getTracks().forEach((t) => t.stop());
      const type = recorder.mimeType || mime || "audio/webm";
      const blob = new Blob(chunks, { type });
      if (cancelled) return reject(new RecordError("failed", "Cancelled."));
      if (blob.size < 200) return reject(new RecordError("failed", "No sound was captured. Try again."));
      resolve({ blob, mime: type, ms: Math.round(performance.now() - startedAt) });
    };
  });

  recorder.start();
  limit = window.setTimeout(() => stop(), maxMs);

  function stop(): void {
    if (recorder.state !== "inactive") recorder.stop();
  }
  return {
    result,
    stop,
    cancel() {
      cancelled = true;
      stop();
    },
  };
}
