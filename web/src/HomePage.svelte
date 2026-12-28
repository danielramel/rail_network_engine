<script lang="ts">
  import { onMount } from 'svelte';
  import {
    fetch_map_manifest,
    load_railway_from_text,
    load_railway_from_url,
    type MapManifestEntry,
  } from './shared/ui/services/app_io';
  import { RailwaySystem } from './core/models/railway/railway_system';

  export let on_start: (railway: RailwaySystem, filepath: string | null) => void;
  export let alert: string | null = null;
  export let on_dismiss_alert: () => void = () => {};

  let maps: MapManifestEntry[] = [];
  let loading = true;
  let manifest_error: string | null = null;
  let local_alert: string | null = null;
  let loading_map: string | null = null;
  let file_input: HTMLInputElement;

  $: alert_message = local_alert ?? alert;

  onMount(async () => {
    try {
      maps = await fetch_map_manifest();
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      manifest_error = `Failed to load map list: ${message}`;
    } finally {
      loading = false;
    }
  });

  function dismiss_alert(): void {
    local_alert = null;
    on_dismiss_alert();
  }

  function handle_window_key(event: KeyboardEvent): void {
    if (
      alert_message !== null &&
      (event.key === 'Enter' || event.key === 'Escape')
    ) {
      event.preventDefault();
      dismiss_alert();
    }
  }

  function create_new(): void {
    on_start(new RailwaySystem(), null);
  }

  function open_existing(): void {
    file_input?.click();
  }

  async function on_file_selected(event: Event): Promise<void> {
    const input = event.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) {
      return;
    }
    input.value = '';
    const railway = new RailwaySystem();
    try {
      const text = await file.text();
      load_railway_from_text(railway, text);
      on_start(railway, file.name);
    } catch {
      local_alert = `Failed to load file: ${file.name}`;
    }
  }

  async function choose_map(entry: MapManifestEntry): Promise<void> {
    if (loading_map !== null) {
      return;
    }
    loading_map = entry.name;
    const railway = new RailwaySystem();
    try {
      await load_railway_from_url(railway, entry.url);
      on_start(railway, entry.url);
    } catch {
      local_alert = `Failed to load file: ${entry.url}`;
    } finally {
      loading_map = null;
    }
  }

  function quit(): void {
    local_alert = 'Close the browser tab to exit the simulator.';
  }
</script>

<svelte:window on:keydown={handle_window_key} />

<div class="home-screen">
  <header class="home-header">
    <h1>Rail Simulator</h1>
    <p>Plan railway networks, build infrastructure, and run simulations.</p>
  </header>

  <div class="home-body">
    <aside class="home-sidebar">
      <h2>Start a project</h2>
      <button
        type="button"
        class="home-button home-button-primary"
        on:click={create_new}
      >
        Create new project
      </button>
      <p class="home-hint">Start with an empty railway network</p>

      <button
        type="button"
        class="home-button home-button-secondary"
        on:click={open_existing}
      >
        Open existing project
      </button>
      <p class="home-hint">Load a saved JSON project</p>

      <button type="button" class="home-button home-button-quit" on:click={quit}>
        Exit
      </button>

      <input
        class="hidden-file-input"
        type="file"
        accept=".json,application/json"
        bind:this={file_input}
        on:change={on_file_selected}
      />
    </aside>

    <section class="maps-panel">
      <div class="maps-header">
        <div>
          <h2>Recent projects</h2>
          <p class="maps-count">{maps.length} available</p>
        </div>
        {#if maps.length > 12}
          <span class="scroll-hint">Scroll to browse all projects</span>
        {/if}
      </div>

      {#if manifest_error !== null}
        <p class="maps-error">{manifest_error}</p>
      {/if}

      {#if loading}
        <p class="maps-empty">Loading projects…</p>
      {:else if maps.length === 0}
        <p class="maps-empty">No projects found</p>
      {:else}
        <div class="map-grid">
          {#each maps as entry, index (entry.name)}
            <button
              type="button"
              class="map-card"
              disabled={loading_map !== null}
              on:click={() => void choose_map(entry)}
            >
              <span class="map-badge">{index + 1}</span>
              <span class="map-title">{entry.title}</span>
            </button>
          {/each}
        </div>
      {/if}
    </section>
  </div>

  {#if alert_message !== null}
    <!-- svelte-ignore a11y_click_events_have_key_events a11y_no_static_element_interactions -->
    <div class="modal-overlay home-alert-overlay" role="presentation" on:click={dismiss_alert}>
      <div class="home-alert-box" role="alert">
        <h2>Notice</h2>
        <p>{alert_message}</p>
        <span>Click anywhere to dismiss</span>
      </div>
    </div>
  {/if}
</div>
