import { describe, expect, it } from "vitest";
import { makeAnswerEnd } from "./answer-end";

const options = { threshold: 0.1, silenceMs: 1_000, noSpeechMs: 5_000, maxMs: 20_000 };

describe("makeAnswerEnd", () => {
  it("waits for speech, then ends the answer after a quiet spell", () => {
    const check = makeAnswerEnd(0, options);
    expect(check(0.01, 500)).toBe("waiting");
    expect(check(0.3, 1_000)).toBe("speaking");
    expect(check(0.01, 1_500)).toBe("speaking");
    expect(check(0.3, 1_900)).toBe("speaking");
    expect(check(0.01, 2_800)).toBe("speaking");
    expect(check(0.01, 2_900)).toBe("done");
  });

  it("calls an answer with no speech silent", () => {
    const check = makeAnswerEnd(0, options);
    expect(check(0.05, 4_999)).toBe("waiting");
    expect(check(0.05, 5_000)).toBe("silent");
  });

  it("never lets an answer run past the limit", () => {
    const check = makeAnswerEnd(0, options);
    check(0.5, 100);
    expect(check(0.5, 20_000)).toBe("done");
  });
});
