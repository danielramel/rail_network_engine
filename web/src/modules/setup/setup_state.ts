import { AppState } from '../../shared/models/app_state';

export enum SetupView {
  CONSTRUCTION = 1,
  TRAIN_PLACEMENT = 2,
}

export type SetupSubscriber = (view: SetupView) => void;

export class SetupState {
  current_view: SetupView = SetupView.CONSTRUCTION;
  private _subscribers: SetupSubscriber[] = [];
  app_state: AppState;

  constructor(app_state: AppState) {
    this.app_state = app_state;
  }

  switch_to(new_view: SetupView): void {
    this.current_view = new_view;
    for (const callback of this._subscribers) {
      callback(new_view);
    }
  }

  subscribe(callback: SetupSubscriber): void {
    this._subscribers.push(callback);
  }
}
