import { describe, expect, test } from "vitest";
import { stripeAt } from "@/features/home/stripe-at";

const box = { left: 100, width: 400 };

describe("stripeAt", () => {
  test("finds the match under the finger", () => {
    expect(stripeAt(101, box, 40)).toBe(0);
    expect(stripeAt(305, box, 40)).toBe(20);
    expect(stripeAt(499, box, 40)).toBe(39);
  });

  test("stays on the shirt when the finger slides past its edges", () => {
    expect(stripeAt(0, box, 40)).toBe(0);
    expect(stripeAt(900, box, 40)).toBe(39);
  });

  test("returns the first stripe before the page has a size", () => {
    expect(stripeAt(50, { left: 0, width: 0 }, 40)).toBe(0);
  });
});
