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
  import ConstructionPanel from './modules/setup/construction/ui/ConstructionPanel.svelte';
  import TrainPlacementPanel from './modules/setup/train_placement/ui/TrainPlacementPanel.svelte';
  import { SetupView } from './modules/setup/setup_state';
  import SetupSidebar from './modules/setup/ui/SetupSidebar.svelte';
  import SetupTopbar from './modules/setup/ui/SetupTopbar.svelte';
  import { TimeControlMode } from './modules/simulation/models/simulation_state';
  import EndSimulationButton from './modules/simulation/ui/EndSimulationButton.svelte';
  import SimulationInspector from './modules/simulation/ui/SimulationInspector.svelte';
  import TimeControlButtons from './modules/simulation/ui/TimeControlButtons.svelte';
  import TimeDisplay from './modules/simulation/ui/TimeDisplay.svelte';
  import ScheduleSelectorModal from './modules/simulation/ui/panel/ScheduleSelectorModal.svelte';
  import TimetableEditorModal from './modules/timetable/ui/TimetableEditorModal.svelte';
  import TimetableWindow from './modules/timetable/ui/TimetableWindow.svelte';
  import {
    AppController,
    type AppUiSnapshot,
  } from './shared/controllers/app_controller';
  import { FixedStepLoop } from './shared/controllers/app_loop';
  import { AppPhase } from './shared/models/app_state';
  import ModalHost from './shared/ui/components/ModalHost.svelte';
  import ZoomButton from './shared/ui/components/ZoomButton.svelte';
  import { BrowserSetupFileIO } from './shared/ui/services/app_io';
  import { ModalService } from './shared/ui/services/modal_service';

  let {
    initial_railway,
    filepath,
    on_exit,
  }: {
    initial_railway: RailwaySystem;
    filepath: string | null;
    on_exit: () => void;
  } = $props();

  let viewport_surface = $state<HTMLDivElement | null>(null);
  let canvas = $state<HTMLCanvasElement | null>(null);
  let controller = $state.raw<AppController | null>(null);
  let snapshot = $state.raw<AppUiSnapshot | null>(null);
  let stage_width = $state(960);
  let stage_height = $state(540);

  const modal = new ModalService();
  const loop = new FixedStepLoop(Config.FPS, 5);
  let animation_id = 0;
  let previous_time = 0;
  let resize_observer: ResizeObserver | null = null;
  let dpr_media: MediaQueryList | null = null;
  let on_dpr_change: (() => void) | null = null;

  const is_setup = $derived(snapshot?.phase === AppPhase.SETUP);
  const timetable_state = $derived(snapshot?.timetable ?? null);
  const simulation_state = $derived(snapshot?.simulation ?? null);

  const project_name = $derived.by(() => {
    if (!filepath) {
      return 'Untitled project';
    }
    const filename = filepath.split('/').pop() ?? filepath;
    try {
      return decodeURIComponent(filename);
    } catch {
      return filename;
    }
  });

  const status_hint = $derived.by(() => {
    if (!snapshot) {
      return 'Loading workspace…';
    }
    if (snapshot.phase === AppPhase.SETUP) {
      if (snapshot.setup_view === SetupView.CONSTRUCTION) {
        return snapshot.construction?.tool === null
          ? 'Construction · Select a tool'
          : 'Construction';
      }
      return snapshot.train_placement?.tool === null
        ? 'Train placement · Select a tool'
        : 'Train placement';
    }
    return snapshot.simulation?.mode === TimeControlMode.PAUSE
      ? 'Simulation · Paused'
      : 'Simulation · Running';
  });

  function to_logical(client_x: number, client_y: number): Position {
    if (!canvas) {
      return new Position(0, 0);
    }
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
    if (!controller || !canvas) {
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
    if (!controller || !canvas) {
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
      canvas?.releasePointerCapture(event.pointerId);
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

  function update_stage_size(): void {
    if (!viewport_surface) {
      return;
    }
    const rect = viewport_surface.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      return;
    }
    const scale = Math.min(
      rect.width / LOGICAL_WIDTH,
      rect.height / LOGICAL_HEIGHT,
    );
    stage_width = Math.max(1, Math.floor(LOGICAL_WIDTH * scale));
    stage_height = Math.max(1, Math.floor(LOGICAL_HEIGHT * scale));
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
    const canvas_element = canvas;
    if (!canvas_element) {
      throw new Error('Missing canvas element');
    }
    const renderer = Renderer.from_canvas(
      canvas_element,
      LOGICAL_WIDTH,
      LOGICAL_HEIGHT,
    );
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

    update_stage_size();
    if (typeof ResizeObserver !== 'undefined' && viewport_surface) {
      resize_observer = new ResizeObserver(() => update_stage_size());
      resize_observer.observe(viewport_surface);
    }
    window.addEventListener('resize', update_stage_size);
    canvas_element.addEventListener('wheel', on_wheel, { passive: false });
    window.addEventListener('keydown', on_key_down);
    window.addEventListener('keyup', on_key_up);

    dpr_media = window.matchMedia(
      `(resolution: ${window.devicePixelRatio}dppx)`,
    );
    on_dpr_change = () => {
      configure_canvas(canvas_element, LOGICAL_WIDTH, LOGICAL_HEIGHT);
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
    window.removeEventListener('resize', update_stage_size);
    canvas?.removeEventListener('wheel', on_wheel);
    window.removeEventListener('keydown', on_key_down);
    window.removeEventListener('keyup', on_key_up);
  });
</script>

<div class="app-shell">
  <header class="app-bar">
    <div class="app-brand">
      <span class="app-logo" aria-hidden="true">RS</span>
      <div class="app-brand-text">
        <span class="app-name">Rail Simulator</span>
        <span class="app-project" title={project_name}>{project_name}</span>
      </div>
    </div>

    {#if snapshot}
      <span
        class={{
          'app-phase-badge': true,
          setup: is_setup,
          simulation: !is_setup,
        }}
      >
        {is_setup ? 'Setup' : 'Simulation'}
      </span>
    {/if}

    <div class="app-bar-spacer"></div>

    {#if controller && snapshot}
      {#if is_setup}
        <SetupTopbar {controller} {snapshot} />
      {:else if snapshot.simulation}
        <div class="simulation-topbar">
          <TimeControlButtons
            {controller}
            mode={snapshot.simulation.mode}
          />
          <TimeDisplay time_text={snapshot.simulation.time_text} />
          <EndSimulationButton
            on_end={() => void controller?.request_end_simulation()}
          />
        </div>
      {/if}
    {/if}
  </header>

  <div class={{ workspace: true, 'no-sidebar': !is_setup }}>
    {#if is_setup && controller && snapshot}
      <aside class="app-sidebar">
        <SetupSidebar {controller} {snapshot} />
      </aside>
    {/if}

    <main class="viewport">
      <div class="viewport-surface" bind:this={viewport_surface}>
        <div
          class="stage"
          style="width: {stage_width}px; height: {stage_height}px;"
        >
          <canvas
            bind:this={canvas}
            class="world-canvas"
            aria-label="Rail Simulator world view"
            tabindex="0"
            onpointerdown={on_pointer_down}
            onpointermove={on_pointer_move}
            onpointerup={on_pointer_up}
            onpointercancel={on_pointer_cancel}
            oncontextmenu={on_context_menu}
          ></canvas>
        </div>
      </div>
    </main>

    <aside class="inspector">
      {#if controller && snapshot}
        {#if is_setup}
          {#if snapshot.setup_view === SetupView.CONSTRUCTION &&
            snapshot.construction}
            <ConstructionPanel {controller} {snapshot} />
          {:else if snapshot.train_placement}
            <TrainPlacementPanel {controller} {snapshot} />
          {/if}
        {:else if snapshot.simulation}
          <SimulationInspector {controller} {snapshot} />
        {/if}
      {/if}
    </aside>
  </div>

  <footer class="status-bar">
    <span class="status-hint">{status_hint}</span>
    <span class="status-right">
      {#if snapshot?.zoom_visible}
        <ZoomButton
          percent={snapshot.zoom_percent}
          on_reset={() => controller?.reset_camera()}
        />
      {/if}
    </span>
  </footer>
</div>

{#if controller && snapshot}
  {#if timetable_state && timetable_state.window_open}
    <TimetableWindow {controller} timetable={timetable_state} />
  {/if}
  {#if timetable_state && timetable_state.editor}
    <TimetableEditorModal
      {controller}
      editor={timetable_state.editor}
    />
  {/if}
  {#if simulation_state && simulation_state.schedule_selector}
    <ScheduleSelectorModal
      {controller}
      modal_state={simulation_state.schedule_selector}
    />
  {/if}
{/if}

<ModalHost {modal} />
