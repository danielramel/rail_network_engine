function pyFloorMod(value: number, divisor: number): number {
  const remainder = value % divisor;
  if (remainder === 0) {
    return 0;
  }
  return remainder < 0 ? remainder + divisor : remainder;
}

function parsePyInt(text: string): number | null {
  if (!/^[\t\n\v\f\r ]*[+-]?[0-9]+[\t\n\v\f\r ]*$/.test(text)) {
    return null;
  }
  return Number.parseInt(text.trim(), 10);
}

export class Time {
  current_time: number | null = null;

  get_hms(): [string, string, string] {
    if (this.current_time === null) {
      return ['--', '--', '--'];
    }
    const hours = Math.floor(this.current_time / 3600);
    const minutes = Math.floor(pyFloorMod(this.current_time, 3600) / 60);
    const seconds = Math.floor(pyFloorMod(this.current_time, 60));
    return [String(hours), String(minutes), String(seconds)];
  }

  add(seconds: number): void {
    if (this.current_time === null) {
      throw new TypeError('current_time is None');
    }
    this.current_time += seconds;
    this.current_time = pyFloorMod(this.current_time, 24 * 3600);
  }

  set_time_from_string(time_str: string): boolean {
    const parts = time_str.split(':');
    if (parts.length !== 2) {
      return false;
    }
    const hours = parsePyInt(parts[0]);
    const minutes = parsePyInt(parts[1]);
    if (hours === null || minutes === null) {
      return false;
    }
    this.current_time = hours * 3600 + minutes * 60;
    return true;
  }

  in_minutes(): number {
    if (this.current_time === null) {
      throw new TypeError('current_time is None');
    }
    return Math.floor(this.current_time / 60);
  }
}
