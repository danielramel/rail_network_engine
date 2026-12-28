import type { MapManifestEntry } from '../shared/ui/services/app_io';

export type AppRoute =
  | { kind: 'home' }
  | { kind: 'map'; slug: string }
  | { kind: 'unknown'; path: string };

const SPA_REDIRECT_KEY = 'rail-simulator:spa-redirect';

export function normalize_base_path(base: string): string {
  let normalized = base;
  if (!normalized.startsWith('/')) {
    normalized = `/${normalized}`;
  }
  if (!normalized.endsWith('/')) {
    normalized = `${normalized}/`;
  }
  return normalized;
}

export function app_base_path(): string {
  return normalize_base_path(import.meta.env.BASE_URL || '/');
}

export function home_url(base = app_base_path()): string {
  return normalize_base_path(base);
}

export function map_slug(name: string): string {
  return name.replace(/\.json$/i, '');
}

export function map_path(
  entry: Pick<MapManifestEntry, 'name'>,
  base = app_base_path(),
): string {
  return normalize_base_path(base) + encodeURIComponent(map_slug(entry.name));
}

export function parse_app_route(
  pathname: string,
  base = app_base_path(),
): AppRoute {
  const base_path = normalize_base_path(base);
  let relative: string;

  if (pathname.startsWith(base_path)) {
    relative = pathname.slice(base_path.length);
  } else if (pathname === base_path.slice(0, -1)) {
    relative = '';
  } else if (base_path === '/') {
    relative = pathname.slice(1);
  } else {
    return { kind: 'unknown', path: pathname };
  }

  const trimmed = relative.replace(/\/+$/, '');
  if (trimmed === '') {
    return { kind: 'home' };
  }
  if (trimmed.includes('/')) {
    return { kind: 'unknown', path: pathname };
  }

  let slug: string;
  try {
    slug = decodeURIComponent(trimmed);
  } catch {
    return { kind: 'unknown', path: pathname };
  }
  if (slug === '') {
    return { kind: 'unknown', path: pathname };
  }
  return { kind: 'map', slug };
}

export function find_map_entry(
  entries: readonly MapManifestEntry[],
  slug: string,
): MapManifestEntry | null {
  for (const entry of entries) {
    if (map_slug(entry.name) === slug) {
      return entry;
    }
  }
  return null;
}

export function current_app_route(base = app_base_path()): AppRoute {
  if (typeof window === 'undefined') {
    return { kind: 'home' };
  }
  return parse_app_route(window.location.pathname, base);
}

/**
 * Restores a route saved by public/404.html after a static host (e.g. GitHub
 * Pages) served the fallback page for a direct map URL.
 */
export function restore_spa_redirect(): void {
  if (typeof window === 'undefined') {
    return;
  }
  let stored: string | null = null;
  try {
    stored = window.sessionStorage.getItem(SPA_REDIRECT_KEY);
    if (stored !== null) {
      window.sessionStorage.removeItem(SPA_REDIRECT_KEY);
    }
  } catch {
    return;
  }
  if (
    stored === null ||
    !stored.startsWith('/') ||
    stored.startsWith('//')
  ) {
    return;
  }
  const base = app_base_path();
  if (
    base !== '/' &&
    !stored.startsWith(base) &&
    stored !== base.slice(0, -1)
  ) {
    return;
  }
  const current =
    window.location.pathname + window.location.search + window.location.hash;
  if (stored === current) {
    return;
  }
  window.history.replaceState(null, '', stored);
}
