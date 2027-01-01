/** The app's own clock decides, never the phone's (BR2.8). Tests set it. */
export interface Clock {
  now(): Date;
}

export const systemClock: Clock = { now: () => new Date() };
