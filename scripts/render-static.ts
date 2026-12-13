// Renders the EJS app shell (static/index.html) into a plain static page so it can be hosted
// on GitHub Pages without the game server. Run after `vite build`.
import fs from "fs/promises";
import path from "path";
import { renderHtmlContent } from "../src/server/RenderHtml";

const out = path.join(process.cwd(), "static", "index.html");
let html = await renderHtmlContent(out, { perServer: false });
// OFFLINE=1 keeps the network blocker + offline menu; online build strips them.
if (process.env.OFFLINE !== "1") {
  html = html.replace(/<!--OFFLINE-ONLY-->[\s\S]*?<!--\/OFFLINE-ONLY-->/g, "");
} else {
  html = html.replace(/<!--\/?OFFLINE-ONLY-->/g, "");
  html = html.split("https://openfront.io/").join("/");
}
await fs.writeFile(out, html);
await fs.copyFile(out, path.join(process.cwd(), "static", "404.html"));
console.log("rendered", out, html.length);
