/**
 * Decides, from the microphone's loudness alone, when a spoken answer is over: with no signal there is no speech service to say so.
 * Pure and fed one reading at a time, so it is tested without a microphone. Levels are the root mean square of the samples, 0 to about 1.
 */
export type AnswerEndOptions = {
  /** Louder than this counts as speech. */
  threshold: number;
  /** This much quiet after speech ends the answer. */
  silenceMs: number;
  /** With no speech at all for this long, the answer is empty. */
  noSpeechMs: number;
  /** No answer runs longer than this. */
  maxMs: number;
};

export const ANSWER_END_DEFAULTS: AnswerEndOptions = { threshold: 0.02, silenceMs: 2_500, noSpeechMs: 15_000, maxMs: 120_000 };

/** `waiting`: nothing said yet; `speaking`: an answer is under way; `done`: the answer is over; `silent`: nothing was said at all. */
export type AnswerState = "waiting" | "speaking" | "done" | "silent";

export function makeAnswerEnd(startedAt: number, options: AnswerEndOptions = ANSWER_END_DEFAULTS): (level: number, now: number) => AnswerState {
  let heardAt: number | null = null;
  let lastLoudAt = startedAt;
  return (level, now) => {
    if (level >= options.threshold) {
      heardAt ??= now;
      lastLoudAt = now;
    }
    if (now - startedAt >= options.maxMs) return heardAt === null ? "silent" : "done";
    if (heardAt === null) return now - startedAt >= options.noSpeechMs ? "silent" : "waiting";
    return now - lastLoudAt >= options.silenceMs ? "done" : "speaking";
  };
}
