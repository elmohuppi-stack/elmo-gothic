/** Abdunkelung und Hinweis nach einer Niederlage. Die Maus bleibt gesperrt, bestätigt wird mit Klick oder Taste. */
export class DefeatScreen {
  private readonly root: HTMLElement;
  private readonly hint: HTMLElement;

  constructor(root: HTMLElement) {
    this.root = root;
    const title = document.createElement('h2');
    title.textContent = 'Du bist besiegt';
    this.hint = document.createElement('p');
    this.hint.textContent = 'Klick, F oder Leertaste: noch einmal versuchen';
    root.replaceChildren(title, this.hint);
    this.update(false, false);
  }

  /** `ready`: Ab jetzt wird die Bestätigung angenommen. */
  update(defeated: boolean, ready: boolean): void {
    this.root.classList.toggle('shown', defeated);
    this.root.setAttribute('aria-hidden', String(!defeated));
    this.hint.style.visibility = ready ? 'visible' : 'hidden';
  }
}
