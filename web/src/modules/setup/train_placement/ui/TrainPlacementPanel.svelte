<script lang="ts">
  import { Config } from '../../../../core/config/config';
  import type {
    AppController,
    AppUiSnapshot,
  } from '../../../../shared/controllers/app_controller';
  import { TrainPlacementTool } from '../models/train_placement_state';

  let {
    controller,
    snapshot,
  }: {
    controller: AppController;
    snapshot: AppUiSnapshot;
  } = $props();

  const placement = $derived(snapshot.train_placement);

  function format_value(value: number, unit: string): string {
    const text = Number.isInteger(value) ? `${value}` : value.toFixed(1);
    return unit === '' ? text : `${text} ${unit}`;
  }
</script>

{#if placement}
  <div class="inspector-content">
    {#if placement.tool === null}
      <div class="inspector-header">
        <h2 class="panel-title">Properties</h2>
      </div>
      <div class="inspector-empty">
        <p>Select a tool from the left rail to configure it.</p>
      </div>
    {:else}
      <div class="inspector-header">
        <h2 class="panel-title">
          {placement.tool === TrainPlacementTool.PLACE_TRAIN
            ? 'Train Placement'
            : 'Train Removal'}
        </h2>
      </div>
      <div class="panel train-placement-panel">
        {#if placement.tool === TrainPlacementTool.PLACE_TRAIN}
          <div class="train-param-grid">
            <div class="param-control">
              <span class="param-label">Max Speed</span>
              <div class="stepper">
                <button
                  type="button"
                  class="small-button"
                  disabled={placement.max_speed <= 50}
                  aria-label="Decrease max speed"
                  onclick={() => controller.adjust_train_param('max_speed', -1)}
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
                  onclick={() => controller.adjust_train_param('max_speed', 1)}
                >
                  +
                </button>
              </div>
            </div>

            <div class="param-control">
              <span class="param-label">Car Count</span>
              <div class="stepper">
                <button
                  type="button"
                  class="small-button"
                  disabled={placement.car_count <= 1}
                  aria-label="Decrease car count"
                  onclick={() => controller.adjust_train_param('car_count', -1)}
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
                  onclick={() => controller.adjust_train_param('car_count', 1)}
                >
                  +
                </button>
              </div>
            </div>

            <div class="param-control">
              <span class="param-label">Acceleration</span>
              <div class="stepper">
                <button
                  type="button"
                  class="small-button"
                  disabled={placement.acceleration_in_m_s2 <= 0.1}
                  aria-label="Decrease acceleration"
                  onclick={() => controller.adjust_train_param('accel', -1)}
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
                  onclick={() => controller.adjust_train_param('accel', 1)}
                >
                  +
                </button>
              </div>
            </div>

            <div class="param-control">
              <span class="param-label">Deceleration</span>
              <div class="stepper">
                <button
                  type="button"
                  class="small-button"
                  disabled={placement.deceleration_in_m_s2 <= 0.5}
                  aria-label="Decrease deceleration"
                  onclick={() => controller.adjust_train_param('decel', -1)}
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
                  onclick={() => controller.adjust_train_param('decel', 1)}
                >
                  +
                </button>
              </div>
            </div>
          </div>
          <p class="total-length">
            <span>Total length</span>
            <strong>{placement.total_length} m</strong>
          </p>
        {:else if placement.tool === TrainPlacementTool.REMOVE_TRAIN}
          <p class="panel-text">Click on rail to remove train.</p>
        {/if}
      </div>
    {/if}
  </div>
{/if}
