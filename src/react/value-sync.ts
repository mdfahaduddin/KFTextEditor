/**
 * Tells an echo of our own `onChange` values from a real change by the app.
 * An app may pass values back late, so every value not yet echoed is remembered.
 */
export class ValueSync {
  private pending: string[] = [];

  sent(html: string): void {
    this.pending.push(html);
  }

  shouldReplace(value: string): boolean {
    const index = this.pending.lastIndexOf(value);
    this.pending = index < 0 ? [] : this.pending.slice(index + 1);
    return index < 0;
  }
}
