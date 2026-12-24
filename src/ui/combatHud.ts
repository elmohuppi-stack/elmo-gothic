/** Kampfanzeige: eigene Leisten unten links, Leiste mit Warnzeichen über dem Gegner, roter Rand bei Schaden. */
export interface VitalsShown {
  hp: number;
  maxHp: number;
  stamina: number;
  maxStamina: number;
}

export interface EnemyShown {
  name: string;
  hp: number;
  maxHp: number;
  /** Stelle im Bild in CSS-Pixeln, null außerhalb des Bilds */
  at: { x: number; y: number } | null;
  /** Der Angriff kommt */
  alert: boolean;
}

function box(className: string, parent: HTMLElement, text = ''): HTMLElement {
  const node = document.createElement('div');
  node.className = className;
  node.textContent = text;
  parent.append(node);
  return node;
}

/** Eine Leiste. Der helle Streifen dahinter läuft nach und zeigt, was der Treffer gekostet hat. */
function bar(parent: HTMLElement, kind: string) {
  const root = box(`bar ${kind}`, parent);
  const ghost = box('ghost', root);
  const fill = box('fill', root);
  let shown = -1;
  return (value: number, max: number) => {
    const percent = Math.round(Math.min(Math.max(value / max, 0), 1) * 1000) / 10;
    if (percent === shown) return;
    shown = percent;
    fill.style.width = ghost.style.width = `${percent}%`;
  };
}

export class CombatHud {
  private readonly vitals: HTMLElement;
  private readonly enemy: HTMLElement;
  private readonly enemyName: HTMLElement;
  private readonly alert: HTMLElement;
  private readonly hurt: HTMLElement;
  private readonly setHp: (value: number, max: number) => void;
  private readonly setStamina: (value: number, max: number) => void;
  private readonly setEnemyHp: (value: number, max: number) => void;

  constructor(root: HTMLElement) {
    this.vitals = box('vitals', root);
    box('label', this.vitals, 'Leben');
    this.setHp = bar(this.vitals, 'hp');
    box('label', this.vitals, 'Ausdauer');
    this.setStamina = bar(this.vitals, 'stamina');
    this.enemy = box('enemy', root);
    this.alert = box('alert', this.enemy, '!');
    this.enemyName = box('label', this.enemy);
    this.setEnemyHp = bar(this.enemy, 'hp');
    this.hurt = box('hurt', root);
    this.update(null, null);
  }

  update(vitals: VitalsShown | null, enemy: EnemyShown | null): void {
    this.vitals.hidden = !vitals;
    if (vitals) {
      this.setHp(vitals.hp, vitals.maxHp);
      this.setStamina(vitals.stamina, vitals.maxStamina);
    }
    this.enemy.hidden = !enemy?.at;
    if (!enemy?.at) return;
    this.setEnemyHp(enemy.hp, enemy.maxHp);
    if (this.enemyName.textContent !== enemy.name) this.enemyName.textContent = enemy.name;
    this.alert.classList.toggle('shown', enemy.alert);
    this.enemy.style.transform = `translate(-50%, -100%) translate(${enemy.at.x.toFixed(1)}px, ${enemy.at.y.toFixed(1)}px)`;
  }

  /** Ein Treffer hat Leben gekostet: Der Bildrand blitzt rot auf. */
  flashHurt(): void {
    this.hurt.classList.remove('shown');
    // Neu messen, damit die Animation auch bei schnellen Treffern von vorn beginnt.
    void this.hurt.offsetWidth;
    this.hurt.classList.add('shown');
  }
}
