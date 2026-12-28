<script lang="ts">
  import { onMount, untrack } from 'svelte';

  let {
    hint,
    initial_value = '',
    on_submit,
    on_cancel,
  }: {
    hint: string;
    initial_value?: string;
    on_submit: (value: string) => void;
    on_cancel: () => void;
  } = $props();

  let value = $state(untrack(() => initial_value));
  let input_element = $state<HTMLInputElement | null>(null);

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
<div class="modal-overlay" role="presentation" onclick={handle_overlay_click}>
  <div class="input-box" role="dialog" aria-modal="true" aria-label={hint}>
    <input
      bind:this={input_element}
      bind:value
      onkeydown={handle_key}
      placeholder={hint}
      aria-label={hint}
      autocomplete="off"
    />
  </div>
</div>
