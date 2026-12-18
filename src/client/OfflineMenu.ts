import { assetUrl } from "@openfront/shared/AssetUrls";
import { LitElement, css, html, nothing } from "lit";
import { customElement, state } from "lit/decorators.js";
import { OFFLINE } from "./Offline";
import { ACHIEVEMENTS, clearResults, fmtDuration, loadResults, summarize } from "./LocalStats";
import "./mapeditor/MapEditor";
import { RES_SCALE_KEY, resScale } from "./render/gl/utils/Dpr";
import { UserSettings } from "./UserSettings";
import { validateUsername } from "./validations/username";

// Minesword Team — «آخرین مرز»: منوی اصلی فارسی + پنل تنظیمات (گرافیک چندسطحی، صدا، نمایش)

type Level = { id: string; icon: string; name: string; desc: string; o: Record<string, unknown> };
const LEVELS: Level[] = [
  { id: "low", icon: "🔋", name: "اقتصادی", desc: "برای تبلت و سیستم‌های ضعیف. بدون جلوه‌های ویژه و ظاهرهای اضافه؛ سریع‌ترین حالت.",
    o: { classicBotColors: true, passEnabled: { fx: false, fallout: false }, smallPlayerGlow: { strength: 0 }, cosmetics: { showFrom: "none" } } },
  { id: "medium", icon: "⚖️", name: "متوسط", desc: "تعادل سرعت و زیبایی. جلوه‌های اصلی روشن، بدون غبار هسته‌ای.",
    o: { classicBotColors: true, passEnabled: { fx: true, fallout: false }, smallPlayerGlow: { strength: 0.4 }, cosmetics: { showFrom: "self" } } },
  { id: "high", icon: "✨", name: "بالا", desc: "همه‌ی جلوه‌ها و درخشش قلمروها. پیشنهادی برای دستگاه‌های معمولی.",
    o: { classicBotColors: true, passEnabled: { fx: true, fallout: true }, smallPlayerGlow: { strength: 0.7 }, cosmetics: { showFrom: "everyone" } } },
  { id: "ultra", icon: "🚀", name: "فوق‌العاده", desc: "بیشترین زیبایی و درخشش. فقط برای دستگاه‌های قوی.",
    o: { classicBotColors: true, passEnabled: { fx: true, fallout: true }, smallPlayerGlow: { strength: 1 }, cosmetics: { showFrom: "everyone" } } },
];
const LEVEL_KEY = "ui.graphicsLevel";
const RES: [string, number, string][] = [["خیلی کم", 0.5, "۵۰٪ · سریع‌ترین"], ["کم", 0.75, "۷۵٪"], ["استاندارد", 1, "۱۰۰٪ · پیشنهادی"], ["بالا", 1.5, "۱۵۰٪ · واضح‌تر"]];
const FPS_KEY = "ui.fps";
const SCALES: [string, number | null][] = [["خودکار", null], ["کوچک", 0.85], ["متوسط", 1], ["بزرگ", 1.2]];

@customElement("offline-menu")
export class OfflineMenu extends LitElement {
  @state() private visible = true;
  @state() private inGame = false;
  @state() private original = false;
  @state() private panel: "" | "settings" | "about" | "stats" = "";
  @state() private tick = 0;
  @state() private fps = 0;
  @state() private nameErr = "";
  @state() private editorOpen = false;
  private fpsRaf = 0;
  private mo?: MutationObserver;
  private us = new UserSettings();

  static styles = css`
    :host { position: fixed; inset: 0; z-index: 30000; display: block; pointer-events: none; direction: rtl;
      font-family: Vazirmatn, Tahoma, "Segoe UI", sans-serif; color: #eaf4ff; }
    * { box-sizing: border-box; }
    .bg { pointer-events: auto; position: fixed; inset: 0; overflow: auto; background:
      radial-gradient(ellipse at 20% 0%, #1a4f9c55 0, transparent 55%),
      radial-gradient(ellipse at 90% 100%, #7a1fa255 0, transparent 50%),
      linear-gradient(160deg, #07142c 0%, #040b18 60%, #02060d 100%); }
    .grid { position: absolute; inset: 0; opacity: .35; background-image:
      linear-gradient(#2a6bd422 1px, transparent 1px), linear-gradient(90deg, #2a6bd422 1px, transparent 1px);
      background-size: 46px 46px; animation: drift 24s linear infinite; mask-image: radial-gradient(circle at 50% 40%, #000 0, transparent 75%); }
    @keyframes drift { to { background-position: 46px 46px; } }
    .blob { position: absolute; border-radius: 50%; filter: blur(60px); opacity: .5; animation: float 14s ease-in-out infinite alternate; }
    .b1 { width: 280px; height: 280px; background: #e6252b; top: -60px; right: -40px; }
    .b2 { width: 320px; height: 320px; background: #1e6bff; bottom: -80px; left: -60px; animation-delay: -5s; }
    .b3 { width: 220px; height: 220px; background: #22c55e; top: 45%; left: 10%; opacity: .28; animation-delay: -9s; }
    .b4 { width: 200px; height: 200px; background: #ffc21a; top: 15%; left: 55%; opacity: .22; animation-delay: -3s; }
    @keyframes float { from { transform: translate(0, 0) scale(1); } to { transform: translate(40px, -30px) scale(1.15); } }
    .wrap { position: relative; min-height: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 14px; padding: 22px 16px 30px; }
    .logo { width: min(52vw, 300px, 42vh); aspect-ratio: 1; filter: drop-shadow(0 10px 36px #ffc21a55) drop-shadow(0 0 18px #1e6bff77); animation: pop 4s ease-in-out infinite; }
    @keyframes pop { 0%, 100% { transform: translateY(0) scale(1); } 50% { transform: translateY(-6px) scale(1.025); } }
    .tag { color: #9fc4ee; font-size: clamp(13px, 2.4vw, 16px); text-align: center; margin-top: -4px; }
    .menu { display: grid; gap: 11px; width: min(92vw, 430px); margin-top: 6px; }
    .btn { position: relative; font: inherit; font-weight: 800; font-size: 17px; color: #eaf4ff; text-align: center; cursor: pointer;
      background: linear-gradient(180deg, #14335f, #0b2040); border: 1px solid #2f6fc8; border-radius: 16px; padding: 14px 16px;
      transition: transform .12s, box-shadow .2s, border-color .2s; overflow: hidden; }
    .btn:hover, .btn:focus-visible { transform: translateY(-2px); box-shadow: 0 8px 24px #1e6bff55; border-color: #7fb8ff; outline: none; }
    .btn:active { transform: scale(.98); }
    .btn.primary { font-size: 22px; padding: 18px; color: #3b2400; border-color: #fff1a8;
      background: linear-gradient(180deg, #ffe27a, #ffb21a 55%, #e68a00); box-shadow: 0 6px 26px #ffb21a55; }
    .btn.primary:hover { box-shadow: 0 10px 34px #ffb21a99; }
    .btn.primary::after { content: ""; position: absolute; inset: 0; background: linear-gradient(110deg, transparent 35%, #fff9 50%, transparent 65%); transform: translateX(120%); animation: shine 3.6s ease-in-out infinite; }
    @keyframes shine { 0%, 55% { transform: translateX(120%); } 100% { transform: translateX(-120%); } }
    .row { display: grid; grid-template-columns: 1fr 1fr; gap: 11px; }
    .foot { margin-top: 8px; color: #6f95c0; font-size: 12px; text-align: center; line-height: 1.9; }
    .back { pointer-events: auto; position: fixed; left: 10px; bottom: 10px; z-index: 30001; padding: 8px 12px; font-size: 13px; }
    .modal { pointer-events: auto; position: fixed; inset: 0; background: #000b; backdrop-filter: blur(4px); display: flex; align-items: center; justify-content: center; padding: 12px; z-index: 2; }
    .sheet { width: min(96vw, 640px); max-height: 92vh; overflow: auto; background: linear-gradient(180deg, #0d1f3c, #081428); border: 1px solid #2f6fc8; border-radius: 20px; box-shadow: 0 20px 60px #000a; }
    .head { position: sticky; top: 0; z-index: 1; display: flex; align-items: center; justify-content: space-between; padding: 14px 18px; background: #0b1a33ee; backdrop-filter: blur(8px); border-bottom: 1px solid #1d3f73; }
    .head h2 { margin: 0; font-size: 20px; color: #ffd84a; }
    .x { font: inherit; cursor: pointer; color: #eaf4ff; background: #14335f; border: 1px solid #2f6fc8; border-radius: 10px; width: 36px; height: 36px; font-size: 18px; }
    .body { padding: 14px 18px 20px; display: grid; gap: 18px; }
    .sec h3 { margin: 0 0 8px; font-size: 15px; color: #7fb8ff; }
    .levels { display: grid; grid-template-columns: repeat(auto-fit, minmax(135px, 1fr)); gap: 9px; }
    .lv { font: inherit; text-align: right; cursor: pointer; color: #eaf4ff; background: #0e2447; border: 2px solid #1d3f73; border-radius: 14px; padding: 10px; transition: all .15s; }
    .lv:hover { border-color: #5aa0ff; }
    .lv.on { border-color: #ffc21a; background: linear-gradient(180deg, #2a2a12, #1a1a0c); box-shadow: 0 0 16px #ffc21a44; }
    .lv b { display: block; font-size: 15px; margin-bottom: 3px; }
    .lv span { font-size: 11px; color: #9fc4ee; line-height: 1.7; display: block; }
    .set { display: flex; align-items: center; justify-content: space-between; gap: 12px; background: #0e2447; border: 1px solid #1d3f73; border-radius: 12px; padding: 10px 12px; font-size: 14px; }
    .set + .set { margin-top: 8px; }
    .set input[type=range] { flex: 1; max-width: 55%; accent-color: #ffc21a; }
    .sw { position: relative; width: 48px; height: 26px; flex: none; cursor: pointer; background: #23324d; border: 0; border-radius: 99px; transition: background .2s; }
    .sw::after { content: ""; position: absolute; top: 3px; right: 3px; width: 20px; height: 20px; border-radius: 50%; background: #fff; transition: transform .2s; }
    .sw.on { background: #22c55e; }
    .sw.on::after { transform: translateX(-22px); }
    .seg { display: flex; gap: 6px; flex-wrap: wrap; }
    .seg button { font: inherit; font-size: 13px; cursor: pointer; color: #eaf4ff; background: #14335f; border: 1px solid #2f6fc8; border-radius: 9px; padding: 6px 11px; }
    .seg button.on { background: #ffc21a; color: #3b2400; border-color: #fff1a8; font-weight: 800; }
    .card { padding: 4px 18px 20px; line-height: 2; font-size: 14px; }
    .fpsb { position: fixed; top: 8px; left: 8px; z-index: 30002; pointer-events: none; font: 700 13px/1 monospace; color: #7dff9a; background: #000a; border: 1px solid #1f6a35; border-radius: 8px; padding: 5px 9px; direction: ltr; }
    .name { flex: 1; font: inherit; font-size: 15px; color: #fff; background: #0a1a36; border: 1px solid #2f6fc8; border-radius: 10px; padding: 9px 12px; direction: rtl; outline: none; }
    .name:focus { border-color: #ffc21a; }
    .cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(96px, 1fr)); gap: 8px; }
    .st { background: #0e2447; border: 1px solid #1d3f73; border-radius: 12px; padding: 10px; text-align: center; }
    .st b { display: block; font-size: 22px; color: #ffd84a; }
    .st span { font-size: 11px; color: #9fc4ee; }
    .ach { display: grid; grid-template-columns: repeat(auto-fit, minmax(230px, 1fr)); gap: 9px; }
    .a { display: flex; gap: 10px; align-items: center; background: #0e2447; border: 1px solid #1d3f73; border-radius: 12px; padding: 9px; opacity: .6; }
    .a.ok { opacity: 1; border-color: #ffc21a; background: linear-gradient(180deg, #2a2a12, #1a1a0c); }
    .ai { font-size: 28px; filter: grayscale(1); } .a.ok .ai { filter: none; }
    .at { flex: 1; min-width: 0; } .at b { display: block; font-size: 14px; } .at span { font-size: 11px; color: #9fc4ee; }
    .pb { height: 5px; background: #12263d; border-radius: 4px; margin-top: 5px; overflow: hidden; } .pb i { display: block; height: 100%; background: #ffc21a; }
    .small { color: #8fb6e0; font-size: 12px; }
    .link { font: inherit; width: 100%; cursor: pointer; color: #eaf4ff; background: #14335f; border: 1px dashed #2f6fc8; border-radius: 12px; padding: 11px; font-size: 14px; }
    .link:hover { border-style: solid; }
    @media (prefers-reduced-motion: reduce) { * { animation: none !important; } }
  `;

  connectedCallback() {
    super.connectedCallback();
    const sync = () => {
      const c = `${document.documentElement.className} ${document.body.className}`;
      this.inGame = /\bin-game\b/.test(c);
      this.original = document.documentElement.classList.contains("show-original");
      this.visible = !/\b(page-open|in-game)\b/.test(c) && !this.original;
    };
    sync();
    try { if (!localStorage.getItem(LEVEL_KEY)) this.setLevel(LEVELS[2]); } catch { /* ignore */ }
    if (this.fpsOn()) this.startFps();
    this.mo = new MutationObserver(sync);
    this.mo.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    this.mo.observe(document.body, { attributes: true, attributeFilter: ["class"] });
  }
  disconnectedCallback() {
    cancelAnimationFrame(this.fpsRaf);
    this.mo?.disconnect();
    super.disconnectedCallback();
  }

  private fpsOn(): boolean { try { return localStorage.getItem(FPS_KEY) === "1"; } catch { return false; } }
  private setFps(on: boolean) {
    try { localStorage.setItem(FPS_KEY, on ? "1" : "0"); } catch { /* ignore */ }
    if (on) this.startFps(); else { cancelAnimationFrame(this.fpsRaf); this.fps = 0; }
    this.refresh();
  }
  private startFps() {
    cancelAnimationFrame(this.fpsRaf);
    let frames = 0, last = performance.now();
    const loop = (t: number) => {
      frames++;
      if (t - last >= 500) { this.fps = Math.round((frames * 1000) / (t - last)); frames = 0; last = t; }
      this.fpsRaf = requestAnimationFrame(loop);
    };
    this.fpsRaf = requestAnimationFrame(loop);
  }
  private setRes(v: number) {
    try { localStorage.setItem(RES_SCALE_KEY, String(v)); } catch { /* ignore */ }
    window.dispatchEvent(new Event("resize"));
    this.refresh();
  }

  private playerName(): string {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const el = document.querySelector("username-input") as any;
    try { const v = el?.getUsername?.(); if (v) return String(v); } catch { /* ignore */ }
    try { return localStorage.getItem("username") ?? ""; } catch { return ""; }
  }
  private setName(raw: string) {
    const v = raw.replace(/[[\]]/g, "").trim();
    const r = validateUsername(v);
    this.nameErr = r.isValid ? "" : (r.error ?? "نام معتبر نیست");
    if (!r.isValid) return;
    try { localStorage.setItem("username", v); localStorage.setItem("usernameIsGenerated", "false"); } catch { /* ignore */ }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const el = document.querySelector("username-input") as any;
    if (el) { el.baseUsername = v; el.usernameIsGenerated = false; try { el.validateAndStore?.(); } catch { /* ignore */ } }
  }

  private go(modal: string) { location.hash = `#modal=${modal}`; }
  private refresh() { this.tick++; }

  private level(): string { try { return localStorage.getItem(LEVEL_KEY) || "high"; } catch { return "high"; } }
  private setLevel(l: Level) {
    try { localStorage.setItem(LEVEL_KEY, l.id); } catch { /* ignore */ }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    this.us.setGraphicsOverrides(l.o as any);
    this.refresh();
  }

  private vol(c: "master" | "music" | "effects") {
    return html`<input type="range" min="0" max="100" .value=${String(Math.round(this.us.audioVolume(c) * 100))}
      @input=${(e: Event) => { this.us.setAudioVolume(c, +(e.target as HTMLInputElement).value / 100); this.refresh(); }} />
      <span class="small">${Math.round(this.us.audioVolume(c) * 100)}٪</span>`;
  }
  private toggle(on: boolean, fn: () => void) {
    return html`<button class="sw ${on ? "on" : ""}" aria-pressed=${on} @click=${() => { fn(); this.refresh(); }}></button>`;
  }

  private settings() {
    const lv = this.level();
    const rm = this.us.reduceMotion();
    const hs = this.us.hudScale();
    return html`<div class="modal" @click=${() => (this.panel = "")}>
      <div class="sheet" @click=${(e: Event) => e.stopPropagation()}>
        <div class="head"><h2>⚙️ تنظیمات</h2><button class="x" @click=${() => (this.panel = "")}>✕</button></div>
        <div class="body">
          <div class="sec"><h3>👤 نام بازیکن</h3>
            <div class="set"><input class="name" type="text" maxlength="27" placeholder="نام خود را بنویسید" .value=${this.playerName()} @input=${(e: Event) => this.setName((e.target as HTMLInputElement).value)} /></div>
            ${this.nameErr ? html`<div class="small" style="color:#ff8a8a;margin-top:6px">${this.nameErr}</div>` : nothing}
          </div>
          <div class="sec"><h3>🎨 کیفیت گرافیک</h3>
            <div class="levels">${LEVELS.map((l) => html`<button class="lv ${lv === l.id ? "on" : ""}" @click=${() => this.setLevel(l)}><b>${l.icon} ${l.name}</b><span>${l.desc}</span></button>`)}</div>
          </div>
          <div class="sec"><h3>📐 رزولوشن رندر</h3>
            <div class="levels">${RES.map(([n, v, d]) => html`<button class="lv ${resScale() === v ? "on" : ""}" @click=${() => this.setRes(v)}><b>${n}</b><span>${d}</span></button>`)}</div>
            <div class="small" style="margin-top:6px">رزولوشن کمتر یعنی سرعت بیشتر روی دستگاه‌های ضعیف. از شروع بازی بعدی اعمال می‌شود.</div>
          </div>
          <div class="sec"><h3>🔊 صدا</h3>
            <div class="set"><span>صدای کلی</span>${this.vol("master")}</div>
            <div class="set"><span>موسیقی</span>${this.vol("music")}</div>
            <div class="set"><span>جلوه‌های صوتی</span>${this.vol("effects")}</div>
          </div>
          <div class="sec"><h3>🖥️ نمایش</h3>
            <div class="set"><span>اندازه‌ی رابط</span><div class="seg">${SCALES.map(([n, v]) => html`<button class="${hs === v ? "on" : ""}" @click=${() => { this.us.setHudScale(v); this.refresh(); }}>${n}</button>`)}</div></div>
            <div class="set"><span>کاهش حرکت و انیمیشن</span>${this.toggle(rm === true, () => this.us.setReduceMotion(rm === true ? false : true))}</div>
            <div class="set"><span>قاب هشدار حمله</span>${this.toggle(this.us.alertFrame(), () => this.us.toggleAlertFrame())}</div>
            <div class="set"><span>ایموجی‌ها</span>${this.toggle(this.us.emojis(), () => this.us.toggleEmojis())}</div>
            <div class="set"><span>نمایش FPS (سرعت بازی)</span>${this.toggle(this.fpsOn(), () => this.setFps(!this.fpsOn()))}</div>
          </div>
          <div class="sec"><h3>🧰 بیشتر</h3>
            <div style="display:grid;gap:8px">
              <button class="link" @click=${() => { this.panel = ""; this.go("settings"); }}>⌨️ تنظیمات پیشرفته و کلیدها</button>
              <button class="link" @click=${() => { this.panel = ""; this.go("language"); }}>🌐 زبان</button>
              <button class="link" @click=${() => { this.panel = ""; this.go("help"); }}>❓ راهنمای بازی</button>
            </div>
          </div>
        </div>
      </div></div>`;
  }

  private stats() {
    const r = loadResults();
    const sm = summarize(r);
    const fa = (n: number | string) => String(n).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[+d]);
    const done = ACHIEVEMENTS.filter((a) => a.value(r, sm) >= a.goal).length;
    const last = r.slice(-6).reverse();
    return html`<div class="modal" @click=${() => (this.panel = "")}>
      <div class="sheet" @click=${(e: Event) => e.stopPropagation()}>
        <div class="head"><h2>📊 آمار و موفقیت‌ها</h2><button class="x" @click=${() => (this.panel = "")}>✕</button></div>
        <div class="body">
          <div class="cards">
            <div class="st"><b>${fa(sm.games)}</b><span>بازی</span></div>
            <div class="st"><b>${fa(sm.wins)}</b><span>برد</span></div>
            <div class="st"><b>${fa(sm.losses)}</b><span>باخت</span></div>
            <div class="st"><b>${fa(sm.winRate)}٪</b><span>درصد برد</span></div>
            <div class="st"><b>${fa(sm.bestStreak)}</b><span>بهترین برد پیاپی</span></div>
            <div class="st"><b>${fa(sm.maps)}</b><span>مپ‌های بازی‌شده</span></div>
          </div>
          <div class="small">مجموع زمان بازی: ${fmtDuration(sm.totalSec)} · طولانی‌ترین بازی: ${fmtDuration(sm.longestSec)}</div>
          <div class="sec"><h3>🏅 موفقیت‌ها (${fa(done)} از ${fa(ACHIEVEMENTS.length)})</h3>
            <div class="ach">${ACHIEVEMENTS.map((a) => {
              const v = Math.min(a.value(r, sm), a.goal), ok = v >= a.goal;
              return html`<div class="a ${ok ? "ok" : ""}"><div class="ai">${a.icon}</div><div class="at"><b>${a.name}</b><span>${a.desc}</span><div class="pb"><i style="width:${(v / a.goal) * 100}%"></i></div></div></div>`;
            })}</div>
          </div>
          ${last.length ? html`<div class="sec"><h3>🕘 آخرین بازی‌ها</h3>${last.map((g) => html`<div class="set"><span>${g.won ? "🏆" : "💀"} ${g.map}</span><span class="small">${fmtDuration(g.durationSec)}</span></div>`)}</div>` : html`<div class="small">هنوز بازی ثبت نشده. اولین بازی‌ات را انجام بده!</div>`}
          <button class="link" @click=${() => { if (confirm("همه‌ی آمار پاک شود؟")) { clearResults(); this.refresh(); } }}>🗑️ پاک کردن آمار</button>
        </div>
      </div></div>`;
  }

  private about() {
    return html`<div class="modal" @click=${() => (this.panel = "")}>
      <div class="sheet" @click=${(e: Event) => e.stopPropagation()}>
        <div class="head"><h2>ℹ️ درباره ما</h2><button class="x" @click=${() => (this.panel = "")}>✕</button></div>
        <div class="card">
          <p>«آخرین مرز» یک بازی استراتژی تسخیر سرزمین است که توسط <b>Minesword Team</b> ساخته و فارسی‌سازی شده است.</p>
          <p class="small">بر پایه‌ی پروژه‌ی متن‌باز OpenFront (مجوز AGPL-3.0 و CC BY-SA 4.0).</p>
        </div>
      </div></div>`;
  }

  render() {
    void this.tick;
    const badge = this.fpsOn() ? html`<div class="fpsb">FPS ${this.fps}</div>` : nothing;
    return html`${badge}${this.body_()}<map-editor ?open=${this.editorOpen} @editor-close=${() => (this.editorOpen = false)}></map-editor>`;
  }

  private body_() {
    if (this.original && !this.inGame)
      return html`<button class="btn back" @click=${() => document.documentElement.classList.remove("show-original")}>🏠 منوی آخرین مرز</button>`;
    if (!this.visible) return nothing;
    return html`<div class="bg">
      <div class="grid"></div><div class="blob b1"></div><div class="blob b2"></div><div class="blob b3"></div><div class="blob b4"></div>
      <div class="wrap">
        <img class="logo" src=${assetUrl("images/AkharinMarz.png")} alt="آخرین مرز" />
        <div class="tag">${OFFLINE ? "حالت آفلاین · بدون نیاز به اینترنت" : "فتح جهان، قدم به قدم"}</div>
        <div class="menu">
          <button class="btn primary" @click=${() => this.go("single-player")}>⚔️ شروع بازی</button>
          <button class="btn" @click=${() => document.dispatchEvent(new CustomEvent("start-tutorial"))}>🎓 آموزش بازی</button>
          ${OFFLINE ? nothing : html`<button class="btn" @click=${() => document.documentElement.classList.add("show-original")}>🌐 بازی آنلاین (چندنفره)</button>`}
          <div class="row">
            <button class="btn" @click=${() => (this.editorOpen = true)}>🗺️ نقشه‌ساز</button>
            <button class="btn" @click=${() => (this.panel = "stats")}>📊 آمار و موفقیت‌ها</button>
          </div>
          <div class="row">
            <button class="btn" @click=${() => (this.panel = "settings")}>⚙️ تنظیمات</button>
            <button class="btn" @click=${() => this.go("help")}>❓ راهنما</button>
          </div>
          <div class="row">
            <button class="btn" @click=${() => this.go("language")}>🌐 زبان</button>
            <button class="btn" @click=${() => (this.panel = "about")}>ℹ️ درباره ما</button>
          </div>
        </div>
        <div class="foot">نسخه ۱٫۰٫۰ · Minesword Team</div>
      </div>
      ${this.panel === "settings" ? this.settings() : this.panel === "about" ? this.about() : this.panel === "stats" ? this.stats() : nothing}
    </div>`;
  }
}
