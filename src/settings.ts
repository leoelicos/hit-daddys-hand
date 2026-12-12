import { GROUPS, LINES, type LineId } from "./lines.ts";
import * as audio from "./audio.ts";
import * as store from "./store.ts";
import { canRecord, RecordError, startRecording, type ActiveRecording } from "./recorder.ts";
import type { Voice } from "./voice.ts";

interface Options {
  voice: Voice;
  getCalm(): boolean;
  setCalm(value: boolean): void;
  onOpen(): void;
  onClose(): void;
}

const HOLD_MS = 900;

const q = <T extends HTMLElement>(id: string): T => {
  const el = document.getElementById(id);
  if (!el) throw new Error("Missing #" + id);
  return el as T;
};

export function initSettings(opts: Options): void {
  const { voice } = opts;
  const dialog = q<HTMLDialogElement>("settings");
  const gear = q<HTMLButtonElement>("btn-settings");
  const list = q<HTMLUListElement>("rec-list");
  const info = q<HTMLElement>("voice-info");
  const errorEl = q<HTMLElement>("rec-error");
  const calm = q<HTMLInputElement>("calm");
  const recordings = new Map<LineId, store.Recording>();
  let active: { id: LineId; rec: ActiveRecording } | undefined;
  let waitingFor: LineId | undefined;

  // The gear is for grown-ups: a little press-and-hold keeps small fingers out.
  // Keyboards and screen readers fire a click with no pointer, which opens it straight away.
  let holdTimer: number | undefined;
  const cancelHold = () => {
    window.clearTimeout(holdTimer);
    holdTimer = undefined;
    gear.classList.remove("holding");
  };
  gear.addEventListener("pointerdown", () => {
    gear.classList.add("holding");
    holdTimer = window.setTimeout(() => {
      cancelHold();
      open();
    }, HOLD_MS);
  });
  for (const ev of ["pointerup", "pointercancel", "pointerleave"]) gear.addEventListener(ev, cancelHold);
  gear.addEventListener("contextmenu", (e) => e.preventDefault());
  gear.addEventListener("click", (e) => {
    if (e.detail === 0) open();
  });

  function open(): void {
    if (dialog.open) return;
    opts.onOpen();
    voice.stop();
    errorEl.textContent = "";
    calm.checked = opts.getCalm();
    info.textContent = voice.describe();
    render();
    dialog.showModal();
  }

  dialog.addEventListener("close", () => {
    active?.rec.cancel();
    voice.stop();
    opts.onClose();
  });
  // Tapping the dim area outside the card closes it.
  dialog.addEventListener("click", (e) => {
    if (e.target === dialog) dialog.close();
  });
  calm.addEventListener("change", () => opts.setCalm(calm.checked));
  window.speechSynthesis?.addEventListener?.("voiceschanged", () => {
    if (dialog.open) info.textContent = voice.describe();
  });

  const recordable = canRecord();

  function render(): void {
    list.replaceChildren();
    for (const group of GROUPS) {
      const head = document.createElement("li");
      head.className = "rec-group";
      head.setAttribute("role", "heading");
      head.setAttribute("aria-level", "3");
      head.textContent = group.title;
      list.append(head);
      for (const id of group.lines) {
      const line = LINES[id];
      const rec = recordings.get(id);
      const li = document.createElement("li");
      li.className = "rec-row";
      li.dataset.line = id;
      const isRecording = active?.id === id;
      const busy = !!active || !!waitingFor;
      const status = isRecording
        ? "Recording… press Stop when done"
        : waitingFor === id
          ? "Waiting for the microphone…"
          : rec
            ? "Your recording (" + (rec.ms / 1000).toFixed(1) + "s)"
            : "Using the built-in Cantonese clip";
      li.innerHTML =
        '<div class="rec-text"><span class="zh" lang="zh-HK"></span> <span class="roman"></span>' +
        '<small class="where"></small></div>' +
        '<div class="rec-status" data-status></div>' +
        '<div class="rec-actions">' +
        '<button type="button" class="btn" data-act="play">Play</button>' +
        '<button type="button" class="btn" data-act="record"></button>' +
        '<button type="button" class="btn danger" data-act="delete">Delete</button></div>';
      (li.querySelector(".zh") as HTMLElement).textContent = line.zh;
      (li.querySelector(".roman") as HTMLElement).textContent = line.roman;
      (li.querySelector(".where") as HTMLElement).textContent = line.en;
      (li.querySelector("[data-status]") as HTMLElement).textContent = status;
      const play = li.querySelector('[data-act="play"]') as HTMLButtonElement;
      const record = li.querySelector('[data-act="record"]') as HTMLButtonElement;
      const del = li.querySelector('[data-act="delete"]') as HTMLButtonElement;
      play.setAttribute("aria-label", "Play " + group.title + ": " + line.zh);
      play.disabled = busy;
      record.textContent = isRecording ? "Stop" : rec ? "Re-record" : "Record";
      record.setAttribute("aria-label", (isRecording ? "Stop recording " : rec ? "Re-record " : "Record ") + group.title + ": " + line.zh);
      record.disabled = !recordable || (busy && !isRecording);
      record.classList.toggle("is-recording", isRecording);
      del.hidden = !rec;
      del.disabled = busy;
      del.setAttribute("aria-label", "Delete my recording of the " + group.title + ": " + line.zh);
      play.addEventListener("click", () => {
        audio.unlock();
        voice.play(id);
      });
      record.addEventListener("click", () => void toggleRecord(id));
      del.addEventListener("click", () => void deleteRecording(id));
        list.append(li);
      }
    }
    if (!recordable) {
      errorEl.textContent = "This browser cannot record audio, so Daddy's voice recording is not available here. The built-in Cantonese clip will be used.";
    }
  }

  async function toggleRecord(id: LineId): Promise<void> {
    if (active) {
      if (active.id === id) active.rec.stop();
      return;
    }
    errorEl.textContent = "";
    voice.stop();
    audio.unlock();
    waitingFor = id;
    render();
    try {
      const rec = await startRecording();
      waitingFor = undefined;
      active = { id, rec };
      render();
      const res = await rec.result;
      const saved: store.Recording = { id, blob: res.blob, mime: res.mime, ms: res.ms, savedAt: Date.now() };
      recordings.set(id, saved);
      voice.setRecording(saved);
      await store.save(saved);
      active = undefined;
      render();
      if (!store.isPersistent())
        errorEl.textContent = "Saved for now, but this browser will not keep it after you close the page (private browsing?).";
      if (dialog.open) {
        voice.play(id);
        announce("Saved. Playing your recording.");
      }
    } catch (err) {
      waitingFor = undefined;
      active = undefined;
      if (err instanceof RecordError) {
        errorEl.textContent =
          err.kind === "denied"
            ? "The microphone is blocked. Allow microphone access for this page in the browser's settings, then try again. The built-in Cantonese clip will be used until then."
            : err.kind === "no-device"
              ? "No microphone was found on this device. The built-in Cantonese clip will be used."
              : err.message;
      } else {
        errorEl.textContent = "Something went wrong while recording. Please try again.";
      }
      render();
    }
  }

  async function deleteRecording(id: LineId): Promise<void> {
    recordings.delete(id);
    voice.deleteRecording(id);
    await store.remove(id);
    render();
    announce("Recording deleted. The built-in Cantonese clip will be used.");
  }

  function announce(text: string): void {
    const live = document.getElementById("live");
    if (live) live.textContent = text;
  }

  void store.loadAll().then((all) => {
    for (const r of all) recordings.set(r.id, r);
    voice.setRecordings(all);
    if (dialog.open) render();
  });
}
