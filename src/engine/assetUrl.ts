/**
 * Adresse einer Datei unter public/assets. Die Namen dort tragen keinen Hash. Die Version aus
 * `vite.config.ts` ändert sich mit dem Inhalt, damit kein Browser eine alte Fassung aus dem Cache nimmt.
 */
export function assetUrl(path: string): string {
  return `${import.meta.env.BASE_URL}assets/${path}?v=${__ASSET_VERSION__}`;
}
