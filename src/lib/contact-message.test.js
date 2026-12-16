import { describe, expect, it } from "vitest";
import { messagesExport, readContactMessage } from "./contact-message";

const valid = { name: " Ana ", email: "ana@example.com", message: "Loved the Bromance list." };

describe("readContactMessage", () => {
  it("accepts a valid message and trims it", () => {
    expect(readContactMessage(valid)).toEqual({ message: { name: "Ana", email: "ana@example.com", message: "Loved the Bromance list." } });
  });

  it("explains every missing or wrong field", () => {
    const { errors } = readContactMessage({ email: "nope", message: "short" });
    expect(errors).toEqual({ name: "Name is required", email: "Please enter a valid email address", message: "Message must be at least 10 characters" });
  });

  it("refuses very long messages", () => {
    expect(readContactMessage({ ...valid, message: "x".repeat(5001) }).errors.message).toMatch(/under 5000/);
  });

  it("flags the hidden field as spam", () => {
    expect(readContactMessage({ ...valid, website: "http://spam" })).toEqual({ spam: true });
  });

  it("survives a body that isn't an object", () => {
    expect(readContactMessage(null).errors.name).toBe("Name is required");
    expect(readContactMessage({ name: 42 }).errors.name).toBe("Name is required");
  });
});

describe("messagesExport", () => {
  it("lists messages with dates and read state", () => {
    const sent = new Date("2026-12-13T10:00:00Z");
    const file = messagesExport([{ name: "Ana", email: "a@b.co", message: "Hi there you", createdAt: sent, readAt: null }], sent);
    expect(file).toEqual({ exportedAt: sent.toISOString(), count: 1, messages: [{ name: "Ana", email: "a@b.co", message: "Hi there you", sentAt: sent.toISOString(), readAt: null }] });
  });
});
