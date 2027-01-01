import { SECONDS } from '../../shared/protocol.ts';

/** The moment by which a request has to be answered: 8 seconds after it arrived (NFR1.4). */
export interface FinishingTime {
  /** Milliseconds that are left. Zero or less: it is over. */
  left(): number;
}

export function finishWithin(milliseconds: number = SECONDS.requestLimit * 1000): FinishingTime {
  const end = performance.now() + milliseconds;
  return { left: () => end - performance.now() };
}
