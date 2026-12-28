<script lang="ts">
  import ActionConfirmDialog from './ActionConfirmDialog.svelte';
  import AlertComponent from './AlertComponent.svelte';
  import ConfirmDialog from './ConfirmDialog.svelte';
  import InputComponent from './InputComponent.svelte';
  import type { ModalService } from '../services/modal_service';

  export let modal: ModalService;

  $: alert_store = modal.alert;
  $: input_store = modal.input;
  $: confirm_store = modal.confirm;
  $: action_confirm_store = modal.action_confirm;
  $: alert_message = $alert_store;
  $: input_state = $input_store;
  $: confirm_state = $confirm_store;
  $: action_confirm_state = $action_confirm_store;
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
