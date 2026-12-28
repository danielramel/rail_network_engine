import { Config } from '../config/config';

export interface TrainConfigData {
  car_count: number;
  acceleration_in_m_s2: number;
  deceleration_in_m_s2: number;
  max_speed: number;
  acceleration: number | null;
  deceleration: number | null;
}

export class TrainConfig {
  car_count: number;
  acceleration_in_m_s2: number;
  deceleration_in_m_s2: number;
  max_speed: number;
  acceleration: number | null;
  deceleration: number | null;

  constructor(
    car_count = 6,
    acceleration_in_m_s2 = 1.2,
    deceleration_in_m_s2 = 1.4,
    max_speed = 160,
    acceleration: number | null = null,
    deceleration: number | null = null,
  ) {
    this.car_count = car_count;
    this.acceleration_in_m_s2 = acceleration_in_m_s2;
    this.deceleration_in_m_s2 = deceleration_in_m_s2;
    this.max_speed = max_speed;
    this.acceleration = acceleration;
    this.deceleration = deceleration;
  }

  get total_length(): number {
    return (
      this.car_count * Config.TRAIN_CAR_LENGTH +
      (this.car_count - 1) * Config.TRAIN_CAR_GAP
    );
  }

  copy(): TrainConfig {
    return new TrainConfig(
      this.car_count,
      this.acceleration_in_m_s2,
      this.deceleration_in_m_s2,
      this.max_speed,
      this.acceleration_in_m_s2 * 3.6,
      this.deceleration_in_m_s2 * 3.6,
    );
  }

  to_dict(): TrainConfigData {
    return {
      car_count: this.car_count,
      acceleration_in_m_s2: this.acceleration_in_m_s2,
      deceleration_in_m_s2: this.deceleration_in_m_s2,
      max_speed: this.max_speed,
      acceleration: this.acceleration,
      deceleration: this.deceleration,
    };
  }

  static from_dict(data: Partial<TrainConfigData>): TrainConfig {
    return new TrainConfig(
      data.car_count ?? 6,
      data.acceleration_in_m_s2 ?? 1.2,
      data.deceleration_in_m_s2 ?? 1.4,
      data.max_speed ?? 160,
      data.acceleration === undefined ? null : data.acceleration,
      data.deceleration === undefined ? null : data.deceleration,
    );
  }
}
