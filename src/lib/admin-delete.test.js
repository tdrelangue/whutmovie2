import { expect, test } from "vitest";
import { deleteOrExplain } from "./admin-delete";

test("a delete answers with the row, done when it was already gone, or a reason", async () => {
  const gone = Object.assign(new Error("gone"), { code: "P2025" });
  expect(await deleteOrExplain(Promise.resolve({ id: "a" }))).toEqual({ row: { id: "a" } });
  expect(await deleteOrExplain(Promise.reject(gone))).toEqual({ row: null });
  expect((await deleteOrExplain(Promise.reject(new Error("down")))).error).toMatch(/Not deleted/);
});
