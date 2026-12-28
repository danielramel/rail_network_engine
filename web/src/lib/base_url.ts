/**
 * Resolve a root-absolute public asset path (e.g. "/maps/index.json") against
 * Vite's configured base URL so the app works when served from a subpath such
 * as GitHub Pages project sites. No-op when base is "/" (dev and tests).
 */
export function resolve_asset_url(path: string): string {
  if (!path.startsWith('/') || path.startsWith('//')) {
    return path;
  }
  const base = import.meta.env.BASE_URL || '/';
  if (base === '/' || path.startsWith(base)) {
    return path;
  }
  return (base.endsWith('/') ? base : `${base}/`) + path.slice(1);
}
