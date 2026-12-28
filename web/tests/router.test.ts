import { describe, expect, it } from 'vitest';
import {
  find_map_entry,
  home_url,
  map_path,
  map_slug,
  normalize_base_path,
  parse_app_route,
} from '../src/lib/router';

const PROD_BASE = '/rail_network_engine/';

describe('app router', () => {
  it('normalizes base paths', () => {
    expect(normalize_base_path('/')).toBe('/');
    expect(normalize_base_path('/rail_network_engine')).toBe(
      '/rail_network_engine/',
    );
    expect(normalize_base_path('/rail_network_engine/')).toBe(
      '/rail_network_engine/',
    );
    expect(home_url(PROD_BASE)).toBe('/rail_network_engine/');
  });

  it('builds map slugs and encoded paths', () => {
    expect(map_slug('142.json')).toBe('142');
    expect(map_slug('142 felújított.json')).toBe('142 felújított');
    expect(map_path({ name: '142.json' }, '/')).toBe('/142');
    expect(map_path({ name: '142 felújított.json' }, PROD_BASE)).toBe(
      '/rail_network_engine/142%20fel%C3%BAj%C3%ADtott',
    );
  });

  it('parses home and map routes in dev and production bases', () => {
    expect(parse_app_route('/', '/')).toEqual({ kind: 'home' });
    expect(parse_app_route('/142', '/')).toEqual({
      kind: 'map',
      slug: '142',
    });
    expect(parse_app_route('/142/', '/')).toEqual({
      kind: 'map',
      slug: '142',
    });
    expect(
      parse_app_route('/142%20fel%C3%BAj%C3%ADtott', '/'),
    ).toEqual({ kind: 'map', slug: '142 felújított' });
    expect(parse_app_route(PROD_BASE, PROD_BASE)).toEqual({ kind: 'home' });
    expect(parse_app_route('/rail_network_engine', PROD_BASE)).toEqual({
      kind: 'home',
    });
    expect(parse_app_route('/rail_network_engine/30a', PROD_BASE)).toEqual({
      kind: 'map',
      slug: '30a',
    });
  });

  it('rejects unknown, nested and malformed routes', () => {
    expect(parse_app_route('/a/b', '/')).toEqual({
      kind: 'unknown',
      path: '/a/b',
    });
    expect(parse_app_route('/142%ZZ', '/')).toEqual({
      kind: 'unknown',
      path: '/142%ZZ',
    });
    expect(parse_app_route('/other/142', PROD_BASE)).toEqual({
      kind: 'unknown',
      path: '/other/142',
    });
  });

  it('finds manifest entries by map slug', () => {
    const entries = [
      { name: '142 felújított.json', title: '142 Felújított', url: '/maps/a' },
      { name: '142.json', title: '142', url: '/maps/b' },
    ];
    expect(find_map_entry(entries, '142')?.url).toBe('/maps/b');
    expect(find_map_entry(entries, '142 felújított')?.url).toBe('/maps/a');
    expect(find_map_entry(entries, 'missing')).toBeNull();
  });
});
