<script lang="ts">
  let {
    message,
    on_dismiss,
  }: {
    message: string;
    on_dismiss: () => void;
  } = $props();

  function handle_key(event: KeyboardEvent): void {
    if (event.key === 'Enter' || event.key === 'Escape') {
      event.preventDefault();
      on_dismiss();
    }
  }
</script>

<svelte:window onkeydown={handle_key} />

<!-- svelte-ignore a11y_click_events_have_key_events a11y_no_static_element_interactions -->
<div class="modal-overlay" role="presentation" onclick={on_dismiss}>
  <div class="alert-box" role="alert">{message}</div>
</div>
