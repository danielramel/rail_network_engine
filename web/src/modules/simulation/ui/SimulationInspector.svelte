<script lang="ts">
  import type {
    AppController,
    AppUiSnapshot,
  } from '../../../shared/controllers/app_controller';
  import TrainPanel from './panel/TrainPanel.svelte';

  let {
    controller,
    snapshot,
  }: {
    controller: AppController;
    snapshot: AppUiSnapshot;
  } = $props();

  const simulation = $derived(snapshot.simulation);
</script>

{#if simulation}
  <div class="inspector-content">
    <div class="inspector-header">
      <h2 class="panel-title">Trains</h2>
      <span class="inspector-count">{simulation.panels.length}</span>
    </div>

    {#if simulation.panels.length === 0}
      <div class="inspector-empty">
        <p>Select a train on the map to open its controls.</p>
      </div>
    {:else}
      <div class="train-panel-list">
        {#each simulation.panels as panel (panel.train_id)}
          <TrainPanel {controller} {panel} />
        {/each}
      </div>
    {/if}
  </div>
{/if}
