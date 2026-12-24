/** Wie viel von der Welt noch zu hören ist: 1 weit weg, 0 am Taubstein (STORY.md, Abschnitt 2). */
export function audibility(distance: number, inner: number, outer: number): number {
  return Math.min(Math.max((distance - inner) / (outer - inner), 0), 1);
}
