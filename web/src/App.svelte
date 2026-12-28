<script lang="ts">
  import { onMount } from 'svelte';

  const LOGICAL_WIDTH = 1600;
  const LOGICAL_HEIGHT = 900;

  let canvas: HTMLCanvasElement;

  function draw(ctx: CanvasRenderingContext2D): void {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const dpr = window.devicePixelRatio || 1;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    ctx.fillStyle = '#1c2026';
    ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

    ctx.strokeStyle = '#2b313a';
    ctx.lineWidth = 1;
    for (let x = 0; x <= LOGICAL_WIDTH; x += 40) {
      ctx.beginPath();
      ctx.moveTo(x + 0.5, 0);
      ctx.lineTo(x + 0.5, LOGICAL_HEIGHT);
      ctx.stroke();
    }
    for (let y = 0; y <= LOGICAL_HEIGHT; y += 40) {
      ctx.beginPath();
      ctx.moveTo(0, y + 0.5);
      ctx.lineTo(LOGICAL_WIDTH, y + 0.5);
      ctx.stroke();
    }

    ctx.fillStyle = '#9aa4b2';
    ctx.font = '24px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Rail Simulator — world canvas', LOGICAL_WIDTH / 2, LOGICAL_HEIGHT / 2);
  }

  function configureCanvas(): void {
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(LOGICAL_WIDTH * dpr);
    canvas.height = Math.round(LOGICAL_HEIGHT * dpr);
    const ctx = canvas.getContext('2d');
    if (ctx) {
      draw(ctx);
    }
  }

  onMount(() => {
    configureCanvas();

    const media = window.matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`);
    const onDprChange = () => configureCanvas();
    media.addEventListener('change', onDprChange);
    window.addEventListener('resize', onDprChange);

    return () => {
      media.removeEventListener('change', onDprChange);
      window.removeEventListener('resize', onDprChange);
    };
  });
</script>

<main class="stage">
  <h1 class="shell-title">Rail Simulator</h1>
  <canvas
    bind:this={canvas}
    aria-label="Rail Simulator world view"
    width={LOGICAL_WIDTH}
    height={LOGICAL_HEIGHT}
  ></canvas>
</main>
