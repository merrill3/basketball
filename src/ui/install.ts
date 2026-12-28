/** What Chrome, Edge and Samsung Internet send when the game can be installed. Not yet in TypeScript's own list. */
interface InstallEvent extends Event {
  prompt(): Promise<unknown>;
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

/** Shows the button only where a press really installs the game: not on an iPhone, and not in the installed game itself. */
export function offerInstall(button: HTMLElement): void {
  let offer: InstallEvent | null = null;
  const show = (event: InstallEvent | null) => {
    offer = event;
    button.hidden = !event;
  };
  window.addEventListener('beforeinstallprompt', (event) => {
    // The browser would show a bar of its own on top of the game.
    event.preventDefault();
    show(event as InstallEvent);
  });
  window.addEventListener('appinstalled', () => show(null));
  button.addEventListener('click', () => {
    // Every offer works once. After a no, the browser sends a new one when it sees fit.
    void offer?.prompt().catch(() => {});
    show(null);
  });
}
