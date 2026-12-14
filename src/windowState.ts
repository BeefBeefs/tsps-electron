import { app, screen, type BrowserWindow, type Rectangle } from "electron";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export const MIN_WIDTH = 765;
export const MIN_HEIGHT = 503;
const DEFAULT = { width: 1280, height: 800 };
/** How much of the title bar must be on a screen for the window to be reachable. */
const REACHABLE = { width: 100, height: 30 };

type WindowState = { bounds: Partial<Rectangle> & typeof DEFAULT; maximized: boolean };

const stateFile = (): string => join(app.getPath("userData"), "window-state.json");

function isReachable(bounds: Rectangle): boolean {
    return screen.getAllDisplays().some(({ workArea }) => {
        const overlap = Math.min(bounds.x + bounds.width, workArea.x + workArea.width) - Math.max(bounds.x, workArea.x);
        return overlap >= REACHABLE.width
            && bounds.y >= workArea.y - REACHABLE.height / 2
            && bounds.y <= workArea.y + workArea.height - REACHABLE.height;
    });
}

/** The saved state, or the default size (centred) when there is none, it is damaged or it is off-screen. */
export function loadWindowState(): WindowState {
    try {
        const saved = JSON.parse(readFileSync(stateFile(), "utf8"));
        const { x, y, width, height } = saved.bounds;
        if (![x, y, width, height].every(Number.isInteger)) throw new Error("bad bounds");
        const bounds = { x, y, width: Math.max(width, MIN_WIDTH), height: Math.max(height, MIN_HEIGHT) };
        return { bounds: isReachable(bounds) ? bounds : DEFAULT, maximized: saved.maximized === true };
    } catch {
        return { bounds: DEFAULT, maximized: false };
    }
}

/** Saves after every move, resize or maximise, so a crash or shutdown loses nothing. */
export function trackWindowState(win: BrowserWindow, maximized: boolean): void {
    let bounds = win.getNormalBounds();
    const save = (): void => {
        // Fullscreen hides both values and minimising hides "maximised"; keep what the window returns to.
        if (!win.isFullScreen()) {
            bounds = win.getNormalBounds();
            if (!win.isMinimized()) maximized = win.isMaximized();
        }
        try {
            writeFileSync(stateFile(), JSON.stringify({ bounds, maximized }));
        } catch (error) {
            console.warn("Could not save the window state", error);
        }
    };
    win.on("resized", save);
    win.on("moved", save);
    win.on("maximize", save);
    win.on("unmaximize", save);
    win.on("close", save);
}
