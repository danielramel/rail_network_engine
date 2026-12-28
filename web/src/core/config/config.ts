export class Config {
  static readonly MAPS_FOLDER = 'maps';
  static readonly GRID_SIZE = 40;
  static readonly BUTTON_SIZE = 50;
  static readonly STATION_RECT_WIDTH = 6;
  static readonly STATION_RECT_HEIGHT = 1;
  static readonly FPS = 20;

  static readonly MIN_TRACK_SPEED = 10;
  static readonly MAX_TRACK_SPEED = 200;
  static readonly TRACK_SPEED_INCREMENT = 10;
  static readonly SHORT_SECTION_LENGTH = 50;
  static readonly LONG_SECTION_LENGTH = 500;

  static readonly TRAIN_CAR_LENGTH = 25;
  static readonly TRAIN_CAR_GAP = 5;
  static readonly MAX_TRAIN_CAR_COUNT = 16;
  static readonly MAX_PLATFORM_EDGE_COUNT = 12;
  static readonly MIN_TRAIN_STOP_TIME = 30; // seconds
  static readonly TRAIN_SAFETY_BUFFER = 0; // meters
}
