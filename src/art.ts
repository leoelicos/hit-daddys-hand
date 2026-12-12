/** All artwork is inline SVG, drawn in code. No images are downloaded. */

export type Mood = "smirk" | "ouch1" | "ouch2" | "ouch3" | "sore" | "sore2" | "giggle" | "dizzy";

export function starPoints(cx: number, cy: number, outer: number, inner: number): string {
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = (Math.PI / 5) * i - Math.PI / 2;
    pts.push((cx + Math.cos(a) * r).toFixed(1) + "," + (cy + Math.sin(a) * r).toFixed(1));
  }
  return pts.join(" ");
}

export function starSvg(className = "", fill = "#ffd23f"): string {
  return (
    '<svg class="' + className + '" viewBox="0 0 48 48" aria-hidden="true" focusable="false">' +
    '<polygon points="' + starPoints(24, 25, 21, 9) + '" fill="' + fill + '" stroke="#b86b00" stroke-width="3" stroke-linejoin="round"/></svg>'
  );
}

const OUTLINE = "#8a4b2a";

/** Shared hand silhouette (fingers up, thumb on the left), defined once and reused by both faces. */
export const handDefs = `
<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false">
  <defs>
    <g id="hand-shape">
      <rect x="72" y="82" width="36" height="150" rx="18"/>
      <rect x="110" y="58" width="36" height="174" rx="18"/>
      <rect x="148" y="76" width="36" height="156" rx="18"/>
      <rect x="186" y="116" width="36" height="116" rx="18"/>
      <rect x="68" y="170" width="156" height="142" rx="52"/>
      <rect x="30" y="200" width="40" height="112" rx="20" transform="rotate(-32 50 256)"/>
    </g>
  </defs>
</svg>`;

function sparkleAt(x: number, y: number, s: number, delay: number): string {
  return (
    '<polygon class="twinkle" style="animation-delay:' + delay + 's" points="' + starPoints(x, y, s, s * 0.35) + '" fill="#fff" stroke="#ffd23f" stroke-width="2" stroke-linejoin="round"/>'
  );
}

/** The hand: a two-sided card that rotates around the arm. Face 1 is the back of the hand, face 2 the palm. */
export function handHtml(): string {
  const nails = [
    [79, 88], [117, 64], [155, 82], [193, 122],
  ]
    .map(([x, y]) => '<rect x="' + x + '" y="' + y + '" width="22" height="24" rx="10" fill="#fff1e3" opacity=".9"/>')
    .join("");
  const knuckles = [72, 110, 148, 186]
    .map((x) => '<path d="M' + (x + 6) + ' 190 q12 -9 24 0" fill="none" stroke="#d99a6b" stroke-width="3.5" stroke-linecap="round"/>')
    .join("");
  // Little finger-joint creases on the palm side (tops of the four fingers: 82, 58, 76, 116).
  const joints = [72, 110, 148, 186]
    .map((x, i) => {
      const top = [82, 58, 76, 116][i];
      return [top + 46, top + 84]
        .filter((y) => y < 164)
        .map((y) => '<path d="M' + (x + 9) + " " + y + ' h18" stroke="#d99a6b" stroke-width="3.5" stroke-linecap="round" fill="none"/>')
        .join("");
    })
    .join("");
  const cuff =
    '<rect x="84" y="296" width="132" height="90" rx="18" fill="#3b82f6" stroke="' + OUTLINE + '" stroke-width="6"/>' +
    '<rect x="84" y="296" width="132" height="22" rx="10" fill="#fff" stroke="' + OUTLINE + '" stroke-width="6"/>';
  const outline = '<use href="#hand-shape" fill="' + OUTLINE + '" stroke="' + OUTLINE + '" stroke-width="14" stroke-linejoin="round"/>';

  const back =
    '<svg class="hand-face face-dorsal" viewBox="0 0 300 390" aria-hidden="true" focusable="false">' +
    outline +
    '<use class="skin" href="#hand-shape"/>' +
    '<path d="M76 150 q14 -10 28 0" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="6" stroke-linecap="round"/>' +
    nails + knuckles +
    '<ellipse cx="146" cy="246" rx="52" ry="46" fill="#fff" opacity=".18"/>' +
    cuff + "</svg>";

  const palm =
    '<svg class="hand-face face-palm" viewBox="0 0 300 390" aria-hidden="true" focusable="false">' +
    '<g transform="translate(300 0) scale(-1 1)">' +
    outline +
    '<use class="skin palm" href="#hand-shape"/>' +
    joints +
    '<circle class="palm-glow" cx="146" cy="246" r="46" fill="#ff7f8f" opacity=".5"/>' +
    '<path d="M86 214 Q140 244 212 206" fill="none" stroke="#d99a6b" stroke-width="4" stroke-linecap="round"/>' +
    '<path d="M84 246 Q130 268 206 248" fill="none" stroke="#d99a6b" stroke-width="4" stroke-linecap="round"/>' +
    '<path d="M104 262 Q96 292 128 306" fill="none" stroke="#d99a6b" stroke-width="4" stroke-linecap="round"/>' +
    cuff +
    "</g>" +
    sparkleAt(150, 232, 15, 0) + sparkleAt(100, 200, 9, 0.5) + sparkleAt(200, 270, 10, 1) +
    "</svg>";

  return '<div class="hand-flip" data-pose="down">' + back + palm + "</div>";
}

/** Daddy's face. Parts listed in data-m are shown only for those moods; see setMood() in main.ts. */
export function dadHtml(): string {
  const ink = "#2a1520";
  const part = (moods: string, inner: string, cls = "") => '<g data-m="' + moods + '" class="' + cls + '">' + inner + "</g>";

  const eyesOpen = part(
    "smirk sore sore2",
    '<ellipse cx="152" cy="196" rx="23" ry="27" fill="#fff" stroke="' + ink + '" stroke-width="5"/>' +
      '<ellipse cx="248" cy="196" rx="23" ry="27" fill="#fff" stroke="' + ink + '" stroke-width="5"/>' +
      '<circle class="pupil" cx="156" cy="206" r="12" fill="' + ink + '"/><circle cx="160" cy="201" r="4" fill="#fff"/>' +
      '<circle class="pupil" cx="252" cy="206" r="12" fill="' + ink + '"/><circle cx="256" cy="201" r="4" fill="#fff"/>',
  );
  const eyesWince = part(
    "ouch1 ouch2 ouch3",
    '<path d="M126 174 L174 196 L126 218 M274 174 L226 196 L274 218" fill="none" stroke="' + ink + '" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>',
  );
  const eyesLaugh = part(
    "giggle",
    '<path d="M126 206 Q152 168 178 206 M222 206 Q248 168 274 206" fill="none" stroke="' + ink + '" stroke-width="10" stroke-linecap="round"/>',
  );
  const spiral = (cx: number) =>
    '<g class="spin" style="transform-origin:' + cx + 'px 196px"><path d="M' + cx + " 196 a4 4 0 0 1 8 0 a8 8 0 0 1 -16 0 a12 12 0 0 1 24 0 a16 16 0 0 1 -32 0 a20 20 0 0 1 40 0" + '" fill="none" stroke="' + ink + '" stroke-width="5" stroke-linecap="round"/></g>';
  const eyesDizzy = part("dizzy", '<circle cx="152" cy="196" r="28" fill="#fff" stroke="' + ink + '" stroke-width="5"/><circle cx="248" cy="196" r="28" fill="#fff" stroke="' + ink + '" stroke-width="5"/>' + spiral(152) + spiral(248));

  const browsUp = part(
    "smirk giggle",
    '<path d="M116 156 Q146 130 182 150 M218 142 Q252 126 284 154" fill="none" stroke="' + ink + '" stroke-width="9" stroke-linecap="round"/>',
  );
  const browsWorry = part(
    "ouch1 ouch2 ouch3 sore sore2 dizzy",
    '<path d="M114 164 L180 140 M220 140 L286 164" fill="none" stroke="' + ink + '" stroke-width="9" stroke-linecap="round"/>',
  );

  const mouthSmirk = part(
    "smirk",
    '<path d="M156 264 Q204 296 252 252" fill="none" stroke="' + ink + '" stroke-width="9" stroke-linecap="round"/><path d="M250 244 l8 12" stroke="' + ink + '" stroke-width="6" stroke-linecap="round"/>',
  );
  const mouthO = part(
    "ouch1",
    '<ellipse cx="200" cy="278" rx="22" ry="28" fill="#7a1f2b" stroke="' + ink + '" stroke-width="6"/><ellipse cx="200" cy="292" rx="12" ry="9" fill="#ff7f8f"/>',
  );
  const mouthOpen = part(
    "ouch2 giggle",
    '<path d="M148 252 Q200 350 252 252 Z" fill="#7a1f2b" stroke="' + ink + '" stroke-width="6" stroke-linejoin="round"/><path d="M168 304 Q200 282 232 304 Q200 330 168 304 Z" fill="#ff7f8f"/>',
  );
  const mouthWail = part(
    "ouch3",
    '<path d="M138 304 Q200 220 262 304 Q200 276 138 304 Z" fill="#7a1f2b" stroke="' + ink + '" stroke-width="6" stroke-linejoin="round"/><path d="M168 296 Q200 274 232 296 Q200 286 168 296 Z" fill="#ff7f8f"/>',
  );
  const mouthSore = part(
    "sore sore2",
    '<path d="M156 276 q16 -14 32 0 t32 0 t32 -8" fill="none" stroke="' + ink + '" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>',
  );
  const mouthDizzy = part(
    "dizzy",
    '<path d="M150 262 Q200 320 250 262 Z" fill="#7a1f2b" stroke="' + ink + '" stroke-width="6" stroke-linejoin="round"/><ellipse cx="226" cy="296" rx="22" ry="14" fill="#ff7f8f" transform="rotate(18 226 296)"/>',
  );

  const sweat = part("ouch1 sore", '<path class="drip" d="M300 112 q-18 28 0 42 q18 -14 0 -42 Z" fill="#9fd8ff" stroke="#3b8fd0" stroke-width="4"/>');
  const tearsSmall = part(
    "ouch2 sore2 dizzy",
    '<path class="drip" d="M134 232 q-14 24 0 36 q14 -12 0 -36 Z" fill="#9fd8ff" stroke="#3b8fd0" stroke-width="4"/><path class="drip" style="animation-delay:.4s" d="M266 232 q-14 24 0 36 q14 -12 0 -36 Z" fill="#9fd8ff" stroke="#3b8fd0" stroke-width="4"/>',
  );
  const tearsStream = part(
    "ouch3",
    '<path class="spray" d="M122 214 Q70 220 44 290" fill="none" stroke="#7cc8ff" stroke-width="16" stroke-linecap="round"/><path class="spray" d="M278 214 Q330 220 356 290" fill="none" stroke="#7cc8ff" stroke-width="16" stroke-linecap="round"/>' +
      '<circle class="drip" cx="40" cy="306" r="9" fill="#9fd8ff"/><circle class="drip" style="animation-delay:.3s" cx="362" cy="308" r="9" fill="#9fd8ff"/>',
  );
  const dizzyStars = part(
    "ouch3 dizzy",
    '<g class="orbit">' + [0, 1, 2].map((i) => {
      const a = (i / 3) * Math.PI * 2;
      return '<polygon points="' + starPoints(200 + Math.cos(a) * 100, 52 + Math.sin(a) * 26, 22, 9) + '" fill="#ffd23f" stroke="#b86b00" stroke-width="3" stroke-linejoin="round"/>';
    }).join("") + "</g>",
  );

  return (
    '<svg class="dad-svg" viewBox="0 0 400 420" role="img" aria-label="Daddy\'s face" focusable="false">' +
    '<path d="M40 420 Q50 340 200 326 Q350 340 360 420 Z" fill="#3b82f6" stroke="' + OUTLINE + '" stroke-width="6" stroke-linejoin="round"/>' +
    '<path d="M164 330 L200 380 L236 330 Z" fill="#fff" stroke="' + OUTLINE + '" stroke-width="5" stroke-linejoin="round"/>' +
    '<rect x="166" y="276" width="68" height="64" rx="22" fill="#f4b98a" stroke="' + OUTLINE + '" stroke-width="6"/>' +
    '<circle cx="82" cy="206" r="25" fill="#ffd2a6" stroke="' + OUTLINE + '" stroke-width="6"/><circle cx="318" cy="206" r="25" fill="#ffd2a6" stroke="' + OUTLINE + '" stroke-width="6"/>' +
    '<ellipse cx="200" cy="194" rx="120" ry="132" fill="#ffd2a6" stroke="' + OUTLINE + '" stroke-width="6"/>' +
    '<ellipse class="flush" cx="200" cy="198" rx="118" ry="130" fill="#ff3b30"/>' +
    '<path d="M80 176 Q70 60 200 56 Q330 60 320 176 Q304 120 250 108 Q200 128 150 108 Q96 120 80 176 Z" fill="#2b2118" stroke="#1a130d" stroke-width="5" stroke-linejoin="round"/>' +
    '<circle cx="120" cy="250" r="24" fill="#ff8f9e" opacity=".55"/><circle cx="280" cy="250" r="24" fill="#ff8f9e" opacity=".55"/>' +
    eyesOpen + eyesWince + eyesLaugh + eyesDizzy + browsUp + browsWorry +
    mouthSmirk + mouthO + mouthOpen + mouthWail + mouthSore + mouthDizzy +
    sweat + tearsSmall + tearsStream + dizzyStars +
    "</svg>"
  );
}
