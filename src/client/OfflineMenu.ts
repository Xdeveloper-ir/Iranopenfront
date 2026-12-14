import { LitElement, css, html, nothing } from "lit";
import { customElement, state } from "lit/decorators.js";
import { OFFLINE } from "./Offline";

// Minesword Team — offline-only Persian main menu. Replaces the online play page.
@customElement("offline-menu")
export class OfflineMenu extends LitElement {
  @state() private visible = true;
  @state() private about = false;
  @state() private inGame = false;
  @state() private original = false;
  private mo?: MutationObserver;

  static styles = css`
    :host { position: fixed; inset: 0; z-index: 30000; display: block; pointer-events: none; direction: rtl;
      font-family: Vazirmatn, Tahoma, "Segoe UI", sans-serif; color: #e6f1ff;
      overflow: visible; }
    :host([hidden]) { display: none; }
    .wrap { pointer-events: auto; position: fixed; inset: 0; overflow: auto; background: radial-gradient(circle at 50% 0%, #0f3a6e 0%, #061226 55%, #02060d 100%); display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 18px; padding: 24px 16px; box-sizing: border-box; }
    h1 { margin: 0; font-size: clamp(40px, 9vw, 84px); color: #00e5ff; text-shadow: 0 0 24px #1e90ff, 0 0 60px #1e90ff66; }
    .sub { color: #8fb6e0; font-size: clamp(13px, 2.4vw, 17px); margin-top: -8px; text-align: center; }
    .badge { font-size: 12px; border: 1px solid #1d4f8a; border-radius: 999px; padding: 3px 12px; color: #7fb8ff; background: #0c1a2c99; }
    .grid { display: grid; gap: 12px; width: min(92vw, 420px); }
    button { font: inherit; font-size: 18px; font-weight: 700; color: #e6f1ff; background: linear-gradient(180deg, #123c70, #0b2447); border: 1px solid #1d6fc4; border-radius: 14px; padding: 14px 16px; cursor: pointer; transition: transform .1s, box-shadow .15s; }
    button:hover, button:focus-visible { box-shadow: 0 0 16px #00e5ff88; transform: translateY(-1px); outline: none; }
    button.main { font-size: 22px; padding: 18px; background: linear-gradient(180deg, #1976e0, #0d4fa8); border-color: #00e5ff; }
    .row { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
    .back { pointer-events: auto; position: fixed; left: 10px; bottom: 10px; z-index: 30001; padding: 8px 12px; font-size: 13px; }
    .foot { color: #6f95c0; font-size: 12px; text-align: center; line-height: 1.9; }
    .modal { pointer-events: auto; position: fixed; inset: 0; background: #000b; display: flex; align-items: center; justify-content: center; padding: 16px; z-index: 2; }
    .card { background: #0c1a2c; border: 1px solid #00e5ff; border-radius: 16px; padding: 18px; max-width: 480px; max-height: 85vh; overflow: auto; line-height: 2; font-size: 14px; }
    .card h2 { margin: 0 0 6px; color: #00e5ff; }
    .card a { color: #7fe9ff; }
    .card button { width: 100%; margin-top: 12px; font-size: 15px; }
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
    this.mo = new MutationObserver(sync);
    this.mo.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    this.mo.observe(document.body, { attributes: true, attributeFilter: ["class"] });
  }
  disconnectedCallback() {
    this.mo?.disconnect();
    super.disconnectedCallback();
  }

  private go(modal: string) {
    location.hash = `#modal=${modal}`;
  }

  render() {
    if (this.original && !this.inGame)
      return html`<button class="back" @click=${() => document.documentElement.classList.remove("show-original")}>🏠 منوی خط مقدم</button>`;
    if (!this.visible) return nothing;
    return html`
      <div class="wrap">
        <span class="badge">حالت آفلاین · بدون نیاز به اینترنت</span>
        <h1>خط مقدم</h1>
        <div class="sub">بازی استراتژی تسخیر سرزمین — نبرد با ربات‌ها روی مپ‌های واقعی جهان</div>
        <div class="grid">
          <button class="main" @click=${() => this.go("single-player")}>⚔️ شروع بازی تک‌نفره</button>
          <button @click=${() => document.dispatchEvent(new CustomEvent("start-tutorial"))}>🎓 آموزش بازی</button>
          <div class="row">
            <button @click=${() => this.go("settings")}>⚙️ تنظیمات</button>
            <button @click=${() => this.go("help")}>❓ راهنما</button>
          </div>
          ${OFFLINE ? nothing : html`<button @click=${() => document.documentElement.classList.add("show-original")}>🌐 بازی آنلاین (چندنفره)</button>`}
          <div class="row">
            <button @click=${() => this.go("language")}>🌐 زبان</button>
            <button @click=${() => (this.about = true)}>ℹ️ درباره ما</button>
          </div>
        </div>
        <div class="foot">Minesword Team</div>
      </div>
      ${this.about
        ? html`<div class="modal" @click=${() => (this.about = false)}>
            <div class="card" @click=${(e: Event) => e.stopPropagation()}>
              <h2>درباره ما</h2>
              <p>«خط مقدم» یک بازی استراتژی تسخیر سرزمین است که توسط <b>Minesword Team</b> ساخته و فارسی‌سازی شده است.</p>
                            <p style="font-size:12px;color:#8fb6e0">بر پایه‌ی پروژه‌ی متن‌باز OpenFront (AGPL-3.0 و CC BY-SA 4.0). <a href="https://github.com/openfrontio/OpenFrontIO" target="_blank" rel="noopener">github.com/openfrontio/OpenFrontIO</a></p>
              <button @click=${() => (this.about = false)}>بستن</button>
            </div>
          </div>`
        : nothing}
    `;
  }
}
