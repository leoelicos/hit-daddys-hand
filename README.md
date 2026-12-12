# Hit Daddy's Hand! 打爸爸隻手！

Play it: **<https://hit-daddys-hand.vercel.app>**

A tiny web game for little kids, made from a real game between a dad and his young daughter.

## The story

Dad holds his palm face up. His daughter has to hit it before he flips it back down. Each hit, Dad says something in Cantonese, and it gets more and more dramatic:

- **First hit (mild):** 哎吔！ (*Ai-ya!*), 哎呀！ (*Ai-yaa!*) or 好痛呀！ (*Hou tung aa!*)
- **Second hit (more):** 哎吔好痛啊！ (*Ai-ya, hou tung aa!*), 哎呀我隻手呀！ (*Ai-yaa, ngo zek sau aa!*) or 痛死我啦！ (*Tung sei ngo laa!*)
- **Third hit (dramatic):** 哎吔吔吔！好痛呀！ (*Ai-ya-ya-ya! Hou tung aa!*), 救命呀！我隻手呀！ (*Gau meng aa! Ngo zek sau aa!*) or 哎呀呀呀！痛到飛起！ (*Ai-ya-ya-yaa! Tung dou fei hei!*). Dad flops over, stars spin round his head, and comic tears fly out. Then she wins!

A missed tap gets a cheeky 唔中！ (*M jung!*), 慢咗啦！ (*Maan zo laa!*) or 嘻嘻，捉唔到！ (*Hei hei, zuk m dou!*). Daddy picks a random line from the pool for that moment, and never says the same line twice in a row.

This is that game on a screen, for the days Dad is not around, or for showing Grandma.

## How to play

1. Press the big yellow **Play** button.
2. Watch Daddy's hand. It flips **palm up** (you will see a pink glowing palm) and back **palm down** again.
3. **Tap the hand while the palm is up!** It turns red, shakes, and Daddy reacts.
4. Three hits and you win. Press **Play again** to go round once more.

Tapping while the palm is down is harmless. Daddy just giggles ("唔中！", *mm jung*, "missed!"). He sometimes pretends to flip, then stops halfway. Nobody ever loses.

No reading is needed. The whole hand area is the tap target. On a keyboard, press **Space** or **Enter**.

Works on phones from 320px wide, in portrait and landscape, and on tablets and desktops.

## Daddy's voice

Each line is played in this order of preference:

1. **Daddy's own recording**, if a grown-up has made one (see below).
2. **The device's Cantonese text-to-speech voice** through the browser's Web Speech API. The game picks a `zh-HK` voice (or any `yue` Cantonese voice) first, then `zh-TW` / Traditional Chinese, then any other Chinese voice. Rate and pitch change with each hit so Dad sounds more and more dramatic.
3. If the device has no Chinese voice at all, it says the English-letter version ("Aiya!") instead.

The fun sound effects (slap, boing, whoosh, giggle, sparkle, fanfare) are made live with the Web Audio API. There are no audio files.

Sound only starts after the first tap on **Play**, because browsers do not allow it before that.

### Record Daddy's voice

Press and hold the small grey **gear** in the top corner for about a second (or press Enter on it with a keyboard). Under **Parent settings** you can **Record**, **Play**, **Re-record** and **Delete** a recording for each of the 13 lines, grouped by moment: first hit, second hit, third hit, missed and when she wins. Each line falls back to the built-in voice on its own, so you can record just the ones you like. Recordings are kept in the browser's IndexedDB on that device only. **Nothing is uploaded**, there is no backend, and there is no tracking. If the microphone is blocked or missing, a friendly message appears and the built-in voice is used.

Recordings are per browser and per device. Record on the phone or tablet your daughter will play on.

## Accessibility

- Big targets, bright high-contrast colours, no timing pressure, and no losing.
- Buttons have text labels. Dad's lines show as captions with a romanisation and an English meaning, and are announced to screen readers.
- **Calm mode** turns on automatically with the system's reduced-motion setting (and can be switched on in Parent settings): no 3D flip, shaking, confetti fall or teasing half-flips. The hand simply changes face.
- Keyboard: Space / Enter taps; every control has a visible focus ring.

## Limitations

- **Cantonese voice availability varies.** iOS and iPadOS usually include a Hong Kong Cantonese voice ("Sinji"). Android with Google text-to-speech usually has `yue-HK` or `zh-HK`. Windows and macOS have one if the language voice is installed. Many Linux and some Chrome desktop setups have no Chinese voice. Then the game falls back as described above. **Recording Daddy's own voice is the best fix, and nicer anyway.**
- Recording needs a secure page (https or localhost) and microphone permission.
- Safari may keep recordings for only about a week if the site is not used (its storage rules).

## Run it

You need [Node.js](https://nodejs.org/) 20 or newer.

```sh
npm install
npm run dev        # http://localhost:5173
npm run build      # type-check + production build into dist/
npm run preview    # serve the production build on http://localhost:4173
```

## Tests

[Playwright](https://playwright.dev/) smoke tests drive the real game in Chrome: it loads, Play starts, tapping while palm-down is harmless, the half-flip fake-out, three hits to the win screen and Play again, keyboard play, reduced motion, layouts from 320px up, and the parent recording flow (with a fake microphone, a denied one, and a missing one).

```sh
npm test                                   # builds, serves the build, runs everything
BASE_URL=https://example.com npx playwright test   # run against a deployed copy
SHOTS_DIR=./shots npx playwright test shots        # also save screenshots
```

The tests use the installed Google Chrome. Set `PW_CHANNEL=chromium` and run `npx playwright install chromium` to use Playwright's own browser.

### Test hook

Adding `?test=1` to the address makes timing fast and predictable (palm-down waits 150ms, palm-up stays up 8s, no random fake-outs) and exposes `window.__hdh` with the game and a log of the voice lines played. More options: `down=ms`, `up=ms`, `react=ms` (how long Daddy's reaction lasts), `fake=1` (always do a half-flip first). It is not shown anywhere in the game.

## How it is built

Vite + TypeScript, no framework, no runtime dependencies. The art is inline SVG.

| File | What it does |
| --- | --- |
| `src/game.ts` | Rules and timing (no DOM). Random palm-up window of 1.2 to 1.8 seconds that gets 10% shorter after each hit, plus a forgiving 0.25 second grace. |
| `src/lines.ts` | Daddy's Cantonese lines, grouped into pools, and the random picker that avoids repeats. |
| `src/art.ts` | Daddy's face (with a mood for every reaction) and the two-sided hand, as SVG. |
| `src/audio.ts` | Web Audio sound effects. |
| `src/voice.ts` | Picks the Cantonese voice, plays recordings or speech. |
| `src/recorder.ts`, `src/store.ts` | MediaRecorder and IndexedDB for Daddy's own voice. |
| `src/settings.ts` | The parent settings dialog. |
| `src/main.ts` | Wires the game to the screen. |

Deploys as a static site (Vercel). Pushes to `main` redeploy it.
