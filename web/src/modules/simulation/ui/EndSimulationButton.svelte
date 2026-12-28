<script lang="ts">
  export let on_end: () => void;
</script>

<button
  type="button"
  class="end-simulation-button"
  on:click={on_end}
>
  End
</button>
