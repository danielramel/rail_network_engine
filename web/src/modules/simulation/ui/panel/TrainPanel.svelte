<script lang="ts">
  import { Color, type Rgb } from '../../../../core/config/color';
  import { rgb } from '../../../../lib/color';
  import type { AppController } from '../../../../shared/controllers/app_controller';
  import type { TrainPanelSnapshot } from './train_panel';

  let {
    controller,
    panel,
  }: {
    controller: AppController;
    panel: TrainPanelSnapshot;
  } = $props();

  let hovered = $state<string | null>(null);

  const stops = $derived(panel.remaining_stops);
  const first_color = $derived(panel.is_late ? Color.RED : Color.GREEN);
  const earlier_stops = $derived(
    stops.length > 1 ? stops.slice(0, Math.min(3, stops.length - 1)) : [],
  );
  const last_stop = $derived(
    stops.length > 0 ? stops[stops.length - 1] : null,
  );

  function button_style(action: string, color: Rgb): string {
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

  function on_panel_keydown(event: KeyboardEvent): void {
    if (event.target !== event.currentTarget) {
      return;
    }
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      select_panel();
    }
  }

  function close_panel(event: MouseEvent): void {
    event.stopPropagation();
    controller.simulation_close_panel(panel.train_id);
  }

  function run_action(event: MouseEvent, action: () => void): void {
    event.stopPropagation();
    action();
  }
</script>

<div
  class={{ 'train-panel': true, selected: panel.selected }}
  style="--panel-accent: {rgb(panel.border_color)};"
  role="button"
  tabindex="0"
  aria-pressed={panel.selected}
  onclick={select_panel}
  onkeydown={on_panel_keydown}
>
  <div class="train-panel-header">
    <div class="train-panel-heading">
      <div
        class="train-panel-schedule-code"
        style="color: {rgb(panel.schedule_color_rgb)};"
      >
        {panel.schedule_code}
      </div>
      <div class="train-panel-speed">{panel.speed_text}</div>
    </div>

    <button
      type="button"
      class="train-panel-close"
      aria-label="Close train panel"
      onclick={close_panel}
    >
      ×
    </button>
  </div>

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

  <div class="train-panel-actions">
    {#if panel.live}
      <button
        type="button"
        class="train-action-button train-shutdown-button"
        style={button_style('shutdown', panel.can_shutdown ? Color.RED : Color.DARKGREY)}
        onmouseenter={() => (hovered = 'shutdown')}
        onmouseleave={() => (hovered = null)}
        onclick={(event) =>
          run_action(event, () => controller.simulation_shutdown_train(panel.train_id))}
      >
        Shut Down
      </button>
    {:else}
      <button
        type="button"
        class="train-action-button train-startup-button"
        style={button_style('startup', Color.GREEN)}
        onmouseenter={() => (hovered = 'startup')}
        onmouseleave={() => (hovered = null)}
        onclick={(event) =>
          run_action(event, () => controller.simulation_start_train(panel.train_id))}
      >
        Startup
      </button>
      <button
        type="button"
        class="train-action-button train-reverse-button"
        style={button_style('reverse', Color.YELLOW)}
        onmouseenter={() => (hovered = 'reverse')}
        onmouseleave={() => (hovered = null)}
        onclick={(event) =>
          run_action(event, () => controller.simulation_reverse_train(panel.train_id))}
      >
        Reverse
      </button>
      {#if panel.has_schedule}
        <button
          type="button"
          class="train-action-button train-change-schedule-button"
          style={button_style('change', Color.GREY)}
          onmouseenter={() => (hovered = 'change')}
          onmouseleave={() => (hovered = null)}
          onclick={(event) =>
            run_action(event, () =>
              controller.simulation_open_schedule_selector(panel.train_id))}
        >
          Change Schedule
        </button>
        <button
          type="button"
          class="train-action-button train-remove-schedule-button"
          style={button_style('remove', Color.RED)}
          onmouseenter={() => (hovered = 'remove')}
          onmouseleave={() => (hovered = null)}
          onclick={(event) =>
            run_action(event, () =>
              controller.simulation_remove_schedule(panel.train_id))}
        >
          Remove Schedule
        </button>
      {:else}
        <button
          type="button"
          class="train-action-button train-add-schedule-button"
          style={button_style('add', Color.GREY)}
          onmouseenter={() => (hovered = 'add')}
          onmouseleave={() => (hovered = null)}
          onclick={(event) =>
            run_action(event, () =>
              controller.simulation_open_schedule_selector(panel.train_id))}
        >
          Add Schedule
        </button>
      {/if}
    {/if}
  </div>
</div>
