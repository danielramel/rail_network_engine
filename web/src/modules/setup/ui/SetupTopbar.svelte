<script lang="ts">
  import { ICON_PATHS } from '../../../core/config/paths';
  import { icon_url } from '../../../core/graphics/icon_loader';
  import type {
    AppController,
    AppUiSnapshot,
  } from '../../../shared/controllers/app_controller';

  let {
    controller,
    snapshot,
  }: {
    controller: AppController;
    snapshot: AppUiSnapshot;
  } = $props();

  const save_icon_key = $derived(
    snapshot.save_flash
      ? 'SAVED'
      : snapshot.is_saved
        ? 'SAVE'
        : 'UNSAVED',
  );
  const save_label = $derived(snapshot.save_flash ? 'Saved' : 'Save');
</script>

<div class="topbar-actions">
  <button
    type="button"
    class="topbar-button timetable-button"
    title="Timetable (R)"
    onclick={() => controller.open_timetable()}
  >
    <img src={icon_url(ICON_PATHS.timetable)} alt="" draggable="false" />
    <span>Timetable</span>
  </button>

  <button
    type="button"
    class="topbar-button save-button"
    title="Save (Ctrl+S)"
    onclick={() => void controller.save(true)}
  >
    <img src={icon_url(ICON_PATHS[save_icon_key])} alt="" draggable="false" />
    <span>{save_label}</span>
    {#if !snapshot.is_saved}
      <span class="unsaved-dot" aria-label="Unsaved changes" title="Unsaved changes"></span>
    {/if}
  </button>

  <button
    type="button"
    class="topbar-button open-button"
    title="Open (Ctrl+O)"
    onclick={() => void controller.open()}
  >
    <img src={icon_url(ICON_PATHS.OPEN)} alt="" draggable="false" />
    <span>Open</span>
  </button>

  <button
    type="button"
    class="topbar-button exit-button"
    title="Exit to home"
    onclick={() => void controller.exit()}
  >
    <img src={icon_url(ICON_PATHS.EXIT)} alt="" draggable="false" />
    <span>Exit</span>
  </button>

  <div class="topbar-divider" aria-hidden="true"></div>

  <button
    type="button"
    class="topbar-button primary start-button"
    title="Start simulation"
    onclick={() => controller.start_simulation()}
  >
    <img src={icon_url(ICON_PATHS.PLAY)} alt="" draggable="false" />
    <span>Start simulation</span>
  </button>
</div>
