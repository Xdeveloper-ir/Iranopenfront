// Minesword Team — آمار و موفقیت‌های محلی (فقط روی همین دستگاه، بدون سرور)

const KEY = "ui.stats.v1";

export type GameResult = {
  id: string;
  ts: number;
  map: string;
  difficulty: string;
  durationSec: number;
  won: boolean;
};

export function loadResults(): GameResult[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(v) ? (v as GameResult[]) : [];
  } catch {
    return [];
  }
}

export function clearResults(): void {
  try { localStorage.removeItem(KEY); } catch { /* ignore */ }
}

/** Called once per finished/left singleplayer game with LocalServer's record. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function recordLocalGame(record: any, clientID: string | undefined): void {
  try {
    const info = record?.info;
    if (!info?.gameID) return;
    const list = loadResults();
    if (list.some((r) => r.id === info.gameID)) return;
    const w = info.winner as unknown;
    let won = false;
    if (Array.isArray(w) && clientID) won = w.includes(clientID);
    const start = Number(info.start ?? 0), end = Number(info.end ?? 0);
    let durationSec = Number(info.duration ?? 0);
    if (!durationSec && end > start) durationSec = (end - start) / 1000;
    if (durationSec > 86400 * 2) durationSec /= 1000; // ms → s
    // بازی‌هایی که تقریباً همان لحظه ترک شدند را نشمار
    if (durationSec < 20) return;
    list.push({
      id: String(info.gameID),
      ts: Date.now(),
      map: String(info.config?.gameMap ?? "?"),
      difficulty: String(info.config?.difficulty ?? "?"),
      durationSec: Math.round(durationSec),
      won,
    });
    localStorage.setItem(KEY, JSON.stringify(list.slice(-500)));
  } catch (e) {
    console.warn("stats: failed", e);
  }
}

export type Summary = {
  games: number; wins: number; losses: number; winRate: number;
  totalSec: number; longestSec: number; maps: number; bestStreak: number;
};

export function summarize(r: GameResult[]): Summary {
  const wins = r.filter((x) => x.won).length;
  let streak = 0, best = 0;
  for (const x of r) { streak = x.won ? streak + 1 : 0; best = Math.max(best, streak); }
  return {
    games: r.length, wins, losses: r.length - wins,
    winRate: r.length ? Math.round((wins / r.length) * 100) : 0,
    totalSec: r.reduce((a, x) => a + x.durationSec, 0),
    longestSec: r.reduce((a, x) => Math.max(a, x.durationSec), 0),
    maps: new Set(r.map((x) => x.map)).size,
    bestStreak: best,
  };
}

export type Achievement = { id: string; icon: string; name: string; desc: string; goal: number; value: (r: GameResult[], s: Summary) => number };
const hard = (d: string) => /hard|impossible/i.test(d);
export const ACHIEVEMENTS: Achievement[] = [
  { id: "first", icon: "🏆", name: "اولین پیروزی", desc: "یک بازی را ببر", goal: 1, value: (_r, s) => s.wins },
  { id: "w5", icon: "⚔️", name: "فاتح مبتدی", desc: "۵ بازی را ببر", goal: 5, value: (_r, s) => s.wins },
  { id: "w25", icon: "👑", name: "فرمانده بزرگ", desc: "۲۵ بازی را ببر", goal: 25, value: (_r, s) => s.wins },
  { id: "g10", icon: "🎮", name: "پایدار", desc: "۱۰ بازی انجام بده", goal: 10, value: (_r, s) => s.games },
  { id: "g50", icon: "🔥", name: "کهنه‌کار", desc: "۵۰ بازی انجام بده", goal: 50, value: (_r, s) => s.games },
  { id: "world", icon: "🌍", name: "فتح جهان", desc: "روی مپ «جهان» پیروز شو", goal: 1, value: (r) => r.filter((x) => x.won && /^world$/i.test(x.map)).length },
  { id: "hard", icon: "💀", name: "سخت‌کوش", desc: "در سختی «سخت» یا بالاتر پیروز شو", goal: 1, value: (r) => r.filter((x) => x.won && hard(x.difficulty)).length },
  { id: "fast", icon: "⚡", name: "برق‌آسا", desc: "در کمتر از ۱۰ دقیقه پیروز شو", goal: 1, value: (r) => r.filter((x) => x.won && x.durationSec < 600).length },
  { id: "marathon", icon: "⏳", name: "ماراتن", desc: "یک بازی بیش از ۶۰ دقیقه", goal: 1, value: (r) => r.filter((x) => x.durationSec >= 3600).length },
  { id: "maps5", icon: "🗺️", name: "جهان‌گرد", desc: "روی ۵ مپ مختلف بازی کن", goal: 5, value: (_r, s) => s.maps },
  { id: "maps15", icon: "🧭", name: "کاشف", desc: "روی ۱۵ مپ مختلف بازی کن", goal: 15, value: (_r, s) => s.maps },
  { id: "streak3", icon: "🚀", name: "سه‌تایی", desc: "۳ پیروزی پشت‌سرهم", goal: 3, value: (_r, s) => s.bestStreak },
  { id: "hours10", icon: "🕐", name: "ده ساعت", desc: "جمعاً ۱۰ ساعت بازی کن", goal: 36000, value: (_r, s) => s.totalSec },
];

export function fmtDuration(sec: number): string {
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60);
  const fa = (n: number) => String(n).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[+d]);
  return h > 0 ? `${fa(h)} ساعت و ${fa(m)} دقیقه` : `${fa(m)} دقیقه`;
}
