<script lang="ts">
  import { ICON_PATHS } from '../../../core/config/paths';
  import { icon_url } from '../../../core/graphics/icon_loader';
  import type {
    AppController,
    AppUiSnapshot,
  } from '../../../shared/controllers/app_controller';
  import { ConstructionTool } from '../construction/models/construction_state';
  import { TrainPlacementTool } from '../train_placement/models/train_placement_state';
  import { SetupView } from '../setup_state';

  let {
    controller,
    snapshot,
  }: {
    controller: AppController;
    snapshot: AppUiSnapshot;
  } = $props();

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

  const construction_tools = [
    { value: ConstructionTool.RAIL, icon: 'RAIL', label: 'Track (1)' },
    { value: ConstructionTool.TUNNEL, icon: 'TUNNEL', label: 'Tunnel (2)' },
    { value: ConstructionTool.SIGNAL, icon: 'SIGNAL', label: 'Signal (3)' },
    { value: ConstructionTool.STATION, icon: 'STATION', label: 'Station (4)' },
    { value: ConstructionTool.PLATFORM, icon: 'PLATFORM', label: 'Platform (5)' },
    { value: ConstructionTool.BULLDOZE, icon: 'BULLDOZE', label: 'Bulldoze (0)' },
  ];

  const placement_tools = [
    {
      value: TrainPlacementTool.PLACE_TRAIN,
      icon: 'PLACE_TRAIN',
      label: 'Place train (1)',
    },
    {
      value: TrainPlacementTool.REMOVE_TRAIN,
      icon: 'REMOVE_TRAIN',
      label: 'Remove train (2)',
    },
  ];
</script>

<div class="sidebar-section">
  <span class="rail-heading">Mode</span>
  <div class="setup-mode-selector">
    {#each mode_entries as entry (entry.mode)}
      <button
        type="button"
        class={{
          'icon-button': true,
          'mode-selector-button': true,
          selected: snapshot.setup_view === entry.mode,
        }}
        title={entry.label}
        aria-label={entry.label}
        aria-pressed={snapshot.setup_view === entry.mode}
        onclick={() => controller.set_setup_view(entry.mode)}
      >
        <img
          src={icon_url(ICON_PATHS[entry.icon])}
          alt=""
          draggable="false"
        />
      </button>
    {/each}
  </div>
</div>

<div class="sidebar-divider" aria-hidden="true"></div>

<div class="sidebar-section sidebar-tools">
  <span class="rail-heading">Tools</span>

  {#if snapshot.setup_view === SetupView.CONSTRUCTION && snapshot.construction}
    <div class="construction-buttons">
      {#each construction_tools as tool (tool.value)}
        <button
          type="button"
          class={{
            'icon-button': true,
            'tool-button': true,
            bulldoze: tool.value === ConstructionTool.BULLDOZE,
            selected: snapshot.construction.tool === tool.value,
            'selected-bulldoze':
              snapshot.construction.tool === tool.value &&
              tool.value === ConstructionTool.BULLDOZE,
          }}
          title={tool.label}
          aria-label={tool.label}
          aria-pressed={snapshot.construction.tool === tool.value}
          onclick={() => controller.switch_construction_tool(tool.value)}
        >
          <img
            src={icon_url(ICON_PATHS[tool.icon])}
            alt=""
            draggable="false"
          />
        </button>
      {/each}
    </div>
  {:else if snapshot.train_placement}
    <div class="train-placement-buttons">
      {#each placement_tools as tool (tool.value)}
        <button
          type="button"
          class={{
            'icon-button': true,
            'tool-button': true,
            selected: snapshot.train_placement.tool === tool.value,
            'selected-bulldoze':
              snapshot.train_placement.tool === tool.value &&
              tool.value === TrainPlacementTool.REMOVE_TRAIN,
          }}
          title={tool.label}
          aria-label={tool.label}
          aria-pressed={snapshot.train_placement.tool === tool.value}
          onclick={() =>
            controller.switch_train_placement_tool(tool.value)}
        >
          <img
            src={icon_url(ICON_PATHS[tool.icon])}
            alt=""
            draggable="false"
          />
        </button>
      {/each}
    </div>
  {/if}
</div>
