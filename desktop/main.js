// Minesword Team - آخرین مرز (نسخه دسکتاپ، کاملاً آفلاین)
const { app, BrowserWindow, Menu, shell, session } = require("electron");
const http = require("http"), fs = require("fs"), path = require("path");
const SITE = path.join(__dirname, "site");
const MIME = { ".html":"text/html; charset=utf-8", ".js":"text/javascript", ".mjs":"text/javascript", ".css":"text/css", ".json":"application/json", ".svg":"image/svg+xml", ".png":"image/png", ".jpg":"image/jpeg", ".jpeg":"image/jpeg", ".webp":"image/webp", ".gif":"image/gif", ".mp3":"audio/mpeg", ".ogg":"audio/ogg", ".wav":"audio/wav", ".ttf":"font/ttf", ".woff":"font/woff", ".woff2":"font/woff2", ".wasm":"application/wasm", ".txt":"text/plain; charset=utf-8", ".webmanifest":"application/manifest+json", ".bin":"application/octet-stream", ".xml":"application/xml" };
function serve(req, res) {
  let p = decodeURIComponent(req.url.split("?")[0]);
  if (p === "/") p = "/index.html";
  let f = path.normalize(path.join(SITE, p));
  if (!f.startsWith(SITE) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(SITE, "index.html");
  const st = fs.statSync(f), type = MIME[path.extname(f).toLowerCase()] || "application/octet-stream";
  let start = 0, end = st.size - 1, code = 200;
  const m = /bytes=(\d*)-(\d*)/.exec(req.headers.range || "");
  if (m) { if (m[1] !== "") start = +m[1]; if (m[2] !== "") end = Math.min(+m[2], end); if (m[1] === "" && m[2] !== "") { start = st.size - +m[2]; end = st.size - 1; } code = 206; }
  const h = { "Content-Type": type, "Accept-Ranges": "bytes", "Content-Length": end - start + 1, "Cache-Control": "no-cache" };
  if (code === 206) h["Content-Range"] = `bytes ${start}-${end}/${st.size}`;
  res.writeHead(code, h);
  fs.createReadStream(f, { start, end }).pipe(res);
}
app.commandLine.appendSwitch("autoplay-policy", "no-user-gesture-required");
let win;
function createWindow(port) {
  win = new BrowserWindow({ width: 1280, height: 800, minWidth: 640, minHeight: 480, autoHideMenuBar: true, title: "آخرین مرز", icon: path.join(__dirname, "icon.png"), backgroundColor: "#02060d", webPreferences: { contextIsolation: true, sandbox: true, devTools: false } });
  Menu.setApplicationMenu(null);
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/.test(url)) shell.openExternal(url); return { action: "deny" }; });
  win.webContents.on("before-input-event", (e, i) => { if (i.type === "keyDown" && i.key === "F11") { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); } });
  win.loadURL(`http://127.0.0.1:${port}/index.html`);
}
app.whenReady().then(() => {
  session.defaultSession.webRequest.onBeforeRequest({ urls: ["*://*/*"] }, (d, cb) => cb({ cancel: !/^https?:\/\/(127\.0\.0\.1|localhost)[:\/]/.test(d.url) }));
  const srv = http.createServer(serve);
  srv.listen(0, "127.0.0.1", () => createWindow(srv.address().port));
});
app.on("window-all-closed", () => app.quit());
