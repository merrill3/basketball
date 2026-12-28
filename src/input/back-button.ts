const NAME = 'eleven-floors:steps';

/** How many steps of ours lie behind the current one. Kept by the browser, so a reload in the middle of a game knows it too. */
function stepsHere(): number {
  const steps: unknown = history.state?.[NAME];
  return typeof steps === 'number' ? steps : 0;
}

/**
 * The back button and the back swipe of a phone. A thumb that steers near the edge
 * of the screen makes that swipe by accident, and it would close the game. So a
 * running game puts two steps of its own into the history, for back to use up: the
 * first pauses, the second goes to the title.
 *
 * Both have to be there from the tap that starts the game. Browsers skip steps that
 * a page adds without a tap, and leave the page.
 */
export class BackButton {
  private steps = stepsHere();

  constructor(back: () => void) {
    window.addEventListener('popstate', () => {
      const before = this.steps;
      this.steps = stepsHere();
      if (this.steps < before) back();
    });
  }

  /** From now on, back is for the game. Call it from a tap or a key. */
  hold(): void {
    // Inside another page the history belongs to that page.
    if (window.top !== window) return;
    while (this.steps < 2) {
      this.steps++;
      history.pushState({ [NAME]: this.steps }, '');
    }
  }

  /** From now on, back leaves the page as usual. */
  release(): void {
    const { steps } = this;
    this.steps = 0;
    if (steps > 0) history.go(-steps);
  }
}
