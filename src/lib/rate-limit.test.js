import { beforeEach, describe, expect, test } from "vitest";
import { isRateLimited, resetRateLimits } from "./rate-limit";

const request = (ip) => ({ headers: new Headers({ "x-forwarded-for": `${ip}, 10.0.0.1` }) });
const RULE = { name: "test", limit: 3, windowMs: 1000 };

beforeEach(resetRateLimits);

describe("rate limit", () => {
  test("lets requests through up to the limit, then refuses", () => {
    const results = [1, 2, 3, 4].map(() => isRateLimited(request("1.1.1.1"), RULE, 0));
    expect(results).toEqual([false, false, false, true]);
  });

  test("counts each IP on its own", () => {
    [1, 2, 3].forEach(() => isRateLimited(request("1.1.1.1"), RULE, 0));
    expect(isRateLimited(request("2.2.2.2"), RULE, 0)).toBe(false);
  });

  test("starts again after the window", () => {
    [1, 2, 3, 4].forEach(() => isRateLimited(request("1.1.1.1"), RULE, 0));
    expect(isRateLimited(request("1.1.1.1"), RULE, 1000)).toBe(false);
  });
});
