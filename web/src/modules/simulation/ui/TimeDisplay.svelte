<script lang="ts">
  let { time_text }: { time_text: string } = $props();
</script>

<div class="simulation-time-display" aria-label="Simulation time">
  {time_text}
</div>
