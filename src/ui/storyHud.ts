/** Oberfläche der Geschichte: Hinweis zum Ansprechen, Gespräch, Meldungen, Tagebuch und Inventar. */
export interface DialogueShown {
  name: string;
  text: string;
  /** Antworten; ohne eigene gibt es nur „Weiter“ */
  options: string[];
}

export interface PanelShown {
  title: string;
  /** Abschnitte aus Überschrift und Absätzen */
  sections: { heading: string; lines: string[] }[];
  empty: string;
}

const NOTICE_MS = 4500;

function element(tag: string, parent: HTMLElement, className = '', text = ''): HTMLElement {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  parent.append(node);
  return node;
}

export class StoryHud {
  private readonly root: HTMLElement;
  private readonly prompt: HTMLElement;
  private readonly talk: HTMLElement;
  private readonly panel: HTMLElement;
  private readonly notices: HTMLElement;
  /** Antwort angeklickt (nur ohne Maussperre möglich, sonst Zifferntasten) */
  onChoice: (index: number) => void = () => undefined;

  constructor(root: HTMLElement) {
    this.root = root;
    this.notices = element('div', root, 'notices');
    this.prompt = element('p', root, 'prompt');
    this.talk = element('div', root, 'talk');
    this.panel = element('div', root, 'panel');
    this.prompt.hidden = this.talk.hidden = this.panel.hidden = true;
  }

  setVisible(visible: boolean): void {
    this.root.hidden = !visible;
  }

  setPrompt(text: string): void {
    this.prompt.hidden = !text;
    if (this.prompt.textContent !== text) this.prompt.textContent = text;
  }

  showDialogue(dialogue: DialogueShown | null): void {
    this.talk.hidden = !dialogue;
    this.talk.replaceChildren();
    if (!dialogue) return;
    element('h2', this.talk, '', dialogue.name);
    element('p', this.talk, '', dialogue.text);
    const options = dialogue.options.length ? dialogue.options.map((text, index) => `${index + 1}  ${text}`) : ['E  Weiter'];
    options.forEach((text, index) => {
      const button = element('button', this.talk, '', text);
      button.addEventListener('click', () => this.onChoice(index));
    });
  }

  showPanel(panel: PanelShown | null): void {
    this.panel.hidden = !panel;
    this.panel.replaceChildren();
    if (!panel) return;
    element('h2', this.panel, '', panel.title);
    if (!panel.sections.length) element('p', this.panel, '', panel.empty);
    for (const section of panel.sections) {
      element('h3', this.panel, '', section.heading);
      for (const line of section.lines) element('p', this.panel, '', line);
    }
  }

  notify(text: string): void {
    const notice = element('p', this.notices, '', text);
    setTimeout(() => notice.remove(), NOTICE_MS);
  }

  clearNotices(): void {
    this.notices.replaceChildren();
  }
}
