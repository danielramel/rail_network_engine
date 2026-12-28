<script lang="ts">
  import { untrack } from 'svelte';
  import ActionConfirmDialog from './ActionConfirmDialog.svelte';
  import AlertComponent from './AlertComponent.svelte';
  import ConfirmDialog from './ConfirmDialog.svelte';
  import InputComponent from './InputComponent.svelte';
  import type { ModalService } from '../services/modal_service';

  let { modal }: { modal: ModalService } = $props();

  const alert_store = untrack(() => modal.alert);
  const input_store = untrack(() => modal.input);
  const confirm_store = untrack(() => modal.confirm);
  const action_confirm_store = untrack(() => modal.action_confirm);

  const alert_message = $derived($alert_store);
  const input_state = $derived($input_store);
  const confirm_state = $derived($confirm_store);
  const action_confirm_state = $derived($action_confirm_store);
</script>

{#if alert_message !== null}
  <AlertComponent
    message={alert_message}
    on_dismiss={() => modal.dismiss_alert()}
  />
{/if}

{#if input_state !== null}
  <InputComponent
    hint={input_state.hint}
    initial_value={input_state.value}
    on_submit={(value) => modal.submit_input(value)}
    on_cancel={() => modal.cancel_input()}
  />
{/if}

{#if confirm_state !== null}
  <ConfirmDialog
    title={confirm_state.title}
    message={confirm_state.message}
    on_result={(value) => modal.resolve_confirm(value)}
  />
{/if}

{#if action_confirm_state !== null}
  <ActionConfirmDialog
    title={action_confirm_state.title}
    message={action_confirm_state.message}
    confirm_label={action_confirm_state.confirm_label}
    cancel_label={action_confirm_state.cancel_label}
    on_result={(value) => modal.resolve_action_confirm(value)}
  />
{/if}
