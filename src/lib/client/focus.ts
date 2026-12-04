export function restoreFocus(previous: HTMLElement | null) {
    if (previous?.isConnected && previous.checkVisibility()) {
        previous.focus();
        return;
    }
    document.getElementById("main")?.focus();
}
