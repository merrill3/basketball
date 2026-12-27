/** Things to do in a moment. Its clock stands still while the game is paused. */
export class Agenda {
  private items: { left: number; run: () => void }[] = [];

  add(seconds: number, run: () => void): void {
    this.items.push({ left: seconds, run });
  }

  advance(dt: number): void {
    let due = 0;
    for (const item of this.items) {
      item.left -= dt;
      if (item.left > 0) continue;
      item.run();
      due++;
    }
    if (due > 0) this.items = this.items.filter((item) => item.left > 0);
  }

  clear(): void {
    this.items.length = 0;
  }
}
