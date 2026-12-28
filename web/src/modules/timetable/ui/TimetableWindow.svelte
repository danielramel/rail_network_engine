<script lang="ts">
  import { rgb } from '../../../lib/color';
  import type { AppController } from '../../../shared/controllers/app_controller';
  import type { TimetableUiSnapshot } from '../timetable_manager';

  let {
    controller,
    timetable,
  }: {
    controller: AppController;
    timetable: TimetableUiSnapshot;
  } = $props();
</script>

<div class="modal-overlay timetable-window-overlay" role="presentation">
  <div
    class="timetable-window"
    role="dialog"
    aria-modal="true"
    aria-label="Timetables"
  >
    <div class="timetable-window-topbar">
      <h2>Timetables</h2>
      <div class="timetable-window-actions">
        <button
          type="button"
          class="primary-button"
          onclick={() => controller.open_add_timetable()}
        >
          Add Timetable
        </button>
        <button
          type="button"
          class="close-window-button"
          aria-label="Close timetable window"
          onclick={() => controller.close_timetable()}
        >
          X
        </button>
      </div>
    </div>

    <div class="timetable-table-wrap">
      <table class="timetable-table">
        <thead>
          <tr>
            <th>Code</th>
            <th>timetable</th>
            <th>First</th>
            <th>Last</th>
            <th>Freq</th>
            <th>Edit</th>
            <th>Delete</th>
          </tr>
        </thead>
        <tbody>
          {#each timetable.rows as row (row.index)}
            <tr class="timetable-main-row">
              <td
                class="timetable-code-cell"
                style="background-color: {rgb(row.color_rgb)}; color: black;"
              >
                {row.code}
              </td>
              <td
                class="timetable-summary-cell"
                title="Click to expand/collapse stations"
                onclick={() => controller.toggle_timetable_row(row.index)}
              >
                {row.summary}
              </td>
              <td class="centered-cell">{row.first}</td>
              <td class="centered-cell">{row.last}</td>
              <td class="centered-cell">{row.frequency}</td>
              <td class="centered-cell">
                <button
                  type="button"
                  class="timetable-action-button"
                  onclick={() => controller.open_edit_timetable(row.index)}
                >
                  Edit
                </button>
              </td>
              <td class="centered-cell">
                <button
                  type="button"
                  class="timetable-action-button delete-action"
                  onclick={() => void controller.delete_timetable(row.index)}
                >
                  Delete
                </button>
              </td>
            </tr>

            {#if row.expanded}
              <tr class="timetable-expanded-row">
                <td colspan="7">
                  <table class="timetable-stops-table">
                    <thead>
                      <tr>
                        <th>Station</th>
                        <th>Arrival</th>
                        <th>Departure</th>
                        <th>Travel</th>
                        <th>Stop</th>
                      </tr>
                    </thead>
                    <tbody>
                      {#each row.stop_rows as stop}
                        <tr>
                          <td class="left-cell">{stop.station}</td>
                          <td class="centered-cell">{stop.arrival}</td>
                          <td class="centered-cell">{stop.departure}</td>
                          <td class="centered-cell">{stop.travel}</td>
                          <td class="centered-cell">{stop.stop}</td>
                        </tr>
                      {/each}
                    </tbody>
                  </table>
                </td>
              </tr>
            {/if}
          {/each}
        </tbody>
      </table>
    </div>
  </div>
</div>
