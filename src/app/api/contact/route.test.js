import { beforeEach, describe, expect, it, vi } from "vitest";
import { resetRateLimits } from "@/lib/rate-limit";

// A fake database: these tests never reach the real site.
const db = vi.hoisted(() => ({ contactMessage: { create: vi.fn() } }));
vi.mock("@/lib/prisma", () => ({ prisma: db }));

const { POST } = await import("./route");

const valid = { name: "Ana", email: "ana@example.com", message: "Loved the Bromance list." };
const send = (body, ip = "1.1.1.1") =>
  POST(new Request("http://x/api/contact", { method: "POST", headers: { "x-forwarded-for": ip }, body: typeof body === "string" ? body : JSON.stringify(body) }));

beforeEach(() => {
  vi.clearAllMocks();
  resetRateLimits();
  db.contactMessage.create.mockResolvedValue({ id: "m1" });
});

describe("POST /api/contact", () => {
  it("saves a valid message", async () => {
    const res = await send(valid);
    expect(res.status).toBe(200);
    expect(db.contactMessage.create).toHaveBeenCalledWith({ data: valid });
  });

  it("returns field errors and saves nothing", async () => {
    const res = await send({ ...valid, email: "nope" });
    expect(res.status).toBe(400);
    expect((await res.json()).errors.email).toMatch(/valid email/);
    expect(db.contactMessage.create).not.toHaveBeenCalled();
  });

  it("answers bots like people but doesn't save them", async () => {
    const res = await send({ ...valid, website: "spam.example" });
    expect(res.status).toBe(200);
    expect(db.contactMessage.create).not.toHaveBeenCalled();
  });

  it("refuses a body that isn't JSON", async () => {
    expect((await send("not json")).status).toBe(400);
  });

  it("stops the sixth message in ten minutes from one address", async () => {
    for (let i = 0; i < 5; i++) expect((await send(valid)).status).toBe(200);
    expect((await send(valid)).status).toBe(429);
    expect((await send(valid, "2.2.2.2")).status).toBe(200);
  });

  it("saves a message sent again after a lost reply only once", async () => {
    const id = "0b9f4c1e-8a52-4c8e-9d0b-1f2e3d4c5b6a";
    expect((await send({ ...valid, id })).status).toBe(200);
    expect(db.contactMessage.create).toHaveBeenLastCalledWith({ data: { id, ...valid } });
    db.contactMessage.create.mockRejectedValue(Object.assign(new Error("taken"), { code: "P2002" }));
    expect((await send({ ...valid, id })).status).toBe(200);
  });

  it("ignores an id that isn't one of the form's", async () => {
    await send({ ...valid, id: "msg1" });
    expect(db.contactMessage.create).toHaveBeenCalledWith({ data: valid });
  });

  it("says so when the database refuses", async () => {
    db.contactMessage.create.mockRejectedValue(new Error("down"));
    const res = await send(valid);
    expect(res.status).toBe(500);
    expect((await res.json()).error).toMatch(/couldn't be saved/);
  });
});
