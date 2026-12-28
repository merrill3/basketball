/*
 * The game as an app: it works without a connection and brings itself up to date.
 * The copy on the device is kept by tools/offline-worker.js.
 */

/** Seconds between two looks for a new version while the game stays open. */
const LOOK_AGAIN = 60;

export class Updates {
  private registration: ServiceWorkerRegistration | null = null;
  private lookedAt = -Infinity;
  /** The new version has taken over, and this page still shows the old one. */
  private outdated = false;
  /** On the very first visit the page is already the version that gets stored. */
  private first = true;
  private readonly mayReload: () => boolean;

  /** `mayReload` says whether the page can start over without anybody losing a game. */
  constructor(mayReload: () => boolean) {
    this.mayReload = mayReload;
    // Inside another page, that page looks after its own files.
    if (!('serviceWorker' in navigator) || window.top !== window) return;
    this.first = !navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      this.outdated = !this.first;
      this.first = false;
      this.apply();
    });
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) this.look();
    });
    // Private windows and pages without https refuse. The game works without it.
    void this.register().catch(() => {});
  }

  private async register(): Promise<void> {
    const registration = await navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' });
    this.registration = registration;
    const follow = () => registration.installing?.addEventListener('statechange', () => this.apply());
    registration.addEventListener('updatefound', follow);
    follow();
    this.apply();
    // Opening the page again does not make the browser look, or only much later.
    if (registration.active) {
      this.first = false;
      this.look();
    } else this.lookedAt = performance.now();
  }

  /** Asks for a new version. An open app would otherwise only notice when it is started again. */
  look(): void {
    const now = performance.now();
    if (!this.registration || now - this.lookedAt < LOOK_AGAIN * 1000) return;
    this.lookedAt = now;
    // Without a connection there is nothing new.
    this.registration.update().catch(() => {});
  }

  /** Moves on to a new version if there is one, and if no game would be lost. */
  apply(): void {
    if (!this.mayReload()) return;
    if (this.outdated) {
      this.outdated = false;
      // The page lives on for a moment. A game started now would be lost.
      document.body.inert = true;
      window.location.reload();
    } else if (navigator.serviceWorker?.controller) {
      this.registration?.waiting?.postMessage('take over');
    }
  }
}
