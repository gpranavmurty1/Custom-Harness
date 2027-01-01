import * as z from 'zod/mini';
import { readJsonFile } from './small-files.ts';

/** What the backup sender says about itself, after each round. The app's watcher reads it. */
export const senderStateShape = z.object({
  /** Every change up to this time is safely away. */
  sentUpTo: z.nullable(z.iso.datetime({ offset: true })),
  waitingBytes: z.int().check(z.nonnegative()),
  /** The newest full backup whose "finished" note was confirmed. */
  fullBackupAt: z.nullable(z.iso.datetime({ offset: true })),
  /** Waiting changes were thrown away at 5 GB. A new full backup is needed. */
  threwAwayAt: z.nullable(z.iso.datetime({ offset: true })),
});
export type SenderState = z.infer<typeof senderStateShape>;

/** Null when the sender has not written anything that can be understood. */
export function readSenderState(path: string): SenderState | null {
  const read = senderStateShape.safeParse(readJsonFile(path));
  return read.success ? read.data : null;
}
