<script lang="ts">
  import { ICON_PATHS } from '../../../core/config/paths';
  import { icon_url } from '../../../core/graphics/icon_loader';
  import type {
    AppController,
    AppUiSnapshot,
  } from '../../../shared/controllers/app_controller';
  import ZoomButton from '../../../shared/ui/components/ZoomButton.svelte';
  import ConstructionOverlay from '../construction/ui/ConstructionOverlay.svelte';
  import TrainPlacementOverlay from '../train_placement/ui/TrainPlacementOverlay.svelte';
  import { SetupView } from '../setup_state';

  export let controller: AppController;
  export let snapshot: AppUiSnapshot;

  const mode_entries = [
    {
      mode: SetupView.CONSTRUCTION,
      icon: 'CONSTRUCTION',
      label: 'Construction (C)',
    },
    {
      mode: SetupView.TRAIN_PLACEMENT,
      icon: 'TRAIN_PLACEMENT',
      label: 'Train placement (T)',
    },
  ];

  $: save_icon_key = snapshot.save_flash
    ? 'SAVED'
    : snapshot.is_saved
      ? 'SAVE'
      : 'UNSAVED';
</script>

<div class="setup-overlay">
  <button
    type="button"
    class="icon-button setup-button timetable-button"
    title="Timetable (R)"
    aria-label="Timetable"
    on:click={() => controller.open_timetable()}
  >
    <img src={icon_url(ICON_PATHS.timetable)} alt="" draggable="false" />
  </button>

  <button
    type="button"
    class="icon-button setup-button save-button"
    title="Save (Ctrl+S)"
    aria-label="Save"
    on:click={() => void controller.save(true)}
  >
    <img src={icon_url(ICON_PATHS[save_icon_key])} alt="" draggable="false" />
  </button>

  <button
    type="button"
    class="icon-button setup-button open-button"
    title="Open (Ctrl+O)"
    aria-label="Open"
    on:click={() => void controller.open()}
  >
    <img src={icon_url(ICON_PATHS.OPEN)} alt="" draggable="false" />
  </button>

  <button
    type="button"
    class="icon-button setup-button exit-button"
    title="Exit"
    aria-label="Exit"
    on:click={() => void controller.exit()}
  >
    <img src={icon_url(ICON_PATHS.EXIT)} alt="" draggable="false" />
  </button>

  <button
    type="button"
    class="start-button"
    on:click={() => controller.start_simulation()}
  >
    Start
  </button>

  <div class="setup-mode-selector">
    {#each mode_entries as entry (entry.mode)}
      <button
        type="button"
        class="icon-button mode-selector-button"
        class:selected={snapshot.setup_view === entry.mode}
        title={entry.label}
        aria-label={entry.label}
        on:click={() => controller.set_setup_view(entry.mode)}
      >
        <img
          src={icon_url(ICON_PATHS[entry.icon])}
          alt=""
          draggable="false"
        />
      </button>
    {/each}
  </div>

  {#if snapshot.zoom_visible}
    <ZoomButton
      percent={snapshot.zoom_percent}
      on_reset={() => controller.reset_camera()}
    />
  {/if}

  {#if snapshot.setup_view === SetupView.CONSTRUCTION && snapshot.construction}
    <ConstructionOverlay {controller} {snapshot} />
  {:else if snapshot.train_placement}
    <TrainPlacementOverlay {controller} {snapshot} />
  {/if}
</div>
