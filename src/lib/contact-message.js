// Checks a contact form submission. Pure: used by the API route and tests.

export const LIMITS = { name: 100, email: 200, messageMin: 10, messageMax: 5000 };
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const clean = (value) => (typeof value === "string" ? value.trim() : "");

/**
 * @param {unknown} body the parsed JSON body
 * @returns {{ message: {name: string, email: string, message: string} } | { errors: Record<string, string> } | { spam: true }}
 */
export function readContactMessage(body) {
  const input = body && typeof body === "object" ? body : {};
  // "website" is a field people never see; bots fill it in.
  if (clean(input.website)) return { spam: true };

  const name = clean(input.name);
  const email = clean(input.email);
  const message = clean(input.message);
  const errors = {};

  if (!name) errors.name = "Name is required";
  else if (name.length > LIMITS.name) errors.name = `Keep your name under ${LIMITS.name} characters`;

  if (!email) errors.email = "Email is required";
  else if (email.length > LIMITS.email || !EMAIL.test(email)) errors.email = "Please enter a valid email address";

  if (!message) errors.message = "Message is required";
  else if (message.length < LIMITS.messageMin) errors.message = `Message must be at least ${LIMITS.messageMin} characters`;
  else if (message.length > LIMITS.messageMax) errors.message = `Keep it under ${LIMITS.messageMax} characters`;

  return Object.keys(errors).length ? { errors } : { message: { name, email, message } };
}

/** The messages as an export file. */
export function messagesExport(messages, now = new Date()) {
  return {
    exportedAt: now.toISOString(),
    count: messages.length,
    messages: messages.map((m) => ({
      name: m.name, email: m.email, message: m.message,
      sentAt: m.createdAt.toISOString(), readAt: m.readAt ? m.readAt.toISOString() : null,
    })),
  };
}
