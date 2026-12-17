"use client";

import { useEffect, useRef, useState } from "react";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { LIMITS, readContactMessage } from "@/lib/contact-message";
import { sendJson } from "@/lib/send-json";

const FIELDS = ["name", "email", "message"];

function Field({ as: Control = Input, id, label, error, ...control }) {
  return (
    <div className="space-y-2">
      <label htmlFor={id} className="block text-sm font-medium">
        {label} <span className="text-accent-text" aria-hidden="true">*</span>
      </label>
      <Control id={id} name={id} aria-required="true" aria-invalid={error ? "true" : undefined}
        aria-describedby={error ? `${id}-error` : undefined} {...control} />
      {error && <p id={`${id}-error`} className="text-sm text-accent-text" role="alert">{error}</p>}
    </div>
  );
}

function Sent({ onAgain }) {
  const headingRef = useRef(null);
  useEffect(() => headingRef.current?.focus(), []); // the form it replaces had the focus
  return (
    <div className="space-y-4 py-8 text-center" role="status">
      <Check className="mx-auto size-10 text-accent-text" aria-hidden="true" />
      <h2 ref={headingRef} tabIndex={-1} className="text-lg font-semibold outline-none">Message Sent</h2>
      <p className="text-muted-foreground">
        Thank you for reaching out. I&apos;ll get back to you soon.
      </p>
      <Button onClick={onAgain} variant="outline">Send another message</Button>
    </div>
  );
}

export default function ContactForm() {
  const [status, setStatus] = useState("idle"); // idle | sending | sent
  const [errors, setErrors] = useState({});
  const [problem, setProblem] = useState("");
  const formRef = useRef(null);
  const lastSent = useRef({ id: "", content: "" });
  const isSending = status === "sending";
  const isLocked = useRef(false); // `isSending` comes a moment too late for a double press

  // The same message sent again after a lost reply keeps its id, so the server
  // can tell it's the same one. A changed message gets a new id.
  function messageId(body) {
    const content = JSON.stringify(body);
    if (lastSent.current.content !== content) lastSent.current = { id: crypto.randomUUID(), content };
    return lastSent.current.id;
  }

  function refuse(fieldErrors, general = "") {
    setErrors(fieldErrors);
    setProblem(general);
    setStatus("idle");
    const first = FIELDS.find((name) => fieldErrors[name]);
    if (first) formRef.current?.elements.namedItem(first)?.focus();
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (isLocked.current) return;
    const body = Object.fromEntries(new FormData(event.currentTarget));
    const read = readContactMessage(body);
    if (read.errors) return refuse(read.errors);

    setErrors({});
    setProblem("");
    setStatus("sending");
    isLocked.current = true;
    const { isOk, isLost, data } = await sendJson("/api/contact", { body: { ...body, id: messageId(body) } });
    isLocked.current = false;
    if (!isOk && isLost) return refuse({}, "The site didn't answer, so your message may not have arrived. Send it again: I won't get it twice.");
    if (!isOk) return refuse(data.errors ?? {}, data.errors ? "" : data.error || "Your message wasn't sent. Try again in a few minutes.");
    lastSent.current = { id: "", content: "" };
    return setStatus("sent");
  }

  if (status === "sent") return <Sent onAgain={() => setStatus("idle")} />;

  return (
    <form ref={formRef} onSubmit={handleSubmit} className="relative space-y-6" noValidate aria-busy={isSending}>
      <Field id="name" label="Name" type="text" autoComplete="name" maxLength={LIMITS.name} readOnly={isSending} error={errors.name} />
      <Field id="email" label="Email" type="email" autoComplete="email" maxLength={LIMITS.email} readOnly={isSending} error={errors.email} />
      <Field as={Textarea} id="message" label="Message" rows={5} maxLength={LIMITS.messageMax} readOnly={isSending} error={errors.message} />

      {/* Hidden from people; bots that fill it in are ignored. */}
      <div aria-hidden="true" style={{ position: "absolute", left: "-10000px", width: 1, height: 1, overflow: "hidden" }}>
        <label htmlFor="website">Website</label>
        <input id="website" name="website" type="text" tabIndex={-1} autoComplete="off" />
      </div>

      <Button type="submit" className="w-full" isBusy={isSending}>{isSending ? "Sending…" : "Send Message"}</Button>
      {problem && <p className="text-center text-sm text-accent-text" role="alert">{problem}</p>}
    </form>
  );
}
