<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import { Config } from './core/config/config';
  import {
    LOGICAL_HEIGHT,
    LOGICAL_WIDTH,
    Renderer,
    configure_canvas,
  } from './core/graphics/renderer';
  import { SimEventType } from './core/models/event';
  import { Position } from './core/models/geometry/position';
  import type { RailwaySystem } from './core/models/railway/railway_system';
  import SetupOverlay from './modules/setup/ui/SetupOverlay.svelte';
  import SimulationOverlay from './modules/simulation/ui/SimulationOverlay.svelte';
  import TimetableWindow from './modules/timetable/ui/TimetableWindow.svelte';
  import TimetableEditorModal from './modules/timetable/ui/TimetableEditorModal.svelte';
  import {
    AppController,
    type AppUiSnapshot,
  } from './shared/controllers/app_controller';
  import { FixedStepLoop } from './shared/controllers/app_loop';
  import { AppPhase } from './shared/models/app_state';
  import { BrowserSetupFileIO } from './shared/ui/services/app_io';
  import { ModalService } from './shared/ui/services/modal_service';
  import ModalHost from './shared/ui/components/ModalHost.svelte';

  export let initial_railway: RailwaySystem;
  export let filepath: string | null;
  export let on_exit: () => void;

  let stage: HTMLDivElement;
  let canvas: HTMLCanvasElement;
  let controller: AppController | null = null;
  let snapshot: AppUiSnapshot | null = null;
  let ui_scale = 1;
  $: timetable_state = snapshot?.timetable ?? null;

  const modal = new ModalService();
  const loop = new FixedStepLoop(Config.FPS, 5);
  let animation_id = 0;
  let previous_time = 0;
  let resize_observer: ResizeObserver | null = null;
  let dpr_media: MediaQueryList | null = null;
  let on_dpr_change: (() => void) | null = null;

  function to_logical(client_x: number, client_y: number): Position {
    const rect = canvas.getBoundingClientRect();
    const width = rect.width > 0 ? rect.width : LOGICAL_WIDTH;
    const height = rect.height > 0 ? rect.height : LOGICAL_HEIGHT;
    return new Position(
      ((client_x - rect.left) / width) * LOGICAL_WIDTH,
      ((client_y - rect.top) / height) * LOGICAL_HEIGHT,
    );
  }

  function pointer_button(button: number): number {
    if (button === 0) {
      return 1;
    }
    if (button === 1) {
      return 2;
    }
    if (button === 2) {
      return 3;
    }
    return button;
  }

  function on_pointer_down(event: PointerEvent): void {
    if (!controller) {
      return;
    }
    event.preventDefault();
    try {
      canvas.setPointerCapture(event.pointerId);
    } catch {
      // Pointer capture is optional.
    }
    const pos = to_logical(event.clientX, event.clientY);
    const sim_event = controller.input.mouse_down(
      pointer_button(event.button),
      pos,
      event.shiftKey,
      event.ctrlKey,
    );
    controller.dispatch_event(sim_event);
  }

  function on_pointer_move(event: PointerEvent): void {
    if (!controller) {
      return;
    }
    const pos = to_logical(event.clientX, event.clientY);
    const sim_event = controller.input.mouse_move(
      pos,
      event.shiftKey,
      event.ctrlKey,
    );
    controller.dispatch_event(sim_event);
  }

  function on_pointer_up(event: PointerEvent): void {
    if (!controller) {
      return;
    }
    event.preventDefault();
    const pos = to_logical(event.clientX, event.clientY);
    const sim_event = controller.input.mouse_up(
      pointer_button(event.button),
      pos,
      event.shiftKey,
      event.ctrlKey,
    );
    controller.dispatch_event(sim_event);
    try {
      canvas.releasePointerCapture(event.pointerId);
    } catch {
      // Pointer capture is optional.
    }
  }

  function on_pointer_cancel(event: PointerEvent): void {
    try {
      canvas.releasePointerCapture(event.pointerId);
    } catch {
      // Pointer capture is optional.
    }
  }

  function on_wheel(event: WheelEvent): void {
    if (!controller) {
      return;
    }
    event.preventDefault();
    const pos = to_logical(event.clientX, event.clientY);
    const direction = event.deltaY === 0 ? 0 : event.deltaY < 0 ? 1 : -1;
    const sim_event = controller.input.mouse_wheel(
      pos,
      direction,
      event.shiftKey,
      event.ctrlKey,
    );
    controller.dispatch_event(sim_event);
  }

  function on_context_menu(event: MouseEvent): void {
    event.preventDefault();
  }

  function is_editable_target(target: EventTarget | null): boolean {
    if (!(target instanceof HTMLElement)) {
      return false;
    }
    const tag = target.tagName;
    return (
      tag === 'INPUT' ||
      tag === 'TEXTAREA' ||
      tag === 'SELECT' ||
      target.isContentEditable
    );
  }

  function on_key_down(event: KeyboardEvent): void {
    if (!controller || modal.is_open || is_editable_target(event.target)) {
      return;
    }
    const sim_event = controller.input.key_event(
      SimEventType.KEYDOWN,
      event.key,
      event.shiftKey,
      event.ctrlKey,
    );
    const handled = controller.dispatch_event(sim_event);
    if (handled) {
      event.preventDefault();
    }
  }

  function on_key_up(event: KeyboardEvent): void {
    if (!controller || modal.is_open || is_editable_target(event.target)) {
      return;
    }
    const sim_event = controller.input.key_event(
      SimEventType.KEYUP,
      event.key,
      event.shiftKey,
      event.ctrlKey,
    );
    controller.dispatch_event(sim_event);
  }

  function update_scale(): void {
    if (!stage) {
      return;
    }
    const rect = stage.getBoundingClientRect();
    if (rect.width > 0) {
      ui_scale = rect.width / LOGICAL_WIDTH;
    }
  }

  function frame(timestamp: number): void {
    if (!controller) {
      return;
    }
    const delta = timestamp - previous_time;
    previous_time = timestamp;
    const steps = loop.advance(delta);
    for (let index = 0; index < steps; index += 1) {
      controller.tick();
    }
    controller.render();
    snapshot = controller.get_ui_snapshot();
    animation_id = requestAnimationFrame(frame);
  }

  onMount(() => {
    const renderer = Renderer.from_canvas(canvas, LOGICAL_WIDTH, LOGICAL_HEIGHT);
    const io = new BrowserSetupFileIO(modal);
    controller = new AppController({
      railway: initial_railway,
      filepath,
      renderer,
      modal,
      io,
      on_exit,
    });
    snapshot = controller.get_ui_snapshot();

    update_scale();
    if (typeof ResizeObserver !== 'undefined') {
      resize_observer = new ResizeObserver(() => update_scale());
      resize_observer.observe(stage);
    }
    window.addEventListener('resize', update_scale);
    canvas.addEventListener('wheel', on_wheel, { passive: false });
    window.addEventListener('keydown', on_key_down);
    window.addEventListener('keyup', on_key_up);

    dpr_media = window.matchMedia(
      `(resolution: ${window.devicePixelRatio}dppx)`,
    );
    on_dpr_change = () => {
      configure_canvas(canvas, LOGICAL_WIDTH, LOGICAL_HEIGHT);
    };
    dpr_media.addEventListener('change', on_dpr_change);

    previous_time = performance.now();
    controller.render();
    animation_id = requestAnimationFrame(frame);
  });

  onDestroy(() => {
    cancelAnimationFrame(animation_id);
    if (resize_observer !== null) {
      resize_observer.disconnect();
    }
    if (dpr_media !== null && on_dpr_change !== null) {
      dpr_media.removeEventListener('change', on_dpr_change);
    }
    window.removeEventListener('resize', update_scale);
    canvas?.removeEventListener('wheel', on_wheel);
    window.removeEventListener('keydown', on_key_down);
    window.removeEventListener('keyup', on_key_up);
  });
</script>

<div class="stage app-stage" bind:this={stage}>
  <canvas
    bind:this={canvas}
    class="world-canvas"
    aria-label="Rail Simulator world view"
    tabindex="0"
    on:pointerdown={on_pointer_down}
    on:pointermove={on_pointer_move}
    on:pointerup={on_pointer_up}
    on:pointercancel={on_pointer_cancel}
    on:contextmenu={on_context_menu}
  ></canvas>

  {#if controller && snapshot}
    <div
      class="ui-layer"
      style="transform: scale({ui_scale});"
    >
      {#if snapshot.phase === AppPhase.SETUP}
        <SetupOverlay {controller} {snapshot} />
      {:else}
        <SimulationOverlay {controller} {snapshot} />
      {/if}

      {#if timetable_state && timetable_state.window_open}
        <TimetableWindow {controller} timetable={timetable_state} />
      {/if}
      {#if timetable_state && timetable_state.editor}
        <TimetableEditorModal
          {controller}
          editor={timetable_state.editor}
        />
      {/if}
    </div>
  {/if}

  <ModalHost {modal} />
</div>
