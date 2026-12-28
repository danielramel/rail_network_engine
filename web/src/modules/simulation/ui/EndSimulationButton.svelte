<script lang="ts">
  let { on_end }: { on_end: () => void } = $props();
</script>

<button
  type="button"
  class="end-simulation-button"
  onclick={on_end}
>
  End simulation
</button>
