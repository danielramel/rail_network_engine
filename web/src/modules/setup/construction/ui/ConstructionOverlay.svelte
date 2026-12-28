<script lang="ts">
  import { Config } from '../../../../core/config/config';
  import { ICON_PATHS } from '../../../../core/config/paths';
  import { icon_url } from '../../../../core/graphics/icon_loader';
  import type {
    AppController,
    AppUiSnapshot,
  } from '../../../../shared/controllers/app_controller';
  import { ConstructionTool } from '../models/construction_state';

  export let controller: AppController;
  export let snapshot: AppUiSnapshot;

  const tools = [
    { value: ConstructionTool.RAIL, icon: 'RAIL', label: 'Track (1)' },
    { value: ConstructionTool.TUNNEL, icon: 'TUNNEL', label: 'Tunnel (2)' },
    { value: ConstructionTool.SIGNAL, icon: 'SIGNAL', label: 'Signal (3)' },
    { value: ConstructionTool.STATION, icon: 'STATION', label: 'Station (4)' },
    { value: ConstructionTool.PLATFORM, icon: 'PLATFORM', label: 'Platform (5)' },
    { value: ConstructionTool.BULLDOZE, icon: 'BULLDOZE', label: 'Bulldoze (0)' },
  ];

  $: construction = snapshot.construction;
</script>

{#if construction}
  <div class="construction-buttons">
    {#each tools as tool (tool.value)}
      <button
        type="button"
        class="icon-button tool-button"
        class:bulldoze={tool.value === ConstructionTool.BULLDOZE}
        class:selected={construction.tool === tool.value}
        class:selected-bulldoze={construction.tool === tool.value &&
          tool.value === ConstructionTool.BULLDOZE}
        title={tool.label}
        aria-label={tool.label}
        on:click={() => controller.switch_construction_tool(tool.value)}
      >
        <img
          src={icon_url(ICON_PATHS[tool.icon])}
          alt=""
          draggable="false"
        />
      </button>
    {/each}
  </div>

  {#if construction.tool !== null}
    <div class="panel construction-panel">
      {#if construction.tool === ConstructionTool.RAIL}
        <h2 class="panel-title yellow">Track Construction</h2>
        <div class="panel-row">
          <span class="panel-label">Track speed:</span>
          <div class="stepper">
            <button
              type="button"
              class="small-button"
              disabled={construction.track_speed <= Config.MIN_TRACK_SPEED}
              aria-label="Decrease track speed"
              on:click={() =>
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
              on:click={() =>
                controller.adjust_track_speed(Config.TRACK_SPEED_INCREMENT)}
            >
              +
            </button>
          </div>
        </div>
        <div class="panel-row">
          <span class="panel-label">Track length:</span>
          <div class="toggle-group">
            <button
              type="button"
              class="toggle-button"
              class:selected={construction.track_length ===
                Config.SHORT_SECTION_LENGTH}
              on:click={() =>
                controller.set_track_length(Config.SHORT_SECTION_LENGTH)}
            >
              {Config.SHORT_SECTION_LENGTH} m
            </button>
            <button
              type="button"
              class="toggle-button"
              class:selected={construction.track_length ===
                Config.LONG_SECTION_LENGTH}
              on:click={() =>
                controller.set_track_length(Config.LONG_SECTION_LENGTH)}
            >
              {Config.LONG_SECTION_LENGTH} m
            </button>
          </div>
        </div>
      {:else if construction.tool === ConstructionTool.TUNNEL}
        <h2 class="panel-title yellow">Tunnel Construction</h2>
        <div class="panel-row">
          <span class="panel-label">Track speed:</span>
          <div class="stepper">
            <button
              type="button"
              class="small-button"
              disabled={construction.track_speed <= Config.MIN_TRACK_SPEED}
              aria-label="Decrease track speed"
              on:click={() =>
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
              on:click={() =>
                controller.adjust_track_speed(Config.TRACK_SPEED_INCREMENT)}
            >
              +
            </button>
          </div>
        </div>
        <div class="panel-row">
          <span class="panel-label">Track length:</span>
          <div class="toggle-group">
            <button
              type="button"
              class="toggle-button"
              class:selected={construction.track_length ===
                Config.SHORT_SECTION_LENGTH}
              on:click={() =>
                controller.set_track_length(Config.SHORT_SECTION_LENGTH)}
            >
              50 m
            </button>
            <button
              type="button"
              class="toggle-button"
              class:selected={construction.track_length ===
                Config.LONG_SECTION_LENGTH}
              on:click={() =>
                controller.set_track_length(Config.LONG_SECTION_LENGTH)}
            >
              500 m
            </button>
          </div>
        </div>
      {:else if construction.tool === ConstructionTool.SIGNAL}
        <h2 class="panel-title yellow">Signal Placement</h2>
        <p class="panel-text">Click on rail to place signal.</p>
        <p class="panel-text">Click again to toggle direction.</p>
      {:else if construction.tool === ConstructionTool.STATION}
        <h2 class="panel-title yellow">Station Placement</h2>
        <p class="panel-text">Click to place station.</p>
        <p class="panel-text">Click on station to move it.</p>
      {:else if construction.tool === ConstructionTool.PLATFORM}
        <h2 class="panel-title yellow">Platform Placement</h2>
        <p class="panel-text">Click on rail to place platform, then</p>
        <p class="panel-text">connect it to already existing station.</p>
        <div class="panel-row">
          <span class="panel-label">Length:</span>
          <div class="stepper">
            <button
              type="button"
              class="small-button"
              disabled={construction.platform_edge_count <= 2}
              aria-label="Decrease platform length"
              on:click={() => controller.adjust_platform_length(-1)}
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
              on:click={() => controller.adjust_platform_length(1)}
            >
              +
            </button>
          </div>
        </div>
      {:else if construction.tool === ConstructionTool.BULLDOZE}
        <h2 class="panel-title yellow">Bulldoze</h2>
        <p class="panel-text">Click on element to remove it.</p>
      {/if}
    </div>
  {/if}
{/if}
