<script lang="ts">
  export let title: string;
  export let message: string;
  export let confirm_label = 'Yes';
  export let cancel_label = 'No';
  export let on_result: (value: boolean) => void;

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

<svelte:window on:keydown={handle_key} />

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
      <button type="button" on:click={() => on_result(true)}>
        {confirm_label}
      </button>
      <button type="button" on:click={() => on_result(false)}>
        {cancel_label}
      </button>
    </div>
  </div>
</div>
