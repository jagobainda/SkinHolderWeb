import { copy } from "../copy";

const platforms: [RegExp, string][] = [
    [/iPhone/i, "iPhone"],
    [/iPad/i, "iPad"],
    [/Android/i, "Android"],
    [/Windows/i, "Windows"],
    [/CrOS/i, "ChromeOS"],
    [/Macintosh|Mac OS X/i, "macOS"],
    [/Linux/i, "Linux"],
];

const browsers: [RegExp, string][] = [
    [/\b(?:Edg|EdgA|EdgiOS|Edge)\//i, "Edge"],
    [/\b(?:OPR|OPiOS|Opera)\//i, "Opera"],
    [/\bSamsungBrowser\//i, "Samsung Internet"],
    [/\b(?:Firefox|FxiOS)\//i, "Firefox"],
    [/\b(?:Chrome|CriOS|Chromium)\//i, "Chrome"],
    [/\bVersion\/.*\bSafari\//i, "Safari"],
];

export function deriveDeviceName(userAgent: string | null | undefined): string {
    const text = copy.auth.deviceName;
    if (!userAgent) return text.fallback;

    const platform = platforms.find(([pattern]) => pattern.test(userAgent))?.[1];
    if (!platform) return text.fallback;

    const browser = browsers.find(([pattern]) => pattern.test(userAgent))?.[1] ?? text.unknownBrowser;
    return text.browserOnPlatform(browser, platform).slice(0, 100);
}
