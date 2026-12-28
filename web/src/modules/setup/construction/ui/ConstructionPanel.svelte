<script lang="ts">
  import { Config } from '../../../../core/config/config';
  import type {
    AppController,
    AppUiSnapshot,
  } from '../../../../shared/controllers/app_controller';
  import { ConstructionTool } from '../models/construction_state';

  let {
    controller,
    snapshot,
  }: {
    controller: AppController;
    snapshot: AppUiSnapshot;
  } = $props();

  const construction = $derived(snapshot.construction);

  const panel_title = $derived.by(() => {
    if (!construction) {
      return 'Properties';
    }
    switch (construction.tool) {
      case ConstructionTool.RAIL:
        return 'Track Construction';
      case ConstructionTool.TUNNEL:
        return 'Tunnel Construction';
      case ConstructionTool.SIGNAL:
        return 'Signal Placement';
      case ConstructionTool.STATION:
        return 'Station Placement';
      case ConstructionTool.PLATFORM:
        return 'Platform Placement';
      case ConstructionTool.BULLDOZE:
        return 'Bulldoze';
      default:
        return 'Properties';
    }
  });
</script>

{#if construction}
  <div class="inspector-content">
    {#if construction.tool === null}
      <div class="inspector-header">
        <h2 class="panel-title">Properties</h2>
      </div>
      <div class="inspector-empty">
        <p>Select a tool from the left rail to configure it.</p>
      </div>
    {:else}
      <div class="inspector-header">
        <h2 class="panel-title">{panel_title}</h2>
      </div>
      <div class="panel construction-panel">
        {#if construction.tool === ConstructionTool.RAIL}
          <div class="panel-row">
            <span class="panel-label">Track speed</span>
            <div class="stepper">
              <button
                type="button"
                class="small-button"
                disabled={construction.track_speed <= Config.MIN_TRACK_SPEED}
                aria-label="Decrease track speed"
                onclick={() =>
                  controller.adjust_track_speed(-Config.TRACK_SPEED_INCREMENT)}
              >
                -
              </button>
              <span class="stepper-value yellow">
                {construction.track_speed} km/h
              </span>
              <button
                type="button"
                class="small-button"
                disabled={construction.track_speed >= Config.MAX_TRACK_SPEED}
                aria-label="Increase track speed"
                onclick={() =>
                  controller.adjust_track_speed(Config.TRACK_SPEED_INCREMENT)}
              >
                +
              </button>
            </div>
          </div>
          <div class="panel-row">
            <span class="panel-label">Track length</span>
            <div class="toggle-group">
              <button
                type="button"
                class={{
                  'toggle-button': true,
                  selected:
                    construction.track_length === Config.SHORT_SECTION_LENGTH,
                }}
                onclick={() =>
                  controller.set_track_length(Config.SHORT_SECTION_LENGTH)}
              >
                {Config.SHORT_SECTION_LENGTH} m
              </button>
              <button
                type="button"
                class={{
                  'toggle-button': true,
                  selected:
                    construction.track_length === Config.LONG_SECTION_LENGTH,
                }}
                onclick={() =>
                  controller.set_track_length(Config.LONG_SECTION_LENGTH)}
              >
                {Config.LONG_SECTION_LENGTH} m
              </button>
            </div>
          </div>
        {:else if construction.tool === ConstructionTool.TUNNEL}
          <div class="panel-row">
            <span class="panel-label">Track speed</span>
            <div class="stepper">
              <button
                type="button"
                class="small-button"
                disabled={construction.track_speed <= Config.MIN_TRACK_SPEED}
                aria-label="Decrease track speed"
                onclick={() =>
                  controller.adjust_track_speed(-Config.TRACK_SPEED_INCREMENT)}
              >
                -
              </button>
              <span class="stepper-value yellow">
                {construction.track_speed} km/h
              </span>
              <button
                type="button"
                class="small-button"
                disabled={construction.track_speed >= Config.MAX_TRACK_SPEED}
                aria-label="Increase track speed"
                onclick={() =>
                  controller.adjust_track_speed(Config.TRACK_SPEED_INCREMENT)}
              >
                +
              </button>
            </div>
          </div>
          <div class="panel-row">
            <span class="panel-label">Track length</span>
            <div class="toggle-group">
              <button
                type="button"
                class={{
                  'toggle-button': true,
                  selected:
                    construction.track_length === Config.SHORT_SECTION_LENGTH,
                }}
                onclick={() =>
                  controller.set_track_length(Config.SHORT_SECTION_LENGTH)}
              >
                50 m
              </button>
              <button
                type="button"
                class={{
                  'toggle-button': true,
                  selected:
                    construction.track_length === Config.LONG_SECTION_LENGTH,
                }}
                onclick={() =>
                  controller.set_track_length(Config.LONG_SECTION_LENGTH)}
              >
                500 m
              </button>
            </div>
          </div>
        {:else if construction.tool === ConstructionTool.SIGNAL}
          <p class="panel-text">Click on rail to place signal.</p>
          <p class="panel-text">Click again to toggle direction.</p>
        {:else if construction.tool === ConstructionTool.STATION}
          <p class="panel-text">Click to place station.</p>
          <p class="panel-text">Click on station to move it.</p>
        {:else if construction.tool === ConstructionTool.PLATFORM}
          <p class="panel-text">Click on rail to place platform, then</p>
          <p class="panel-text">connect it to already existing station.</p>
          <div class="panel-row">
            <span class="panel-label">Length</span>
            <div class="stepper">
              <button
                type="button"
                class="small-button"
                disabled={construction.platform_edge_count <= 2}
                aria-label="Decrease platform length"
                onclick={() => controller.adjust_platform_length(-1)}
              >
                -
              </button>
              <span class="stepper-value yellow">
                {construction.platform_edge_count *
                  Config.SHORT_SECTION_LENGTH} m
              </span>
              <button
                type="button"
                class="small-button"
                disabled={construction.platform_edge_count >=
                  Config.MAX_PLATFORM_EDGE_COUNT}
                aria-label="Increase platform length"
                onclick={() => controller.adjust_platform_length(1)}
              >
                +
              </button>
            </div>
          </div>
        {:else if construction.tool === ConstructionTool.BULLDOZE}
          <p class="panel-text">Click on element to remove it.</p>
        {/if}
      </div>
    {/if}
  </div>
{/if}
