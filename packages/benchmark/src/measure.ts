import { createCase, createRandom } from "./cases.ts";
import { POLICIES } from "./policies.ts";

export type Result = {
  policy: string;
  /** Accepted, although it should have been blocked. */
  missed: number;
  /** Blocked, although it was fine. */
  falseAlarms: number;
};

export function measure(seed: number, count: number) {
  const random = createRandom(seed);
  const cases = Array.from({ length: count }, () => createCase(random));
  const results = Object.entries(POLICIES).map(([policy, accepts]): Result => {
    const answers = cases.map((one) => ({ accepted: accepts(one), shouldBlock: one.shouldBlock }));
    return {
      policy,
      missed: answers.filter((one) => one.accepted && one.shouldBlock).length,
      falseAlarms: answers.filter((one) => !one.accepted && !one.shouldBlock).length,
    };
  });
  const shouldBlock = cases.filter((one) => one.shouldBlock).length;
  return { seed, cases: count, shouldBlock, fine: count - shouldBlock, results };
}
