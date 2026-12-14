import { shell, type Session, type WebContents } from "electron";

/** What the client asks for, besides the microphone, which is checked separately to refuse the camera. */
const ALLOWED_PERMISSIONS = new Set([
    "fullscreen",
    "pointerLock",
    "clipboard-read",
    "clipboard-sanitized-write",
    "notifications",
    // navigator.storage.persist(): stops Chromium evicting the downloaded game cache.
    "persistent-storage",
]);

function originOf(url: string | undefined): string | undefined {
    try {
        return new URL(url ?? "").origin;
    } catch {
        return undefined;
    }
}

export function restrictPermissions(session: Session, origin: string): void {
    session.setPermissionRequestHandler((_contents, permission, callback, details) => {
        const microphoneOnly = permission === "media" && "mediaTypes" in details
            && details.mediaTypes?.length === 1 && details.mediaTypes[0] === "audio";
        callback(originOf(details.requestingUrl) === origin
            && (microphoneOnly || ALLOWED_PERMISSIONS.has(permission)));
    });
    session.setPermissionCheckHandler((_contents, permission, requestingOrigin, details) =>
        originOf(requestingOrigin) === origin
        && (ALLOWED_PERMISSIONS.has(permission) || (permission === "media" && details.mediaType === "audio")));
}

function openInBrowser(url: string): void {
    if (/^https?:\/\//i.test(url) && URL.canParse(url)) {
        shell.openExternal(url).catch((error) => console.warn("Could not open the browser", error));
    }
}

/** Keeps the window on the game's origin. Other web links open in the default browser; other schemes do nothing. */
export function restrictNavigation(contents: WebContents, origin: string): void {
    contents.setWindowOpenHandler(({ url }) => {
        openInBrowser(url);
        return { action: "deny" };
    });
    contents.on("will-navigate", (event) => {
        if (originOf(event.url) === origin) return;
        event.preventDefault();
        openInBrowser(event.url);
    });
    contents.on("will-redirect", (event) => {
        if (!event.isMainFrame || originOf(event.url) === origin) return;
        event.preventDefault();
        openInBrowser(event.url);
    });
}
