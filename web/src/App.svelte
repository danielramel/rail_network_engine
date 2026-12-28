<script lang="ts">
  import { onMount } from 'svelte';
  import HomePage from './HomePage.svelte';
  import AppSession from './AppSession.svelte';
  import { RailwaySystem } from './core/models/railway/railway_system';
  import {
    current_app_route,
    find_map_entry,
    home_url,
    map_path,
    map_slug,
    type AppRoute,
  } from './lib/router';
  import {
    fetch_map_manifest,
    load_railway_from_url,
    type MapManifestEntry,
  } from './shared/ui/services/app_io';

  const initial_route =
    typeof window === 'undefined'
      ? ({ kind: 'home' } as AppRoute)
      : current_app_route();

  let view = $state<'home' | 'loading' | 'app'>(
    initial_route.kind === 'map' ? 'loading' : 'home',
  );
  let session_key = $state(0);
  let initial_railway = $state.raw<RailwaySystem | null>(null);
  let filepath = $state<string | null>(null);
  let home_alert = $state<string | null>(null);
  let manifest_cache: MapManifestEntry[] | null = null;
  let active_map_slug: string | null = null;
  let active_map_title = $state<string | null>(null);
  let route_request = 0;

  async function get_manifest(): Promise<MapManifestEntry[]> {
    if (manifest_cache !== null) {
      return manifest_cache;
    }
    const manifest = await fetch_map_manifest();
    manifest_cache = manifest;
    return manifest;
  }

  function enter_session(
    railway: RailwaySystem,
    new_filepath: string | null,
  ): void {
    initial_railway = railway;
    filepath = new_filepath;
    home_alert = null;
    view = 'app';
    session_key += 1;
  }

  function return_home(message?: string): void {
    route_request += 1;
    view = 'home';
    initial_railway = null;
    filepath = null;
    active_map_slug = null;
    active_map_title = null;
    session_key += 1;
    if (message) {
      home_alert = message;
    }
  }

  function fail_route(message: string): void {
    window.history.replaceState(null, '', home_url());
    return_home(message);
  }

  function start_session(
    railway: RailwaySystem,
    new_filepath: string | null,
    map_entry: MapManifestEntry | null = null,
  ): void {
    if (map_entry !== null) {
      window.history.pushState(null, '', map_path(map_entry));
      active_map_slug = map_slug(map_entry.name);
      active_map_title = map_entry.title;
    } else {
      const url = home_url();
      if (window.location.pathname !== url) {
        window.history.replaceState(null, '', url);
      }
      active_map_slug = null;
      active_map_title = null;
    }
    enter_session(railway, new_filepath);
  }

  function exit_session(message?: string): void {
    const url = home_url();
    if (window.location.pathname !== url) {
      window.history.pushState(null, '', url);
    }
    return_home(message);
  }

  async function load_map_route(slug: string): Promise<void> {
    const token = ++route_request;
    view = 'loading';
    initial_railway = null;
    filepath = null;
    active_map_slug = null;
    active_map_title = null;
    session_key += 1;

    let manifest: MapManifestEntry[];
    try {
      manifest = await get_manifest();
    } catch (error) {
      if (token !== route_request) {
        return;
      }
      const message = error instanceof Error ? error.message : String(error);
      fail_route(`Failed to load map list: ${message}`);
      return;
    }
    if (token !== route_request) {
      return;
    }

    const entry = find_map_entry(manifest, slug);
    if (entry === null) {
      fail_route(`Map not found: ${slug}`);
      return;
    }

    const railway = new RailwaySystem();
    try {
      await load_railway_from_url(railway, entry.url);
    } catch {
      if (token !== route_request) {
        return;
      }
      fail_route(`Failed to load file: ${entry.url}`);
      return;
    }
    if (token !== route_request) {
      return;
    }

    const url = map_path(entry);
    if (window.location.pathname !== url) {
      window.history.replaceState(null, '', url);
    }
    active_map_slug = map_slug(entry.name);
    active_map_title = entry.title;
    enter_session(railway, entry.url);
  }

  async function apply_route(route: AppRoute): Promise<void> {
    if (route.kind === 'home') {
      if (view !== 'home') {
        return_home();
      }
      return;
    }
    if (route.kind === 'unknown') {
      fail_route(`Page not found: ${route.path}`);
      return;
    }
    if (view === 'app' && active_map_slug === route.slug) {
      return;
    }
    await load_map_route(route.slug);
  }

  function on_popstate(): void {
    void apply_route(current_app_route());
  }

  $effect(() => {
    if (typeof document === 'undefined') {
      return;
    }
    if (view === 'loading') {
      document.title = 'Loading map… · Rail Simulator';
    } else if (view === 'home') {
      document.title = 'Rail Simulator';
    }
  });

  onMount(() => {
    window.addEventListener('popstate', on_popstate);
    if (initial_route.kind !== 'home') {
      void apply_route(initial_route);
    }
    return () => window.removeEventListener('popstate', on_popstate);
  });
</script>

{#if view === 'loading'}
  <div class="route-loading" role="status">
    <span class="app-logo" aria-hidden="true">RS</span>
    <p>Loading map…</p>
  </div>
{:else if view === 'home'}
  <HomePage
    alert={home_alert}
    on_dismiss_alert={() => (home_alert = null)}
    on_start={start_session}
  />
{:else if initial_railway !== null}
  {#key session_key}
    <AppSession
      {initial_railway}
      {filepath}
      map_title={active_map_title}
      on_exit={exit_session}
    />
  {/key}
{/if}
