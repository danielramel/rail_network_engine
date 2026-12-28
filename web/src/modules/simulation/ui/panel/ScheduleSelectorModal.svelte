<script lang="ts">
  import { rgb } from '../../../../lib/color';
  import type { AppController } from '../../../../shared/controllers/app_controller';
  import type { ScheduleSelectorModalSnapshot } from '../../simulation_mode';

  export let controller: AppController;
  export let modal_state: ScheduleSelectorModalSnapshot;

  $: selector = modal_state.selector;
  $: train_id = modal_state.train_id;
</script>

<div class="modal-overlay" role="presentation">
  <div
    class="schedule-selector-dialog"
    role="dialog"
    aria-modal="true"
    aria-label="Select Schedule"
  >
    <h2 class="schedule-selector-title">Select a schedule</h2>
    <div class="schedule-selector-columns">
      <div class="schedule-selector-list timetable-list">
        {#each selector.entries as entry (entry.index)}
          <button
            type="button"
            class="schedule-selector-item"
            class:selected={entry.selected}
            style="background-color: {rgb(entry.color_rgb)}; color: black;"
            on:click={() =>
              controller.simulation_select_schedule_timetable(
                train_id,
                entry.index,
              )}
          >
            {entry.label}
          </button>
        {/each}
      </div>

      <div class="schedule-selector-list start-times-list">
        {#if selector.no_start_times}
          <div class="schedule-selector-placeholder">
            (No available start times)
          </div>
        {:else}
          {#each selector.start_times as start_time (start_time.minutes)}
            <button
              type="button"
              class="schedule-selector-item start-time-item"
              class:selected={start_time.selected}
              on:click={() =>
                controller.simulation_select_schedule_start_time(
                  train_id,
                  start_time.minutes,
                )}
            >
              {start_time.label}
            </button>
          {/each}
        {/if}
      </div>
    </div>

    <div class="dialog-actions">
      <button
        type="button"
        disabled={!selector.can_confirm}
        on:click={() => controller.simulation_confirm_schedule(train_id)}
      >
        Confirm Selection
      </button>
      <button
        type="button"
        on:click={() => controller.simulation_cancel_schedule_selector(train_id)}
      >
        Cancel
      </button>
    </div>
  </div>
</div>
