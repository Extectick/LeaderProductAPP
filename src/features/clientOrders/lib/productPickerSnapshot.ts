/** Ownership of the shared reference-picker rows. Only successful product
 * loads are restorable. Opening another reference invalidates ownership even
 * when the user closes it without selecting anything. */
export class ProductPickerSnapshot {
  private signature = '';
  private loadedAt = 0;

  open(kind: string, context: string) {
    const restore = kind === 'product' && this.matches(context) && this.remainingMs() > 0;
    if (!restore) this.invalidate();
    return restore;
  }

  remainingMs() { return this.signature ? Math.max(0, this.loadedAt + 120_000 - Date.now()) : 0; }
  invalidate() { this.signature = ''; }
  loaded(context: string) { this.signature = context; this.loadedAt = Date.now(); }
  matches(context: string) { return !!context && this.signature === context; }
}
