<script lang="ts">
  import { Color } from '../../../core/config/color';
  import { rgb } from '../../../lib/color';
  import type { AppController } from '../../../shared/controllers/app_controller';
  import type { TimetableEditorSnapshot } from '../timetable_editor';

  let {
    controller,
    editor,
  }: {
    controller: AppController;
    editor: TimetableEditorSnapshot;
  } = $props();

  function update_code(event: Event): void {
    controller.set_timetable_editor_code(
      (event.currentTarget as HTMLInputElement).value,
    );
  }

  function update_color(event: Event): void {
    controller.set_timetable_editor_color(
      (event.currentTarget as HTMLSelectElement).value,
    );
  }

  function update_first_train_time(event: Event): void {
    controller.set_timetable_editor_first_train_time(
      (event.currentTarget as HTMLInputElement).value,
    );
  }

  function update_last_train_time(event: Event): void {
    controller.set_timetable_editor_last_train_time(
      (event.currentTarget as HTMLInputElement).value,
    );
  }

  function update_frequency(event: Event): void {
    controller.set_timetable_editor_frequency(
      Number.parseInt((event.currentTarget as HTMLSelectElement).value, 10),
    );
  }

  function update_station(index: number, event: Event): void {
    const value = (event.currentTarget as HTMLSelectElement).value;
    controller.set_timetable_editor_station(
      index,
      value === '' ? null : Number.parseInt(value, 10),
    );
  }

  function parse_number_input(event: Event): number {
    const value = (event.currentTarget as HTMLInputElement).valueAsNumber;
    if (!Number.isFinite(value)) {
      return 0;
    }
    return Math.max(0, Math.min(999, Math.trunc(value)));
  }

  function update_travel_time(index: number, event: Event): void {
    controller.set_timetable_editor_travel_time(
      index,
      parse_number_input(event),
    );
  }

  function update_stop_time(index: number, event: Event): void {
    controller.set_timetable_editor_stop_time(
      index,
      parse_number_input(event),
    );
  }
</script>

<div class="modal-overlay timetable-editor-overlay" role="presentation">
  <div
    class="timetable-editor-dialog"
    role="dialog"
    aria-modal="true"
    aria-label={editor.title}
  >
    <h2>{editor.title}</h2>

    <div class="timetable-editor-form">
      <div class="editor-field-group">
        <label>
          Code:
          <input
            type="text"
            value={editor.code}
            placeholder="Enter timetable code"
            autocomplete="off"
            oninput={update_code}
          />
        </label>
        <label class="color-field">
          Color:
          <span
            class="color-swatch"
            style="background-color: {rgb(Color.get(editor.color))};"
          ></span>
          <select value={editor.color} onchange={update_color}>
            {#each editor.colors as color_name (color_name)}
              <option value={color_name}>{color_name}</option>
            {/each}
          </select>
        </label>
      </div>

      <div class="editor-field-group">
        <label>
          First Train:
          <input
            type="time"
            value={editor.first_train_time}
            oninput={update_first_train_time}
          />
        </label>
        <label>
          Last Train:
          <input
            type="time"
            value={editor.last_train_time}
            oninput={update_last_train_time}
          />
        </label>
        <label>
          Frequency:
          <select value={editor.frequency} onchange={update_frequency}>
            {#each editor.frequencies as frequency (frequency)}
              <option value={frequency}>{frequency}</option>
            {/each}
          </select>
        </label>
      </div>

      <div class="timetable-editor-table-wrap">
        <table class="timetable-editor-table">
          <thead>
            <tr>
              <th>#</th>
              <th>Station</th>
              <th>Travel time</th>
              <th>Stop time</th>
              <th>Arrival Time</th>
              <th>Departure Time</th>
            </tr>
          </thead>
          <tbody>
            {#each editor.rows as row, index (row.row_number)}
              <tr>
                <td
                  class={{
                    'row-selector-cell': true,
                    'selected-row': row.selected,
                  }}
                  onclick={() => controller.select_timetable_editor_row(index)}
                >
                  {row.indicator}
                </td>
                <td>
                  <select
                    value={row.station_id === null ? '' : row.station_id}
                    onchange={(event) => update_station(index, event)}
                  >
                    <option value="">--</option>
                    {#each editor.stations as station (station.id)}
                      <option value={station.id}>{station.name}</option>
                    {/each}
                  </select>
                </td>
                <td class="centered-cell">
                  {#if row.show_travel}
                    <input
                      type="number"
                      min="0"
                      max="999"
                      value={row.travel_time ?? 0}
                      oninput={(event) => update_travel_time(index, event)}
                    />
                  {/if}
                </td>
                <td class="centered-cell">
                  {#if row.show_stop}
                    <input
                      type="number"
                      min="0"
                      max="999"
                      value={row.stop_time ?? 0}
                      oninput={(event) => update_stop_time(index, event)}
                    />
                  {/if}
                </td>
                <td class="centered-cell">{row.arrival}</td>
                <td class="centered-cell">{row.departure}</td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>

      <div class="timetable-editor-row-controls">
        <button
          type="button"
          class="row-add-button"
          title="Add station row below"
          aria-label="Add station row below"
          onclick={() => controller.add_timetable_editor_row()}
        >
          +
        </button>
        <button
          type="button"
          class="row-remove-button"
          title="Remove selected station"
          aria-label="Remove selected station"
          onclick={() => controller.remove_timetable_editor_row()}
        >
          −
        </button>
      </div>

      <div class="dialog-actions">
        <button
          type="button"
          class="primary-button"
          onclick={() => controller.submit_timetable_editor()}
        >
          OK
        </button>
        <button
          type="button"
          class="secondary-button"
          onclick={() => controller.close_timetable_editor()}
        >
          Cancel
        </button>
      </div>
    </div>
  </div>
</div>
