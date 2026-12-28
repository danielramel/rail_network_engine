<script lang="ts">
  export let percent: number;
  export let on_reset: () => void;
</script>

<button
  type="button"
  class="zoom-button"
  title="Reset zoom"
  aria-label="Reset zoom"
  on:click={on_reset}
>
  {percent}%
</button>
