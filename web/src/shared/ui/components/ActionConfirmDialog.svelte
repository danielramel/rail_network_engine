<script lang="ts">
  let {
    title,
    message,
    confirm_label = 'Yes',
    cancel_label = 'No',
    on_result,
  }: {
    title: string;
    message: string;
    confirm_label?: string;
    cancel_label?: string;
    on_result: (value: boolean) => void;
  } = $props();

  function handle_key(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      event.preventDefault();
      on_result(false);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      on_result(true);
    }
  }
</script>

<svelte:window onkeydown={handle_key} />

<div class="modal-overlay" role="presentation">
  <div
    class="confirm-box"
    role="alertdialog"
    aria-modal="true"
    aria-label={title}
  >
    <h2>{title}</h2>
    <p>{message}</p>
    <div class="dialog-actions">
      <button type="button" onclick={() => on_result(true)}>
        {confirm_label}
      </button>
      <button type="button" onclick={() => on_result(false)}>
        {cancel_label}
      </button>
    </div>
  </div>
</div>
