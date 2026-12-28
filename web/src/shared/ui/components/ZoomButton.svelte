<script lang="ts">
  let {
    percent,
    on_reset,
  }: {
    percent: number;
    on_reset: () => void;
  } = $props();
</script>

<button
  type="button"
  class="zoom-button"
  title="Reset zoom"
  aria-label="Reset zoom"
  onclick={on_reset}
>
  {percent}%
</button>
