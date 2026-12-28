<script lang="ts">
  import { Config } from '../../../core/config/config';
  import { ICON_PATHS } from '../../../core/config/paths';
  import { icon_url } from '../../../core/graphics/icon_loader';
  import type { AppController } from '../../../shared/controllers/app_controller';
  import type { TimeControlMode } from '../models/simulation_state';
  import {
    TIME_CONTROL_MODES,
    time_control_mode_name,
  } from './time_control_buttons';

  export let controller: AppController;
  export let mode: TimeControlMode;

  const button_margin = Math.floor(Config.BUTTON_SIZE / 5);
  const buttons = TIME_CONTROL_MODES.map((button_mode, index) => {
    const offset = (Config.BUTTON_SIZE + button_margin) * index;
    return {
      mode: button_mode,
      x: button_margin + offset,
      y: button_margin,
      width: Config.BUTTON_SIZE,
      height: Config.BUTTON_SIZE,
      icon: time_control_mode_name(button_mode),
    };
  });

  function label(button_mode: TimeControlMode): string {
    return time_control_mode_name(button_mode).replaceAll('_', ' ');
  }
</script>

<div class="time-control-buttons">
  {#each buttons as button (button.mode)}
    <button
      type="button"
      class="time-control-button"
      class:selected={button.mode === mode}
      style="left: {button.x}px; top: {button.y}px; width: {button.width}px; height: {button.height}px;"
      title={label(button.mode)}
      aria-label={label(button.mode)}
      on:click={() => controller.set_time_control_mode(button.mode)}
    >
      <img
        src={icon_url(ICON_PATHS[button.icon])}
        alt=""
        draggable="false"
      />
    </button>
  {/each}
</div>
