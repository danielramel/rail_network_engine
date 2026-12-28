<script lang="ts">
  import { Color, type Rgb } from '../../../../core/config/color';
  import { rgb } from '../../../../lib/color';
  import type { AppController } from '../../../../shared/controllers/app_controller';
  import type { TrainPanelSnapshot } from './train_panel';

  export let controller: AppController;
  export let panel: TrainPanelSnapshot;

  let hovered: string | null = null;

  $: stops = panel.remaining_stops;
  $: first_color = panel.is_late ? Color.RED : Color.GREEN;
  $: earlier_stops =
    stops.length > 1 ? stops.slice(0, Math.min(3, stops.length - 1)) : [];
  $: last_stop = stops.length > 0 ? stops[stops.length - 1] : null;

  function button_style(
    action: string,
    color: Rgb,
  ): string {
    const is_hovered =
      hovered === action && !same_color(color, Color.DARKGREY);
    const bg = is_hovered ? Color.WHITE : color;
    return `background-color: ${rgb(bg)};`;
  }

  function same_color(first: Rgb, second: Rgb): boolean {
    return (
      first[0] === second[0] &&
      first[1] === second[1] &&
      first[2] === second[2]
    );
  }

  function select_panel(): void {
    controller.simulation_select_train(panel.train_id);
  }
</script>

<!-- svelte-ignore a11y_click_events_have_key_events a11y_no_static_element_interactions -->
<div
  class="train-panel"
  class:selected={panel.selected}
  style="left: {150 + panel.index * 420}px; border-color: {rgb(panel.border_color)}; {panel.selected ? `box-shadow: 0 0 0 5px ${rgb(panel.border_color)};` : ''}"
  on:click={select_panel}
>
  <div class="train-panel-speed">{panel.speed_text}</div>
  <div
    class="train-panel-schedule-code"
    style="color: {rgb(panel.schedule_color_rgb)};"
  >
    {panel.schedule_code}
  </div>

  <button
    type="button"
    class="train-panel-close"
    aria-label="Close train panel"
    on:click|stopPropagation={() =>
      controller.simulation_close_panel(panel.train_id)}
  >
    X
  </button>

  <div class="train-panel-stops">
    {#each earlier_stops as stop, index (`${panel.train_id}-stop-${index}`)}
      <div class="train-stop-row">
        <div class="train-stop-indicator">
          <span
            class="train-stop-dot"
            style="background-color: {rgb(index === 0 ? first_color : Color.DARKGREY)};"
          ></span>
          {#if stops.length <= 4 || index < Math.min(3, stops.length) - 1}
            <span class="train-stop-line"></span>
          {/if}
        </div>
        <div class="train-stop-text">
          <div
            class="train-stop-name"
            style="color: {rgb(index === 0 ? first_color : Color.DARKGREY)};"
          >
            {stop.station}
          </div>
          <div class="train-stop-times">
            {stop.arrival} - {stop.departure}
          </div>
        </div>
      </div>
    {/each}

    {#if stops.length > 4}
      <div class="train-stop-ellipsis">•<br />•<br />•</div>
    {/if}

    {#if last_stop}
      <div class="train-stop-row train-stop-last">
        <div class="train-stop-indicator">
          <span
            class="train-stop-dot"
            style="background-color: {rgb(stops.length === 1 ? first_color : Color.DARKGREY)};"
          ></span>
        </div>
        <div class="train-stop-text">
          <div
            class="train-stop-name"
            style="color: {rgb(stops.length === 1 ? Color.WHITE : Color.LIGHTGREY)};"
          >
            {last_stop.station}
          </div>
          <div class="train-stop-times">
            {last_stop.arrival} - {last_stop.departure}
          </div>
        </div>
      </div>
    {/if}
  </div>

  {#if panel.live}
    <button
      type="button"
      class="train-action-button train-shutdown-button"
      style={button_style('shutdown', panel.can_shutdown ? Color.RED : Color.DARKGREY)}
      on:mouseenter={() => (hovered = 'shutdown')}
      on:mouseleave={() => (hovered = null)}
      on:click|stopPropagation={() =>
        controller.simulation_shutdown_train(panel.train_id)}
    >
      Shut Down
    </button>
  {:else}
    <button
      type="button"
      class="train-action-button train-startup-button"
      style={button_style('startup', Color.GREEN)}
      on:mouseenter={() => (hovered = 'startup')}
      on:mouseleave={() => (hovered = null)}
      on:click|stopPropagation={() =>
        controller.simulation_start_train(panel.train_id)}
    >
      Startup
    </button>
    <button
      type="button"
      class="train-action-button train-reverse-button"
      style={button_style('reverse', Color.YELLOW)}
      on:mouseenter={() => (hovered = 'reverse')}
      on:mouseleave={() => (hovered = null)}
      on:click|stopPropagation={() =>
        controller.simulation_reverse_train(panel.train_id)}
    >
      Reverse
    </button>
    {#if panel.has_schedule}
      <button
        type="button"
        class="train-action-button train-change-schedule-button"
        style={button_style('change', Color.GREY)}
        on:mouseenter={() => (hovered = 'change')}
        on:mouseleave={() => (hovered = null)}
        on:click|stopPropagation={() =>
          controller.simulation_open_schedule_selector(panel.train_id)}
      >
        Change Schedule
      </button>
      <button
        type="button"
        class="train-action-button train-remove-schedule-button"
        style={button_style('remove', Color.RED)}
        on:mouseenter={() => (hovered = 'remove')}
        on:mouseleave={() => (hovered = null)}
        on:click|stopPropagation={() =>
          controller.simulation_remove_schedule(panel.train_id)}
      >
        Remove Schedule
      </button>
    {:else}
      <button
        type="button"
        class="train-action-button train-add-schedule-button"
        style={button_style('add', Color.GREY)}
        on:mouseenter={() => (hovered = 'add')}
        on:mouseleave={() => (hovered = null)}
        on:click|stopPropagation={() =>
          controller.simulation_open_schedule_selector(panel.train_id)}
      >
        Add Schedule
      </button>
    {/if}
  {/if}
</div>
