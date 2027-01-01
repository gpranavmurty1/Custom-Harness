import { execFile } from 'node:child_process';

/** Starts another program on this computer, and gives what it said. Tests put a stand-in here. */
export type RunProgram = (
  file: string,
  given: string[],
  how?: { within?: number; environment?: Record<string, string> },
) => Promise<string>;

/** A program could not be started, or ended with a fault. Holds the last words it said about it. */
export class ProgramFailed extends Error {
  override name = 'ProgramFailed';
}

const WITHIN = 60_000;
const MOST_WORDS = 1024 * 1024;

export const runProgram: RunProgram = (file, given, { within = WITHIN, environment } = {}) =>
  new Promise((done, failed) => {
    execFile(
      file,
      given,
      {
        timeout: within,
        maxBuffer: MOST_WORDS,
        ...(environment === undefined ? {} : { env: { ...process.env, ...environment } }),
      },
      (error, said, complaint) => {
        if (error === null) done(said);
        else {
          const words = complaint.trim().split('\n').slice(-3).join(' ');
          failed(new ProgramFailed(`${file} failed. ${words}`, { cause: error }));
        }
      },
    );
  });
