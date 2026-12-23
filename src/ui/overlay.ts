export class Overlay {
  private readonly root: HTMLElement;

  constructor(root: HTMLElement) {
    this.root = root;
  }

  onClick(handler: () => void): void {
    this.root.addEventListener('click', handler);
  }

  show(title: string, ...lines: string[]): void {
    const heading = document.createElement('h1');
    heading.textContent = title;
    const paragraphs = lines.map((line) => {
      const p = document.createElement('p');
      p.textContent = line;
      return p;
    });
    this.root.replaceChildren(heading, ...paragraphs);
    this.root.hidden = false;
  }

  hide(): void {
    this.root.hidden = true;
  }
}
