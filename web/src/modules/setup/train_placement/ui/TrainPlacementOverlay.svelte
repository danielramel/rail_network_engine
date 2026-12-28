<script lang="ts">
  import { Config } from '../../../../core/config/config';
  import { ICON_PATHS } from '../../../../core/config/paths';
  import { icon_url } from '../../../../core/graphics/icon_loader';
  import type {
    AppController,
    AppUiSnapshot,
  } from '../../../../shared/controllers/app_controller';
  import { TrainPlacementTool } from '../models/train_placement_state';

  export let controller: AppController;
  export let snapshot: AppUiSnapshot;

  const tools = [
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

  $: placement = snapshot.train_placement;

  function format_value(value: number, unit: string): string {
    const text = Number.isInteger(value) ? `${value}` : value.toFixed(1);
    return unit === '' ? text : `${text} ${unit}`;
  }
</script>

{#if placement}
  <div class="train-placement-buttons">
    {#each tools as tool (tool.value)}
      <button
        type="button"
        class="icon-button tool-button"
        class:selected={placement.tool === tool.value}
        class:selected-bulldoze={placement.tool === tool.value &&
          tool.value === TrainPlacementTool.REMOVE_TRAIN}
        title={tool.label}
        aria-label={tool.label}
        on:click={() => controller.switch_train_placement_tool(tool.value)}
      >
        <img
          src={icon_url(ICON_PATHS[tool.icon])}
          alt=""
          draggable="false"
        />
      </button>
    {/each}
  </div>

  {#if placement.tool !== null}
    <div class="panel train-placement-panel">
      {#if placement.tool === TrainPlacementTool.PLACE_TRAIN}
        <h2 class="panel-title yellow">Train Placement</h2>
        <div class="train-param-grid">
          <div class="param-control">
            <span class="param-label">Max Speed:</span>
            <div class="stepper">
              <button
                type="button"
                class="small-button"
                disabled={placement.max_speed <= 50}
                aria-label="Decrease max speed"
                on:click={() => controller.adjust_train_param('max_speed', -1)}
              >
                -
              </button>
              <span class="stepper-value yellow">
                {format_value(placement.max_speed, 'km/h')}
              </span>
              <button
                type="button"
                class="small-button"
                disabled={placement.max_speed >= 300}
                aria-label="Increase max speed"
                on:click={() => controller.adjust_train_param('max_speed', 1)}
              >
                +
              </button>
            </div>
          </div>

          <div class="param-control">
            <span class="param-label">Car Count:</span>
            <div class="stepper">
              <button
                type="button"
                class="small-button"
                disabled={placement.car_count <= 1}
                aria-label="Decrease car count"
                on:click={() => controller.adjust_train_param('car_count', -1)}
              >
                -
              </button>
              <span class="stepper-value yellow">
                {format_value(placement.car_count, '')}
              </span>
              <button
                type="button"
                class="small-button"
                disabled={placement.car_count >= Config.MAX_TRAIN_CAR_COUNT}
                aria-label="Increase car count"
                on:click={() => controller.adjust_train_param('car_count', 1)}
              >
                +
              </button>
            </div>
          </div>

          <div class="param-control">
            <span class="param-label">Acceleration:</span>
            <div class="stepper">
              <button
                type="button"
                class="small-button"
                disabled={placement.acceleration_in_m_s2 <= 0.1}
                aria-label="Decrease acceleration"
                on:click={() => controller.adjust_train_param('accel', -1)}
              >
                -
              </button>
              <span class="stepper-value yellow">
                {format_value(placement.acceleration_in_m_s2, 'm/s²')}
              </span>
              <button
                type="button"
                class="small-button"
                disabled={placement.acceleration_in_m_s2 >= 2.0}
                aria-label="Increase acceleration"
                on:click={() => controller.adjust_train_param('accel', 1)}
              >
                +
              </button>
            </div>
          </div>

          <div class="param-control">
            <span class="param-label">Deceleration:</span>
            <div class="stepper">
              <button
                type="button"
                class="small-button"
                disabled={placement.deceleration_in_m_s2 <= 0.5}
                aria-label="Decrease deceleration"
                on:click={() => controller.adjust_train_param('decel', -1)}
              >
                -
              </button>
              <span class="stepper-value yellow">
                {format_value(placement.deceleration_in_m_s2, 'm/s²')}
              </span>
              <button
                type="button"
                class="small-button"
                disabled={placement.deceleration_in_m_s2 >= 3.0}
                aria-label="Increase deceleration"
                on:click={() => controller.adjust_train_param('decel', 1)}
              >
                +
              </button>
            </div>
          </div>
        </div>
        <p class="total-length">
          Total Length: {placement.total_length} m
        </p>
      {:else if placement.tool === TrainPlacementTool.REMOVE_TRAIN}
        <h2 class="panel-title yellow">Train Removal</h2>
        <p class="panel-text">Click on rail to remove train.</p>
      {/if}
    </div>
  {/if}
{/if}
