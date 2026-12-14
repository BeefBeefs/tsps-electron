import { app, BrowserWindow, dialog, Menu } from "electron";
import { join } from "node:path";
import { restrictNavigation, restrictPermissions } from "./security";
import { loadWindowState, MIN_HEIGHT, MIN_WIDTH, trackWindowState } from "./windowState";

const LIVE_URL = "https://rsps.app/play/";
const APP_ID = "app.rsps.tsps.electron"; // Same as build.appId in package.json.
const ERR_ABORTED = -3;

let mainWindow: BrowserWindow | undefined;

function gameUrl(): URL {
    const url = new URL(process.env.TSPS_URL || LIVE_URL);
    if (url.protocol !== "https:" && url.protocol !== "http:") throw new Error("not a web address");
    return url;
}

function createWindow(url: URL): BrowserWindow {
    const state = loadWindowState();
    const win = new BrowserWindow({
        ...state.bounds,
        minWidth: MIN_WIDTH,
        minHeight: MIN_HEIGHT,
        title: "TSPS",
        backgroundColor: "#000000",
        webPreferences: {
            nodeIntegration: false,
            contextIsolation: true,
            sandbox: true,
            webSecurity: true,
            backgroundThrottling: false,
            devTools: !app.isPackaged,
        },
    });
    if (state.maximized) win.maximize();
    trackWindowState(win, state.maximized);

    const contents = win.webContents;
    restrictPermissions(contents.session, url.origin);
    restrictNavigation(contents, url.origin);

    // A failed load also rejects this promise; did-fail-load below is what handles it.
    const loadGame = (): void => void contents.loadURL(url.href).catch(() => {});
    const showError = (reason: string): void => {
        void win.loadFile(join(__dirname, "../static/error.html"), { query: { url: url.href, reason } }).catch(() => {});
    };
    contents.on("did-fail-load", (_event, code, description, _url, isMainFrame) => {
        if (isMainFrame && code !== ERR_ABORTED) showError(description || `error ${code}`);
    });
    contents.on("did-navigate", (_event, _url, status) => {
        if (status >= 400) showError(`HTTP ${status}`);
    });
    contents.on("render-process-gone", (_event, { reason }) => {
        if (reason !== "clean-exit") showError(`the game stopped working (${reason})`);
    });

    // Electron drops a close or reload that beforeunload blocks, so ask here as a browser would.
    contents.on("will-prevent-unload", (event) => {
        const choice = dialog.showMessageBoxSync(win, {
            type: "question",
            title: "TSPS",
            message: "Leave the game?",
            detail: "Changes you made may not be saved.",
            buttons: ["Leave", "Stay"],
            defaultId: 1,
            cancelId: 1,
            noLink: true,
        });
        if (choice === 0) event.preventDefault(); // Ignores the page's objection.
    });

    // The game uses the F-keys, F11 included, so the app's own shortcuts stay clear of them.
    contents.on("before-input-event", (event, input) => {
        if (input.type !== "keyDown" || input.isAutoRepeat || input.meta) return;
        const key = input.key.toLowerCase();
        if (input.alt && !input.control && !input.shift && key === "enter") {
            win.setFullScreen(!win.isFullScreen());
        } else if (input.control && !input.alt && !input.shift && key === "r") {
            if (contents.getURL().startsWith("file:")) loadGame();
            else contents.reload();
        } else if (!app.isPackaged && input.control && !input.alt && input.shift && key === "i") {
            contents.toggleDevTools();
        } else {
            return;
        }
        event.preventDefault();
    });

    loadGame();
    return win;
}

function start(): void {
    let url: URL;
    try {
        url = gameUrl();
    } catch {
        dialog.showErrorBox("TSPS", `TSPS_URL must be an http or https address, but it is "${process.env.TSPS_URL}".`);
        app.quit();
        return;
    }

    app.setAppUserModelId(APP_ID);
    app.commandLine.appendSwitch("force_high_performance_gpu");
    if (app.commandLine.hasSwitch("unlock-fps")) {
        app.commandLine.appendSwitch("disable-gpu-vsync");
        app.commandLine.appendSwitch("disable-frame-rate-limit");
    }
    Menu.setApplicationMenu(null);

    app.on("second-instance", () => {
        if (!mainWindow) return;
        if (mainWindow.isMinimized()) mainWindow.restore();
        mainWindow.focus();
    });
    void app.whenReady().then(() => {
        mainWindow = createWindow(url);
        mainWindow.on("closed", () => { mainWindow = undefined; });
    });
}

if (app.requestSingleInstanceLock()) start();
else app.quit();
