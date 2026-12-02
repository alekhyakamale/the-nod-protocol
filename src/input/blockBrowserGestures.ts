/**
 * Stops browser behaviour that fights swipes and long presses.
 * CSS in public/style.css handles scrolling, pull-to-refresh, double-tap zoom and text selection;
 * this covers what CSS can't: the long-press context menu and iOS Safari pinch-zoom.
 */
export function blockBrowserGestures(): void {
    document.addEventListener('contextmenu', preventDefault);
    // Safari-only gesture events (pinch-zoom). Other browsers never fire them.
    document.addEventListener('gesturestart', preventDefault);
    document.addEventListener('gesturechange', preventDefault);
}

function preventDefault(event: Event): void {
    event.preventDefault();
}
