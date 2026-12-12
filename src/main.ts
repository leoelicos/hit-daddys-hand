import "./style.css";
import { Game, HITS_TO_WIN, defaultTiming, testTiming, type Handlers, type Phase, type Pose, type Timing } from "./game.ts";
import { LINES, LinePicker, type LineId } from "./lines.ts";
import { dadHtml, handDefs, handHtml, starSvg, type Mood } from "./art.ts";
import { Voice } from "./voice.ts";
import { initSettings } from "./settings.ts";
import * as audio from "./audio.ts";

const $ = <T extends HTMLElement>(id: string): T => {
  const el = document.getElementById(id);
  if (!el) throw new Error("Missing #" + id);
  return el as T;
};

const params = new URLSearchParams(location.search);
const testMode = params.has("test");

// ---------- Preferences (kept on this device only) ----------
const pref = {
  get(key: string): string | null {
    try {
      return localStorage.getItem("hdh-" + key);
    } catch {
      return null;
    }
  },
  set(key: string, value: string): void {
    try {
      localStorage.setItem("hdh-" + key, value);
    } catch {
      /* private mode: fine */
    }
  },
};

// ---------- DOM ----------
const app = $("app");
const dadBox = $("dad");
const hand = $<HTMLButtonElement>("hand");
const bubble = $("bubble");
const live = $("live");
const fx = $("fx");
const progress = $("progress");
const muteBtn = $<HTMLButtonElement>("btn-mute");
const startScreen = $("start");
const winScreen = $("win");
const stage = $("stage");

document.body.insertAdjacentHTML("afterbegin", handDefs);
dadBox.innerHTML = dadHtml();
$("start-art").innerHTML = dadHtml();
hand.innerHTML = handHtml();
const flip = hand.querySelector<HTMLElement>(".hand-flip")!;
progress.innerHTML = [1, 2, 3].map(() => '<span class="slot">' + starSvg() + "</span>").join("");
document.querySelector(".win-stars")!.innerHTML = [1, 2, 3].map((i) => starSvg("win-star s" + i)).join("");
const slots = [...progress.querySelectorAll<HTMLElement>(".slot")];

// A few twinkles in the sky
$("sky").innerHTML = Array.from({ length: 14 }, (_, i) => {
  const left = (i * 37 + 11) % 100;
  const top = (i * 53 + 7) % 90;
  return '<span class="tw" style="left:' + left + "%;top:" + top + "%;animation-delay:" + ((i * 0.37) % 2.4).toFixed(2) + 's"></span>';
}).join("");

// ---------- Calm mode (reduced motion) ----------
const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
let calm = pref.get("calm") === null ? motionQuery.matches : pref.get("calm") === "1";
function applyCalm(): void {
  document.documentElement.classList.toggle("calm", calm);
  game.setFakeOuts(!calm);
}
motionQuery.addEventListener("change", () => {
  if (pref.get("calm") === null) {
    calm = motionQuery.matches;
    applyCalm();
  }
});

// ---------- Sound ----------
const voice = new Voice();
const picker = new LinePicker();
let muted = pref.get("muted") === "1";
audio.setMuted(muted);
function renderMute(): void {
  muteBtn.setAttribute("aria-pressed", String(muted));
  muteBtn.setAttribute("aria-label", muted ? "Sound is off. Press to turn on." : "Sound is on. Press to mute.");
  muteBtn.classList.toggle("off", muted);
  $("mute-on").toggleAttribute("hidden", muted);
  $("mute-off").toggleAttribute("hidden", !muted);
}
muteBtn.addEventListener("click", () => {
  audio.unlock();
  muted = !muted;
  audio.setMuted(muted);
  pref.set("muted", muted ? "1" : "0");
  if (muted) voice.stop();
  renderMute();
});
renderMute();

// ---------- Face ----------
function setMood(mood: Mood): void {
  for (const root of [dadBox]) {
    root.dataset.mood = mood;
    root.querySelectorAll<SVGGElement>("[data-m]").forEach((g) => {
      g.style.display = g.dataset.m!.split(" ").includes(mood) ? "" : "none";
    });
  }
}
const startArt = $("start-art");
startArt.querySelectorAll<SVGGElement>("[data-m]").forEach((g) => {
  g.style.display = g.dataset.m!.split(" ").includes("smirk") ? "" : "none";
});

function restMood(): Mood {
  const hits = game.hits;
  return hits === 0 ? "smirk" : hits === 1 ? "sore" : hits === 2 ? "sore2" : "dizzy";
}

function setFlush(hits: number): void {
  dadBox.style.setProperty("--flush", String([0, 0.14, 0.26, 0.4][Math.min(hits, 3)]));
}

// ---------- Speech bubble ----------
let bubbleTimer: number | undefined;
function showBubble(id: LineId, ms: number): void {
  const line = LINES[id];
  bubble.querySelector(".zh")!.textContent = line.zh;
  bubble.querySelector(".roman")!.textContent = line.roman;
  bubble.querySelector(".en")!.textContent = line.en;
  bubble.hidden = false;
  bubble.classList.remove("pop");
  void bubble.offsetWidth;
  bubble.classList.add("pop");
  window.clearTimeout(bubbleTimer);
  bubbleTimer = window.setTimeout(hideBubble, ms);
}
function hideBubble(): void {
  bubble.hidden = true;
}

function announce(text: string): void {
  live.textContent = text;
}

// ---------- Effects ----------
function burst(x: number, y: number, power: number): void {
  if (calm) return;
  const count = 6 + power * 3;
  for (let i = 0; i < count; i++) {
    const el = document.createElement("span");
    el.className = "spark";
    el.innerHTML = starSvg("", i % 2 ? "#ffd23f" : "#fff");
    el.style.left = x + "px";
    el.style.top = y + "px";
    fx.append(el);
    const angle = (Math.PI * 2 * i) / count + Math.random() * 0.5;
    const dist = 70 + Math.random() * 90 + power * 20;
    const anim = el.animate(
      [
        { transform: "translate(-50%,-50%) scale(.3) rotate(0deg)", opacity: 1 },
        { transform: "translate(calc(-50% + " + Math.cos(angle) * dist + "px), calc(-50% + " + Math.sin(angle) * dist + "px)) scale(1.1) rotate(" + (Math.random() * 360 - 180) + "deg)", opacity: 1, offset: 0.6 },
        { transform: "translate(calc(-50% + " + Math.cos(angle) * dist * 1.2 + "px), calc(-50% + " + Math.sin(angle) * dist * 1.2 + "px)) scale(.2)", opacity: 0 },
      ],
      { duration: 650 + Math.random() * 200, easing: "ease-out" },
    );
    anim.onfinish = () => el.remove();
  }
}

function confetti(): void {
  const box = $("confetti");
  const colors = ["#ff5d8f", "#ffd23f", "#4cc9f0", "#7bd88f", "#b388ff", "#ff9f43"];
  box.replaceChildren(
    ...Array.from({ length: 80 }, (_, i) => {
      const p = document.createElement("span");
      p.className = "piece" + (i % 5 === 0 ? " round" : "");
      p.style.setProperty("--x", ((i * 29) % 100) + "vw");
      p.style.setProperty("--y", ((i * 47) % 100) + "dvh");
      p.style.setProperty("--d", ((i % 17) * 0.13).toFixed(2) + "s");
      p.style.setProperty("--t", (2.6 + (i % 7) * 0.35).toFixed(2) + "s");
      p.style.setProperty("--dx", ((i % 9) - 4) * 4 + "vw");
      p.style.setProperty("--c", colors[i % colors.length]);
      return p;
    }),
  );
}

// ---------- Game wiring ----------
let lastTap = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
let moodTimer: number | undefined;
let flopTimer: number | undefined;
let lastMissVoice = -Infinity;

function setPose(pose: Pose): void {
  flip.dataset.pose = pose;
  app.dataset.pose = pose;
  hand.setAttribute(
    "aria-label",
    pose === "up" ? "Daddy's palm is up! Tap it now!" : "Daddy's hand, palm down. Wait for it to flip up, then tap it.",
  );
}

const handlers: Handlers = {
  pose(pose) {
    const previous = flip.dataset.pose;
    setPose(pose);
    if (pose !== previous && (pose === "up" || pose === "half") && previous === "down") audio.whoosh();
  },
  phase(phase: Phase) {
    app.dataset.phase = phase;
  },
  hit(n) {
    window.clearTimeout(moodTimer);
    app.dataset.hits = String(n);
    hand.classList.remove("wiggle", "hit");
    void hand.offsetWidth;
    hand.classList.add("hit");
    setMood(n === 1 ? "ouch1" : n === 2 ? "ouch2" : "ouch3");
    setFlush(n);
    const said = picker.pick(("hit" + Math.min(n, 3)) as "hit1" | "hit2" | "hit3");
    showBubble(said, 2200);
    audio.unlock();
    audio.slap(n);
    audio.boing(n);
    audio.sparkle();
    voice.play(said);
    burst(lastTap.x, lastTap.y, n);
    slots.forEach((s, i) => s.classList.toggle("filled", i < n));
    progress.setAttribute("aria-label", "Hits: " + n + " of " + HITS_TO_WIN);
    announce("Hit " + n + " of " + HITS_TO_WIN + ". Daddy says " + LINES[said].roman + " " + LINES[said].en);
    if (n >= HITS_TO_WIN) {
      flopTimer = window.setTimeout(() => {
        $("dad").classList.add("flop");
        audio.flop();
      }, testMode ? 100 : 700);
    }
  },
  reactEnd(n) {
    hand.classList.remove("hit");
    hideBubble();
    setMood(n >= HITS_TO_WIN ? "dizzy" : n === 1 ? "sore" : "sore2");
  },
  miss(kind) {
    window.clearTimeout(moodTimer);
    hand.classList.remove("wiggle");
    void hand.offsetWidth;
    hand.classList.add("wiggle");
    setMood("giggle");
    audio.giggle();
    const now = performance.now();
    if (now - lastMissVoice > 1800) {
      lastMissVoice = now;
      const said = picker.pick("miss");
      voice.play(said);
      showBubble(said, 1200);
      announce((kind === "fake" ? "Daddy tricked you! " : "") + "Daddy says " + LINES[said].roman + " " + LINES[said].en);
    }
    moodTimer = window.setTimeout(() => {
      hand.classList.remove("wiggle");
      if (game.phase !== "reacting" && game.phase !== "won") setMood(restMood());
    }, 900);
  },
  win() {
    window.setTimeout(
      () => {
        setScreen("win");
        confetti();
        audio.fanfare();
        voice.play("win");
        announce("You win! Hooray!");
        $("btn-again").focus();
      },
      testMode ? 0 : 400,
    );
  },
};

let timing: Timing = { ...(testMode ? testTiming : defaultTiming) };
if (testMode) {
  const react = Number(params.get("react"));
  if (react > 0) timing.reactMs = [react, react, react];
  if (params.get("fake") === "1") timing = { ...timing, fakeChance: 1 };
  if (params.get("down")) timing = { ...timing, downMin: Number(params.get("down")), downMax: Number(params.get("down")) };
  if (params.get("up")) timing = { ...timing, upMin: Number(params.get("up")), upMax: Number(params.get("up")) };
}
const game = new Game(timing, handlers);

function setScreen(screen: "start" | "play" | "win"): void {
  app.dataset.screen = screen;
  startScreen.hidden = screen !== "start";
  winScreen.hidden = screen !== "win";
  stage.toggleAttribute("inert", screen !== "play");
}

function startRound(): void {
  window.clearTimeout(flopTimer);
  window.clearTimeout(moodTimer);
  $("dad").classList.remove("flop");
  hand.classList.remove("hit", "wiggle");
  app.dataset.hits = "0";
  slots.forEach((s) => s.classList.remove("filled"));
  progress.setAttribute("aria-label", "Hits: 0 of " + HITS_TO_WIN);
  setFlush(0);
  setMood("smirk");
  hideBubble();
  $("confetti").replaceChildren();
  setScreen("play");
  game.start();
  hand.focus({ preventScroll: true });
}

function handleTap(x?: number, y?: number): void {
  const rect = hand.getBoundingClientRect();
  lastTap = { x: x ?? rect.left + rect.width / 2, y: y ?? rect.top + rect.height * 0.42 };
  audio.unlock();
  game.tap();
}

$("btn-play").addEventListener("click", () => {
  audio.unlock();
  voice.preload();
  audio.sparkle();
  startRound();
});
$("btn-again").addEventListener("click", () => {
  audio.unlock();
  audio.sparkle();
  startRound();
});

// Pointer taps fire instantly (no 300ms wait). Keyboards and screen readers use the click event.
hand.addEventListener("pointerdown", (e) => {
  e.preventDefault();
  handleTap(e.clientX, e.clientY);
});
hand.addEventListener("click", (e) => {
  if (e.detail === 0) handleTap();
});
// Space or Enter anywhere on the play screen taps Daddy's hand.
document.addEventListener("keydown", (e) => {
  if ((e.key !== " " && e.key !== "Enter") || e.repeat) return;
  if (app.dataset.screen !== "play") return;
  const target = e.target as HTMLElement | null;
  if (target?.closest("button, a, input, select, textarea, dialog")) return;
  if (document.querySelector("dialog[open]")) return;
  e.preventDefault();
  handleTap();
});

// Pause while the parent settings are open or the tab is hidden.
let settingsOpen = false;
function resumeIfPossible(): void {
  if (settingsOpen || document.hidden) return;
  if (game.phase === "paused") {
    game.resume();
    setMood(restMood());
    hideBubble();
  }
}
initSettings({
  voice,
  getCalm: () => calm,
  setCalm(value) {
    calm = value;
    pref.set("calm", value ? "1" : "0");
    applyCalm();
  },
  onOpen() {
    settingsOpen = true;
    game.pause();
  },
  onClose() {
    settingsOpen = false;
    resumeIfPossible();
  },
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    game.pause();
    voice.stop();
  } else resumeIfPossible();
});

setScreen("start");
setPose("down");
setMood("smirk");
setFlush(0);
applyCalm();

if (testMode) {
  (window as unknown as Record<string, unknown>).__hdh = { game, voice, log: voice.log };
}
