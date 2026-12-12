export type LineId = "hit1" | "hit2" | "hit3" | "miss" | "win";

export interface Line {
  id: LineId;
  /** Written Cantonese, spoken by the voice. */
  zh: string;
  /** Romanisation shown to hearing-Cantonese-learners and used as the English-voice fallback. */
  roman: string;
  /** English meaning for the on-screen caption and screen readers. */
  en: string;
  /** Where it is used, shown in the parent settings. */
  where: string;
  rate: number;
  pitch: number;
}

export const LINES: Record<LineId, Line> = {
  hit1: { id: "hit1", zh: "哎吔！", roman: "Aiya!", en: "Ouch!", where: "First hit", rate: 0.95, pitch: 0.85 },
  hit2: { id: "hit2", zh: "哎吔好痛啊！", roman: "Aiya, hou tung aa!", en: "Ouch, that really hurts!", where: "Second hit", rate: 1, pitch: 0.95 },
  hit3: { id: "hit3", zh: "哎吔吔吔！好痛呀！", roman: "Aiya-ya-ya! Hou tung aa!", en: "Owwww! That hurts so much!", where: "Third hit", rate: 1.1, pitch: 1.15 },
  miss: { id: "miss", zh: "唔中！", roman: "Mm jung!", en: "Missed!", where: "Tapping while the palm is down", rate: 1, pitch: 1.0 },
  win: { id: "win", zh: "好叻呀！", roman: "Hou lek aa!", en: "Well done!", where: "When she wins", rate: 1, pitch: 1.05 },
};

export const LINE_IDS = Object.keys(LINES) as LineId[];
