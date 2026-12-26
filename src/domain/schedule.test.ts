import { describe, expect, it } from "vitest";
import { emptySnapshot, INTERVALS, nextDue, TIMEZONE } from "./learning";
import { PRACTICE_COUNTS_SINCE } from "./schedule";
import { replaySkills } from "./skills";
import type { AnswerEvent } from "./types";
import { createChange, materialize } from "../data/sync";

const DAY = 86_400_000;
const start = PRACTICE_COUNTS_SINCE + DAY;
let serial = 0;
const answer = (at: number, extra: Partial<AnswerEvent> = {}): AnswerEvent => ({
  id: `e${serial++}`,
  sessionId: "s",
  wordId: "w",
  at,
  day: new Intl.DateTimeFormat("en-CA", { timeZone: TIMEZONE }).format(at),
  correct: true,
  assisted: false,
  mode: "review",
  questionKind: "recall",
  ...extra,
});
const recall = (events: AnswerEvent[]) => replaySkills(events).w!.recall!;
/** A word answered right each time it was due until it sits at `box`; returns the log and the next due time. */
function climb(box: number, from = start) {
  const events = [answer(from, { mode: "learn" })];
  while (recall(events).box < box) events.push(answer(recall(events).dueAt));
  return { events, due: recall(events).dueAt };
}
const miss = { correct: false };

describe("review schedule", () => {
  it("steps down once on a miss, then back to the start on a second miss in a row", () => {
    const { events, due } = climb(5);
    events.push(answer(due, miss));
    expect(recall(events)).toMatchObject({ box: 4, dueAt: nextDue(due, 14) });
    events.push(answer(recall(events).dueAt, miss));
    expect(recall(events).box).toBe(1);
  });
  it("forgets the first miss once the word is answered right on a later day", () => {
    const { events, due } = climb(5);
    events.push(answer(due, miss));
    events.push(answer(recall(events).dueAt));
    expect(recall(events).box).toBe(5);
    events.push(answer(recall(events).dueAt, miss));
    expect(recall(events).box).toBe(4);
  });
  it("counts one miss a day and a same-day repeat does not clear it", () => {
    const { events, due } = climb(5);
    events.push(answer(due, miss), answer(due + 1000, miss), answer(due + 2000));
    expect(recall(events).box).toBe(4);
    events.push(answer(recall(events).dueAt, miss));
    expect(recall(events).box).toBe(1);
  });
  it("keeps the step after too much help", () => {
    const { events, due } = climb(4);
    events.push(answer(due, { correct: false, assisted: true }));
    expect(recall(events)).toMatchObject({ box: 4, dueAt: nextDue(due, 14) });
  });
  it("counts practice: a miss any day, a right answer only when due", () => {
    const { events, due } = climb(4);
    const early = due - 5 * DAY;
    expect(recall([...events, answer(early, { mode: "practice" })])).toMatchObject({ box: 4, dueAt: due });
    expect(recall([...events, answer(due, { mode: "practice" })]).box).toBe(5);
    expect(recall([...events, answer(early, { mode: "practice", ...miss })]).box).toBe(3);
  });
  it("ignores older practice, daily challenges and kinds that do not test the word", () => {
    const { events } = climb(4, PRACTICE_COUNTS_SINCE - 60 * DAY);
    const before = recall(events);
    const old = answer(PRACTICE_COUNTS_SINCE - 1, { mode: "practice", ...miss });
    expect(recall([...events, old]).box).toBe(before.box);
    const daily = answer(start, { mode: "practice", sessionId: "daily-part5-x-5", ...miss });
    const pairs = answer(start, { mode: "practice", questionKind: "arrange", ...miss });
    expect(recall([...events, daily, pairs]).box).toBe(before.box);
  });
  it("practice never starts a schedule", () => {
    expect(replaySkills([answer(start, { mode: "practice" })])).toEqual({});
  });
  it("never leaves an old answer log lower than the old reset-to-one rule did", () => {
    let seed = 7;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let run = 0; run < 20; run++) {
      const from = PRACTICE_COUNTS_SINCE - 700 * DAY;
      const events = [answer(from, { mode: "learn" })];
      let box = 1;
      let at = nextDue(from, 1);
      while (at < PRACTICE_COUNTS_SINCE) {
        const correct = random() < 0.75;
        events.push(answer(at, { correct }));
        box = correct ? Math.min(6, box + 1) : 1;
        at = nextDue(at, INTERVALS[box - 1] + Math.floor(random() * 3));
      }
      expect(recall(events).box).toBeGreaterThanOrEqual(box);
    }
  });
  it("sync rebuilds the same step", () => {
    const { events, due } = climb(5);
    const log = [...events, answer(due, miss), answer(due + 14 * DAY, { mode: "practice", ...miss })];
    let before = emptySnapshot();
    const first = log[0];
    const pending = log.map((event, index) => {
      const after = {
        ...before,
        events: [...before.events, event],
        progress: {
          w: {
            startedAt: first.at,
            startedDay: first.day,
            box: 1,
            dueAt: 0,
            correct: index,
            incorrect: 0,
            tested: true,
            policyVersion: 1 as const,
          },
        },
      };
      const change = createChange(before, after, `c${index}`, "device", "initial")!;
      before = after;
      return change;
    });
    expect(materialize([], pending.slice(0, -1)).progress.w.box).toBe(4);
    expect(materialize([], pending).progress.w).toMatchObject({ box: 1, dueAt: recall(log).dueAt });
  });
});
