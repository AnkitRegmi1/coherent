import { expect, test } from "vitest";
import { measure } from "../src/measure.ts";

test("the same seed gives the same results", () => {
  expect(measure(7, 500)).toEqual(measure(7, 500));
});

test("checking nothing misses everything, and checking the whole page misses nothing", () => {
  const { shouldBlock, results } = measure(7, 500);
  expect(results[0]).toMatchObject({ missed: shouldBlock, falseAlarms: 0 });
  expect(results[2]).toMatchObject({ missed: 0 });
});
