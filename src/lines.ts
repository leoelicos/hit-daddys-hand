export type LineId =
  | "hit1"
  | "hit1b"
  | "hit1c"
  | "hit2"
  | "hit2b"
  | "hit2c"
  | "hit3"
  | "hit3b"
  | "hit3c"
  | "miss"
  | "miss2"
  | "miss3"
  | "win";

/** The moment a line is said at. Each moment has a small pool of lines. */
export type GroupId = "hit1" | "hit2" | "hit3" | "miss" | "win";

export interface Line {
  id: LineId;
  group: GroupId;
  /** Written Cantonese, spoken by the voice. */
  zh: string;
  /** Romanisation shown to hearing-Cantonese-learners and used as the English-voice fallback. */
  roman: string;
  /** English meaning for the on-screen caption and screen readers. */
  en: string;
  rate: number;
  pitch: number;
}

export interface Group {
  id: GroupId;
  /** Heading in the parent settings. */
  title: string;
  lines: LineId[];
}

const line = (id: LineId, group: GroupId, zh: string, roman: string, en: string, rate: number, pitch: number): Line => ({
  id,
  group,
  zh,
  roman,
  en,
  rate,
  pitch,
});

export const LINES: Record<LineId, Line> = {
  // First hit: mild
  hit1: line("hit1", "hit1", "哎吔！", "Ai-ya!", "Ouch!", 0.95, 0.85),
  hit1b: line("hit1b", "hit1", "哎呀！", "Ai-yaa!", "Oh no!", 0.95, 0.9),
  hit1c: line("hit1c", "hit1", "好痛呀！", "Hou tung aa!", "That hurts!", 1, 0.9),
  // Second hit: more
  hit2: line("hit2", "hit2", "哎吔好痛啊！", "Ai-ya, hou tung aa!", "Ouch, that really hurts!", 1, 0.95),
  hit2b: line("hit2b", "hit2", "哎呀我隻手呀！", "Ai-yaa, ngo zek sau aa!", "Oh no, my hand!", 1, 1),
  hit2c: line("hit2c", "hit2", "痛死我啦！", "Tung sei ngo laa!", "It hurts so much!", 1.05, 1),
  // Third hit: dramatic
  hit3: line("hit3", "hit3", "哎吔吔吔！好痛呀！", "Ai-ya-ya-ya! Hou tung aa!", "Owwww! That hurts so much!", 1.1, 1.15),
  hit3b: line("hit3b", "hit3", "救命呀！我隻手呀！", "Gau meng aa! Ngo zek sau aa!", "Help! My hand!", 1.1, 1.2),
  hit3c: line("hit3c", "hit3", "哎呀呀呀！痛到飛起！", "Ai-ya-ya-yaa! Tung dou fei hei!", "Aiyah-yah-yah! It hurts like crazy!", 1.15, 1.2),
  // Missed
  miss: line("miss", "miss", "唔中！", "M jung!", "Missed!", 1, 1.0),
  miss2: line("miss2", "miss", "慢咗啦！", "Maan zo laa!", "Too slow!", 1, 1.05),
  miss3: line("miss3", "miss", "嘻嘻，捉唔到！", "Hei hei, zuk m dou!", "Hehe, you can't catch me!", 1.05, 1.1),
  // Won
  win: line("win", "win", "好叻呀！", "Hou lek aa!", "Well done!", 1, 1.05),
};

export const GROUPS: Group[] = [
  { id: "hit1", title: "First hit (mild)", lines: ["hit1", "hit1b", "hit1c"] },
  { id: "hit2", title: "Second hit (more)", lines: ["hit2", "hit2b", "hit2c"] },
  { id: "hit3", title: "Third hit (dramatic)", lines: ["hit3", "hit3b", "hit3c"] },
  { id: "miss", title: "Missed (palm was down)", lines: ["miss", "miss2", "miss3"] },
  { id: "win", title: "When she wins", lines: ["win"] },
];

export const LINE_IDS = Object.keys(LINES) as LineId[];

/** Picks a random line from a pool, never the one said last time in that pool. */
export class LinePicker {
  private last = new Map<GroupId, LineId>();

  private rand: () => number;
  constructor(rand: () => number = Math.random) {
    this.rand = rand;
  }

  pick(group: GroupId): LineId {
    const pool = GROUPS.find((g) => g.id === group)!.lines;
    const previous = this.last.get(group);
    const choices = pool.length > 1 ? pool.filter((id) => id !== previous) : pool;
    const id = choices[Math.min(choices.length - 1, Math.floor(this.rand() * choices.length))];
    this.last.set(group, id);
    return id;
  }
}
