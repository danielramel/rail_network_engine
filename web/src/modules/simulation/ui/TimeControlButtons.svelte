<script lang="ts">
  import { ICON_PATHS } from '../../../core/config/paths';
  import { icon_url } from '../../../core/graphics/icon_loader';
  import type { AppController } from '../../../shared/controllers/app_controller';
  import type { TimeControlMode } from '../models/simulation_state';
  import {
    TIME_CONTROL_MODES,
    time_control_mode_name,
  } from './time_control_buttons';

  let {
    controller,
    mode,
  }: {
    controller: AppController;
    mode: TimeControlMode;
  } = $props();

  const buttons = TIME_CONTROL_MODES.map((button_mode) => ({
    mode: button_mode,
    icon: time_control_mode_name(button_mode),
  }));

  function label(button_mode: TimeControlMode): string {
    return time_control_mode_name(button_mode).replaceAll('_', ' ');
  }
</script>

<div class="time-control-buttons">
  {#each buttons as button (button.mode)}
    <button
      type="button"
      class={{
        'time-control-button': true,
        selected: button.mode === mode,
      }}
      title={label(button.mode)}
      aria-label={label(button.mode)}
      aria-pressed={button.mode === mode}
      onclick={() => controller.set_time_control_mode(button.mode)}
    >
      <img
        src={icon_url(ICON_PATHS[button.icon])}
        alt=""
        draggable="false"
      />
    </button>
  {/each}
</div>
