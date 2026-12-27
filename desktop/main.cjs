// The Windows program: one window showing the game, which is a single file on disk.
const { app, BrowserWindow, protocol, shell, session } = require("electron"), { readFileSync } = require("node:fs"), { join } = require("node:path");
// Saves live here, outside the program folder, so installing again never touches them.
app.setPath("userData", process.env.CLIMATE_SAVES || join(app.getPath("appData"), "Climate Change Saves"));
protocol.registerSchemesAsPrivileged([{ scheme: "game", privileges: { standard: true, secure: true, supportFetchAPI: true } }]);
app.commandLine.appendSwitch("autoplay-policy", "no-user-gesture-required"); app.commandLine.appendSwitch("disable-component-update"); app.commandLine.appendSwitch("force_high_performance_gpu");
if (!app.requestSingleInstanceLock()) app.quit();
else {
  let win; app.on("second-instance", () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.whenReady().then(() => {
    protocol.handle("game", r => new URL(r.url).pathname === "/index.html" ? new Response(readFileSync(join(__dirname, "../dist/index.html")), { headers: { "content-type": "text/html; charset=utf-8", "content-security-policy": "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; media-src data: blob:; connect-src data: blob: wss: ws://127.0.0.1:*" } }) : new Response("", { status: 404 }));
    session.defaultSession.setPermissionRequestHandler((_, what, ok) => ok(["clipboard-sanitized-write", "fullscreen", "pointerLock"].includes(what)));
    // Alt-tabbing out of a shared match must not stop it, so the window keeps running in the background.
    win = new BrowserWindow({ width: 1440, height: 900, minWidth: 1024, minHeight: 640, show: false, backgroundColor: "#14211f", title: "Climate Change", icon: join(__dirname, "icon.png"), webPreferences: { backgroundThrottling: false, contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: false, devTools: !app.isPackaged } });
    win.setMenu(null); win.once("ready-to-show", () => { win.maximize(); win.show(); });
    win.webContents.setWindowOpenHandler(() => ({ action: "deny" })); win.webContents.on("will-navigate", e => { if (e.url !== "game://play/index.html") e.preventDefault(); });
    win.webContents.on("before-input-event", (e, k) => { if (k.type === "keyDown" && !k.isAutoRepeat && (k.key === "F11" || (k.alt && k.key === "Enter"))) { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); } });
    win.loadURL("game://play/index.html");
  });
  app.on("window-all-closed", () => app.quit());
}
