import { get, writable, type Writable } from 'svelte/store';

export interface InputModalState {
  hint: string;
  value: string;
  callback: (value: string | null) => void;
}

export interface ConfirmModalState {
  title: string;
  message: string;
  resolve: (value: boolean | null) => void;
}

export interface ActionConfirmState {
  title: string;
  message: string;
  confirm_label: string;
  cancel_label: string;
  resolve: (value: boolean) => void;
}

/**
 * DOM/Svelte-backed replacement for Pygame AlertComponent / InputComponent
 * and the tkinter confirmation dialogs. Components subscribe to the stores
 * rendered by ModalHost.svelte.
 */
export class ModalService {
  readonly alert: Writable<string | null> = writable<string | null>(null);
  readonly input: Writable<InputModalState | null> =
    writable<InputModalState | null>(null);
  readonly confirm: Writable<ConfirmModalState | null> =
    writable<ConfirmModalState | null>(null);
  readonly action_confirm: Writable<ActionConfirmState | null> =
    writable<ActionConfirmState | null>(null);

  show_alert(message: string): void {
    this.alert.set(message);
  }

  dismiss_alert(): void {
    this.alert.set(null);
  }

  request_input(
    hint: string,
    callback: (value: string | null) => void,
  ): void {
    this.input.set({ hint, value: '', callback });
  }

  set_input_value(value: string): void {
    this.input.update((state) => (state === null ? null : { ...state, value }));
  }

  submit_input(value: string): void {
    const state = get(this.input);
    if (state === null) {
      return;
    }
    this.input.set(null);
    state.callback(value);
  }

  cancel_input(): void {
    const state = get(this.input);
    if (state === null) {
      return;
    }
    this.input.set(null);
    state.callback(null);
  }

  confirm_unsaved_changes(
    title: string,
    message: string,
  ): Promise<boolean | null> {
    return new Promise<boolean | null>((resolve) => {
      this.confirm.set({ title, message, resolve });
    });
  }

  resolve_confirm(value: boolean | null): void {
    const state = get(this.confirm);
    if (state === null) {
      return;
    }
    this.confirm.set(null);
    state.resolve(value);
  }

  confirm_action(
    title: string,
    message: string,
    confirm_label = 'Yes',
    cancel_label = 'No',
  ): Promise<boolean> {
    return new Promise<boolean>((resolve) => {
      this.action_confirm.set({
        title,
        message,
        confirm_label,
        cancel_label,
        resolve,
      });
    });
  }

  resolve_action_confirm(value: boolean): void {
    const state = get(this.action_confirm);
    if (state === null) {
      return;
    }
    this.action_confirm.set(null);
    state.resolve(value);
  }

  get is_open(): boolean {
    return (
      get(this.alert) !== null ||
      get(this.input) !== null ||
      get(this.confirm) !== null ||
      get(this.action_confirm) !== null
    );
  }
}
