export const ICON_CATEGORIES: Record<string, Record<string, string>> = {
  '': {
    CONSTRUCTION: 'construction.png',
    SIMULATION: 'simulation.png',
    TRAIN_PLACEMENT: 'train_placement.png',
    timetable: 'timetable.png',
    SAVE: 'save.png',
    SAVED: 'saved.png',
    UNSAVED: 'unsaved.png',
    OPEN: 'open.png',
    EXIT: 'exit.png',
  },
  'construction/': {
    RAIL: 'rail.png',
    TUNNEL: 'tunnel.png',
    SIGNAL: 'signal.png',
    STATION: 'station.png',
    BULLDOZE: 'bulldoze.png',
    PLATFORM: 'platform.png',
  },
  'simulation/': {
    PLAY: 'play.png',
    PAUSE: 'pause.png',
    FAST_FORWARD: 'fast.png',
    SUPER_FAST_FORWARD: 'super_fast.png',
  },
  'train_placement/': {
    PLACE_TRAIN: 'place_train.png',
    REMOVE_TRAIN: 'remove_train.png',
  },
};

export const ICON_PATHS: Record<string, string> = Object.fromEntries(
  Object.entries(ICON_CATEGORIES).flatMap(([prefix, mapping]) =>
    Object.entries(mapping).map(([key, filename]) => [
      key,
      `src/assets/icons/${prefix}${filename}`,
    ]),
  ),
);
