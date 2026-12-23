export interface TuningSection {
  title: string;
  target: Record<string, number>;
  /** Name → [kleinster Wert, größter Wert, Schritt] */
  ranges: Record<string, [number, number, number]>;
}

/** Regler, die Werte aus den Datendateien im laufenden Spiel ändern. */
export class TuningPanel {
  private readonly root: HTMLElement;

  constructor(root: HTMLElement, sections: TuningSection[]) {
    this.root = root;
    root.addEventListener('click', (event) => event.stopPropagation());
    for (const section of sections) this.addSection(section);

    const button = document.createElement('button');
    button.textContent = 'Werte in die Konsole und Zwischenablage';
    button.addEventListener('click', () => {
      const values = Object.fromEntries(sections.map((s) => [s.title, s.target]));
      const text = JSON.stringify(values, null, 2);
      console.log(text);
      navigator.clipboard?.writeText(text).catch(() => undefined);
    });
    root.append(button);
  }

  toggle(): void {
    this.root.hidden = !this.root.hidden;
  }

  private addSection({ title, target, ranges }: TuningSection): void {
    const heading = document.createElement('h2');
    heading.textContent = title;
    this.root.append(heading);
    for (const [key, [min, max, step]] of Object.entries(ranges)) {
      const label = document.createElement('label');
      const name = document.createElement('span');
      const value = document.createElement('output');
      const input = document.createElement('input');
      input.type = 'range';
      input.min = String(min);
      input.max = String(max);
      input.step = String(step);
      input.value = String(target[key]);
      name.textContent = key;
      value.textContent = String(target[key]);
      input.addEventListener('input', () => {
        target[key] = Number(input.value);
        value.textContent = input.value;
      });
      label.append(name, input, value);
      this.root.append(label);
    }
  }
}
