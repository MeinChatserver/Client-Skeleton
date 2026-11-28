/**
 * Hält einen scrollbaren Nachrichtenbereich am unteren Ende, solange der Nutzer dort ist.
 *
 * - Neue Nachrichten (MutationObserver) und nachgeladene Bilder (load-Ereignis, z. B. Smileys, Spiel-Symbole)
 *   scrollen nach unten, aber nur, wenn man vorher unten war.
 * - Wer nach oben scrollt, um nachzulesen, bleibt dort, bis er selbst wieder nach unten scrollt.
 *
 * Funktioniert auch in Frames (eigenes window): Observer und requestAnimationFrame kommen aus dem
 * window des Elements.
 */
export class AutoScroll {
  /** Abstand zum Ende in Pixeln, der noch als "unten" gilt */
  private static readonly THRESHOLD = 40;

  private stuck = true;
  private frame: number | null = null;
  private readonly win: Window;
  private readonly observer: MutationObserver;
  private readonly onScroll = () => {
    const el = this.element;
    this.stuck = el.scrollHeight - el.scrollTop - el.clientHeight <= AutoScroll.THRESHOLD;
  };
  private readonly onLoad = () => this.keep();

  constructor(private readonly element: HTMLElement) {
    this.win = element.ownerDocument.defaultView ?? window;
    element.addEventListener('scroll', this.onScroll, { passive: true });
    // load von <img> blubbert nicht, daher in der Capture-Phase
    element.addEventListener('load', this.onLoad, true);
    this.observer = new (this.win as any).MutationObserver(() => this.keep()) as MutationObserver;
    this.observer.observe(element, { childList: true, subtree: true, characterData: true });
  }

  /** Nach unten scrollen, wenn man unten war (force: immer, z. B. beim Öffnen des Fensters). */
  keep(force = false): void {
    if(force) {
      this.stuck = true;
    }

    if(!this.stuck || this.frame !== null) {
      return;
    }

    this.frame = this.win.requestAnimationFrame(() => {
      this.frame = null;
      this.element.scrollTop = this.element.scrollHeight;
    });
  }

  destroy(): void {
    this.observer.disconnect();
    this.element.removeEventListener('scroll', this.onScroll);
    this.element.removeEventListener('load', this.onLoad, true);

    if(this.frame !== null) {
      this.win.cancelAnimationFrame(this.frame);
    }
  }
}
