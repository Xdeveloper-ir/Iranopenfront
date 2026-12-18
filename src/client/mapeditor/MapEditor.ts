import { LitElement, css, html, nothing } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import { ClientEnv } from "../ClientEnv";
import { mapGameStart } from "../scenario/ScenarioStart";
import { T_IMPASSABLE, T_WATER, buildMapBundle, canvasWebp, landByte } from "./BuildMapBundle";

// Minesword Team — نقشه‌ساز آخرین مرز

type SavedMap = { id: string; name: string; w: number; h: number; terrain: Uint8Array; nations: { name: string; x: number; y: number }[]; updatedAt: number; thumb: string };
const DB = "akharinmarz-maps";
function idb(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore("maps", { keyPath: "id" });
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
async function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await idb();
  return new Promise((res, rej) => {
    const q = fn(db.transaction("maps", mode).objectStore("maps"));
    q.onsuccess = () => res(q.result);
    q.onerror = () => rej(q.error);
  });
}

const TOOLS = [
  { id: "water", icon: "🌊", name: "آب", byte: T_WATER },
  { id: "plain", icon: "🟩", name: "دشت", byte: landByte(5) },
  { id: "hill", icon: "🟫", name: "تپه", byte: landByte(15) },
  { id: "mount", icon: "⛰️", name: "کوه", byte: landByte(25) },
  { id: "block", icon: "⬛", name: "غیرقابل‌عبور", byte: T_IMPASSABLE },
  { id: "nation", icon: "🚩", name: "ملت", byte: -1 },
] as const;
const SIZES: [string, number, number][] = [["کوچک", 200, 120], ["متوسط", 400, 240], ["بزرگ", 600, 360]];
const NAMES = ["پارس", "آریانا", "سپهر", "سیمرغ", "البرز", "دماوند", "کاوه", "ماد", "پارت", "بلخ", "سغد", "خوارزم", "رستم", "آرش", "جمشید", "زال", "بهمن", "نیلوفر", "کیانا", "کوروش", "داریوش", "مانی", "بابک", "اردوان", "ناهید", "بهرام", "خزر", "ری", "نهاوند", "اکباتان", "فریدون", "سیاوش", "تهمورث", "شیروان", "مهرآباد", "فرزین", "کیمیا", "آذرگشسب", "مزدک", "میترا"];

function colorOf(b: number): number {
  if (b === T_WATER) return 0xff8f4f1f; // ABGR: #1f4f8f
  if (b === T_IMPASSABLE) return 0xff3c3c46;
  const e = b & 0x1f;
  if (e < 10) return 0xff5ab078;
  if (e < 20) return 0xff468f5d;
  return 0xff9a9a96;
}

@customElement("map-editor")
export class MapEditor extends LitElement {
  @property({ type: Boolean, reflect: true }) open = false;
  @state() private screen: "list" | "edit" = "list";
  @state() private maps: SavedMap[] = [];
  @state() private tool = "plain";
  @state() private brush = 6;
  @state() private busy = "";
  @state() private err = "";
  @state() private mapName = "My Map";
  @state() private sizeIdx = 1;
  @state() private nationCount = 0;
  private w = 400;
  private h = 240;
  private terrain = new Uint8Array(0);
  private nations: { name: string; x: number; y: number }[] = [];
  private curId = "";
  private img?: ImageData;
  private px?: Uint32Array;
  private drawing = false;
  private last: [number, number] | null = null;

  static styles = css`
    :host { position: fixed; inset: 0; z-index: 30010; display: none; direction: rtl; font-family: Vazirmatn, Tahoma, "Segoe UI", sans-serif; color: #eaf4ff; background: linear-gradient(160deg, #07142c, #02060d); overflow: auto; }
    :host([open]) { display: block; }
    * { box-sizing: border-box; }
    .top { position: sticky; top: 0; z-index: 3; display: flex; align-items: center; gap: 8px; padding: 10px 12px; background: #0b1a33f0; border-bottom: 1px solid #1d3f73; }
    .top h2 { margin: 0; flex: 1; font-size: 18px; color: #ffd84a; }
    button { font: inherit; cursor: pointer; color: #eaf4ff; background: #14335f; border: 1px solid #2f6fc8; border-radius: 10px; padding: 8px 12px; font-size: 14px; }
    button:hover { border-color: #7fb8ff; }
    button.p { background: linear-gradient(180deg, #ffe27a, #ffb21a); color: #3b2400; border-color: #fff1a8; font-weight: 800; }
    button.on { background: #ffc21a; color: #3b2400; border-color: #fff1a8; font-weight: 800; }
    button:disabled { opacity: .5; }
    .body { padding: 14px; max-width: 980px; margin: 0 auto; display: grid; gap: 14px; }
    .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(170px, 1fr)); gap: 10px; }
    .card { background: #0e2447; border: 1px solid #1d3f73; border-radius: 14px; padding: 8px; display: grid; gap: 6px; }
    .card img { width: 100%; height: 90px; object-fit: contain; background: #0a1a36; border-radius: 8px; image-rendering: pixelated; }
    .row { display: flex; gap: 6px; flex-wrap: wrap; }
    .row > button { flex: 1; }
    .box { background: #0e2447; border: 1px solid #1d3f73; border-radius: 14px; padding: 12px; display: grid; gap: 10px; }
    input[type=text] { font: inherit; color: #fff; background: #0a1a36; border: 1px solid #2f6fc8; border-radius: 10px; padding: 8px 10px; direction: ltr; text-align: left; }
    input[type=range] { accent-color: #ffc21a; width: 100%; }
    .tools { display: flex; gap: 6px; overflow-x: auto; padding-bottom: 4px; }
    .tools button { flex: 0 0 auto; min-width: 64px; display: grid; gap: 2px; justify-items: center; font-size: 12px; }
    .tools button span { font-size: 20px; }
    .cv { position: relative; width: 100%; max-height: 62vh; display: flex; justify-content: center; background: #0a1a36; border: 1px solid #1d3f73; border-radius: 12px; overflow: hidden; touch-action: none; }
    .cv canvas { max-width: 100%; max-height: 62vh; image-rendering: pixelated; cursor: crosshair; touch-action: none; }
    .cv canvas.ov { position: absolute; inset: 0; margin: auto; pointer-events: none; }
    .small { color: #8fb6e0; font-size: 12px; }
    .err { color: #ff8a8a; font-size: 13px; }
  `;

  connectedCallback() {
    super.connectedCallback();
    void this.refreshList();
  }
  updated(ch: Map<string, unknown>) {
    if (ch.has("open") && this.open) void this.refreshList();
  }

  private async refreshList() {
    try { this.maps = ((await run("readonly", (s) => s.getAll())) as SavedMap[]).sort((a, b) => b.updatedAt - a.updatedAt); } catch { this.maps = []; }
  }
  private close() { this.open = false; this.removeAttribute("open"); this.dispatchEvent(new CustomEvent("editor-close")); }

  // ---------- documents ----------
  private startNew() {
    const [, w, h] = SIZES[this.sizeIdx];
    this.w = w; this.h = h;
    this.terrain = new Uint8Array(w * h).fill(T_WATER);
    this.nations = [];
    this.curId = crypto.randomUUID();
    this.nationCount = 0;
    this.err = "";
    this.screen = "edit";
    void this.updateComplete.then(() => this.paintAll());
  }
  private edit(m: SavedMap) {
    this.w = m.w; this.h = m.h; this.terrain = Uint8Array.from(m.terrain);
    this.nations = m.nations.map((n) => ({ ...n }));
    this.curId = m.id; this.mapName = m.name; this.nationCount = this.nations.length; this.err = "";
    this.screen = "edit";
    void this.updateComplete.then(() => this.paintAll());
  }
  private async removeMap(m: SavedMap) {
    if (!confirm("این نقشه حذف شود؟")) return;
    await run("readwrite", (s) => s.delete(m.id));
    await this.refreshList();
  }
  private thumbURL(): string {
    const c = document.createElement("canvas");
    const sc = Math.min(1, 160 / this.w);
    c.width = Math.max(1, Math.round(this.w * sc)); c.height = Math.max(1, Math.round(this.h * sc));
    const cv = this.renderRoot.querySelector("canvas.main") as HTMLCanvasElement | null;
    if (cv) c.getContext("2d")!.drawImage(cv, 0, 0, c.width, c.height);
    return c.toDataURL("image/png");
  }
  private async save(): Promise<void> {
    const rec: SavedMap = { id: this.curId, name: this.mapName, w: this.w, h: this.h, terrain: this.terrain, nations: this.nations, updatedAt: Date.now(), thumb: this.thumbURL() };
    await run("readwrite", (s) => s.put(rec));
    await this.refreshList();
  }

  // ---------- painting ----------
  private paintAll() {
    const cv = this.renderRoot.querySelector("canvas.main") as HTMLCanvasElement | null;
    if (!cv) return;
    cv.width = this.w; cv.height = this.h;
    const ctx = cv.getContext("2d")!;
    this.img = ctx.createImageData(this.w, this.h);
    this.px = new Uint32Array(this.img.data.buffer);
    for (let i = 0; i < this.terrain.length; i++) this.px[i] = colorOf(this.terrain[i]);
    ctx.putImageData(this.img, 0, 0);
    this.drawNations();
  }
  private flush() {
    const cv = this.renderRoot.querySelector("canvas.main") as HTMLCanvasElement | null;
    if (cv && this.img) cv.getContext("2d")!.putImageData(this.img, 0, 0);
  }
  private drawNations() {
    const ov = this.renderRoot.querySelector("canvas.ov") as HTMLCanvasElement | null;
    if (!ov) return;
    ov.width = this.w; ov.height = this.h;
    const ctx = ov.getContext("2d")!;
    ctx.clearRect(0, 0, this.w, this.h);
    const r = Math.max(3, this.w / 90);
    for (const n of this.nations) {
      ctx.beginPath(); ctx.arc(n.x, n.y, r, 0, 7); ctx.fillStyle = "#ffc21a"; ctx.fill();
      ctx.lineWidth = Math.max(1, r / 3); ctx.strokeStyle = "#3b2400"; ctx.stroke();
    }
  }
  private pos(e: PointerEvent): [number, number] {
    const cv = e.currentTarget as HTMLCanvasElement;
    const rc = cv.getBoundingClientRect();
    return [Math.max(0, Math.min(this.w - 1, Math.floor(((e.clientX - rc.left) / rc.width) * this.w))), Math.max(0, Math.min(this.h - 1, Math.floor(((e.clientY - rc.top) / rc.height) * this.h)))];
  }
  private stamp(cx: number, cy: number, b: number) {
    const r = this.brush;
    for (let dy = -r; dy <= r; dy++) {
      const y = cy + dy; if (y < 0 || y >= this.h) continue;
      for (let dx = -r; dx <= r; dx++) {
        const x = cx + dx; if (x < 0 || x >= this.w || dx * dx + dy * dy > r * r) continue;
        const i = y * this.w + x; this.terrain[i] = b; this.px![i] = colorOf(b);
      }
    }
  }
  private line(a: [number, number], b: [number, number], byte: number) {
    const n = Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]), 1);
    const step = Math.max(1, Math.floor(this.brush / 2));
    for (let i = 0; i <= n; i += step) this.stamp(Math.round(a[0] + ((b[0] - a[0]) * i) / n), Math.round(a[1] + ((b[1] - a[1]) * i) / n), byte);
    this.stamp(b[0], b[1], byte);
  }
  private down(e: PointerEvent) {
    const t = TOOLS.find((x) => x.id === this.tool)!;
    const p = this.pos(e);
    if (t.id === "nation") { this.toggleNation(p); return; }
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    this.drawing = true; this.last = p;
    this.stamp(p[0], p[1], t.byte); this.flush();
  }
  private move(e: PointerEvent) {
    if (!this.drawing) return;
    const t = TOOLS.find((x) => x.id === this.tool)!; const p = this.pos(e);
    if (this.last) this.line(this.last, p, t.byte); this.last = p; this.flush();
  }
  private up() { this.drawing = false; this.last = null; }
  private toggleNation(p: [number, number]) {
    const near = this.nations.findIndex((n) => (n.x - p[0]) ** 2 + (n.y - p[1]) ** 2 <= Math.max(4, this.w / 60) ** 2);
    if (near >= 0) this.nations.splice(near, 1);
    else {
      if (this.terrain[p[1] * this.w + p[0]] === T_WATER || this.terrain[p[1] * this.w + p[0]] === T_IMPASSABLE) { this.err = "ملت را روی خشکی بگذار."; return; }
      if (this.nations.length >= 60) { this.err = "حداکثر ۶۰ ملت."; return; }
      this.err = "";
      this.nations.push({ name: NAMES[this.nations.length % NAMES.length], x: p[0], y: p[1] });
    }
    this.nationCount = this.nations.length; this.drawNations();
  }

  // ---------- generators ----------
  private randomIsland() {
    const seed = Math.random() * 1000, w = this.w, h = this.h;
    const hash = (x: number, y: number) => { const s = Math.sin(x * 127.1 + y * 311.7 + seed) * 43758.5453; return s - Math.floor(s); };
    const noise = (x: number, y: number) => { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi; const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1); const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; };
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const nx = x / w, ny = y / h;
      const f = noise(nx * 6, ny * 6) * 0.55 + noise(nx * 12, ny * 12) * 0.3 + noise(nx * 24, ny * 24) * 0.15;
      const d = Math.hypot(nx - 0.5, (ny - 0.5) * 1.3) * 1.25;
      const v = f - d * 0.55 + 0.12;
      const i = y * w + x;
      this.terrain[i] = v < 0.38 ? T_WATER : landByte(v < 0.5 ? 5 : v < 0.6 ? 15 : 26);
    }
    this.nations = [];
    for (let t = 0; t < 4000 && this.nations.length < 10; t++) {
      const x = Math.floor(Math.random() * w), y = Math.floor(Math.random() * h);
      const b = this.terrain[y * w + x];
      if (b !== T_WATER && b !== T_IMPASSABLE && this.nations.every((n) => (n.x - x) ** 2 + (n.y - y) ** 2 > (w / 9) ** 2)) this.nations.push({ name: NAMES[this.nations.length], x, y });
    }
    this.nationCount = this.nations.length;
    this.paintAll();
  }
  private clearAll() { if (!confirm("همه‌چیز پاک شود؟")) return; this.terrain.fill(T_WATER); this.nations = []; this.nationCount = 0; this.paintAll(); }

  // ---------- play ----------
  private async play() {
    this.err = "";
    if (!/^[a-zA-Z0-9\s().-]{1,29}$/.test(this.mapName)) { this.err = "نام نقشه باید انگلیسی باشد (حرف، عدد، فاصله، ‎().-‎) و حداکثر ۲۹ کاراکتر."; return; }
    if (!this.terrain.some((b) => b !== T_WATER && b !== T_IMPASSABLE)) { this.err = "نقشه خشکی ندارد. چیزی نقاشی کن."; return; }
    this.busy = "در حال ساخت نقشه…";
    try {
      await this.save();
      let nations = this.nations;
      if (nations.length === 0) {
        for (let t = 0; t < 5000 && nations.length < 6; t++) {
          const x = Math.floor(Math.random() * this.w), y = Math.floor(Math.random() * this.h), b = this.terrain[y * this.w + x];
          if (b !== T_WATER && b !== T_IMPASSABLE) nations = [...nations, { name: NAMES[nations.length], x, y }];
        }
      }
      const built = await buildMapBundle({ terrain: this.terrain, width: this.w, height: this.h, nations, displayName: this.mapName, gitCommit: ClientEnv.gitCommit() || "local", encodeWebp: canvasWebp });
      const ui = document.querySelector("username-input") as unknown as { resolvedName?: () => { name: string } } | null;
      const username = ui?.resolvedName?.().name ?? "بازیکن";
      const detail = await mapGameStart(built.bundle, built.id, { username, clanTag: null });
      this.close();
      this.dispatchEvent(new CustomEvent("join-lobby", { detail, bubbles: true, composed: true, cancelable: true }));
    } catch (e) {
      console.error("map editor play failed", e);
      this.err = "ساخت یا شروع نقشه ناموفق بود: " + String((e as Error)?.message ?? e).slice(0, 140);
    } finally {
      this.busy = "";
    }
  }

  // ---------- views ----------
  private list() {
    return html`
      <div class="top"><button @click=${() => this.close()}>✕</button><h2>🗺️ نقشه‌ساز</h2></div>
      <div class="body">
        <div class="box"><b>نقشه‌ی جدید</b>
          <div class="row">${SIZES.map(([n, w, h], i) => html`<button class="${this.sizeIdx === i ? "on" : ""}" @click=${() => (this.sizeIdx = i)}>${n} (${w}×${h})</button>`)}</div>
          <button class="p" @click=${() => this.startNew()}>✏️ شروع نقاشی</button>
        </div>
        <div class="box"><b>نقشه‌های من</b>
          ${this.maps.length === 0 ? html`<div class="small">هنوز نقشه‌ای نساخته‌ای.</div>` : html`<div class="grid">${this.maps.map((m) => html`<div class="card"><img src=${m.thumb} alt=""/><b>${m.name}</b><div class="small">${m.w}×${m.h}</div><div class="row"><button @click=${() => this.edit(m)}>ویرایش</button><button @click=${() => void this.removeMap(m)}>🗑️</button></div></div>`)}</div>`}
        </div>
      </div>`;
  }
  private edit_() {
    return html`
      <div class="top"><button @click=${() => { void this.save().then(() => (this.screen = "list")); }}>← ذخیره و برگشت</button><h2>✏️ ${this.mapName}</h2><button class="p" ?disabled=${this.busy !== ""} @click=${() => void this.play()}>▶ بازی</button></div>
      <div class="body">
        <div class="tools">${TOOLS.map((t) => html`<button class="${this.tool === t.id ? "on" : ""}" @click=${() => (this.tool = t.id)}><span>${t.icon}</span>${t.name}</button>`)}</div>
        <div class="box">
          <label class="small">اندازه‌ی قلم: ${this.brush}</label>
          <input type="range" min="1" max="30" .value=${String(this.brush)} @input=${(e: Event) => (this.brush = +(e.target as HTMLInputElement).value)} />
          <div class="row"><button @click=${() => this.randomIsland()}>🎲 تولید تصادفی</button><button @click=${() => this.clearAll()}>🧹 پاک‌سازی</button></div>
        </div>
        <div class="cv">
          <canvas class="main" @pointerdown=${(e: PointerEvent) => this.down(e)} @pointermove=${(e: PointerEvent) => this.move(e)} @pointerup=${() => this.up()} @pointercancel=${() => this.up()}></canvas>
          <canvas class="ov"></canvas>
        </div>
        <div class="box">
          <label class="small">نام نقشه (انگلیسی)</label>
          <input type="text" maxlength="29" .value=${this.mapName} @input=${(e: Event) => (this.mapName = (e.target as HTMLInputElement).value)} />
          <div class="small">🚩 ملت‌ها: ${this.nationCount} — ابزار «ملت» را انتخاب کن و روی خشکی بزن (دوباره بزنی حذف می‌شود). اگر هیچ ملتی نگذاری، خودکار ۶ ملت ساخته می‌شود.</div>
          ${this.err ? html`<div class="err">${this.err}</div>` : nothing}
          ${this.busy ? html`<div class="small">${this.busy}</div>` : nothing}
        </div>
      </div>`;
  }
  render() {
    if (!this.open) return nothing;
    return this.screen === "list" ? this.list() : this.edit_();
  }
}
