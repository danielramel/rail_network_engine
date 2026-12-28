<script lang="ts">
  import { onMount } from 'svelte';

  export let hint: string;
  export let initial_value = '';
  export let on_submit: (value: string) => void;
  export let on_cancel: () => void;

  let value = initial_value;
  let input_element: HTMLInputElement;

  onMount(() => {
    input_element?.focus();
  });

  function submit(): void {
    on_submit(value);
  }

  function cancel(): void {
    on_cancel();
  }

  function handle_key(event: KeyboardEvent): void {
    if (event.key === 'Enter') {
      event.preventDefault();
      event.stopPropagation();
      submit();
    } else if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      cancel();
    }
  }

  function handle_overlay_click(event: MouseEvent): void {
    if (event.target === event.currentTarget) {
      cancel();
    }
  }
</script>

<!-- svelte-ignore a11y_click_events_have_key_events a11y_no_static_element_interactions -->
<div class="modal-overlay" role="presentation" on:click={handle_overlay_click}>
  <div class="input-box" role="dialog" aria-modal="true" aria-label={hint}>
    <input
      bind:this={input_element}
      bind:value
      on:keydown={handle_key}
      placeholder={hint}
      aria-label={hint}
      autocomplete="off"
    />
  </div>
</div>
