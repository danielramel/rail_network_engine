<script lang="ts">
  import type {
    AppController,
    AppUiSnapshot,
  } from '../../../shared/controllers/app_controller';
  import ZoomButton from '../../../shared/ui/components/ZoomButton.svelte';
  import EndSimulationButton from './EndSimulationButton.svelte';
  import TimeControlButtons from './TimeControlButtons.svelte';
  import TimeDisplay from './TimeDisplay.svelte';
  import TrainPanel from './panel/TrainPanel.svelte';
  import ScheduleSelectorModal from './panel/ScheduleSelectorModal.svelte';

  export let controller: AppController;
  export let snapshot: AppUiSnapshot;

  $: simulation = snapshot.simulation;
</script>

{#if simulation}
  <div class="simulation-overlay">
    <TimeControlButtons controller={controller} mode={simulation.mode} />
    <TimeDisplay time_text={simulation.time_text} />
    <EndSimulationButton
      on_end={() => void controller.request_end_simulation()}
    />

    {#if snapshot.zoom_visible}
      <ZoomButton
        percent={snapshot.zoom_percent}
        on_reset={() => controller.reset_camera()}
      />
    {/if}

    {#each simulation.panels as panel (panel.train_id)}
      <TrainPanel {controller} {panel} />
    {/each}

    {#if simulation.schedule_selector}
      <ScheduleSelectorModal
        {controller}
        modal_state={simulation.schedule_selector}
      />
    {/if}
  </div>
{/if}
