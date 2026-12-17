"use client";

import { useState } from "react";
import { ConfirmForm } from "@/components/admin/kit/confirm-form";
import { Result } from "@/components/admin/kit/result";
import { SubmitButton } from "@/components/admin/kit/submit-button";
import { useAnswer } from "@/components/admin/kit/use-answer";
import { deleteMessage, setMessageRead } from "@/app/admin/messages/actions";

const FILTERS = [["unread", "Unread"], ["all", "All"]];

function when(iso) {
  return new Date(iso).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" });
}

function replyLink(m) {
  const subject = encodeURIComponent("Re: your message on WhutMovie");
  return `mailto:${encodeURIComponent(m.email)}?subject=${subject}`;
}

function Message({ m, onMark }) {
  const isUnread = !m.readAt;
  const { answer, form } = useAnswer(setMessageRead);

  function handleSubmit(event) {
    onMark(m.id);
    form.onSubmit(event);
  }

  return (
    <article className="panel" aria-labelledby={`msg-${m.id}`} style={isUnread ? { borderColor: "var(--a-bordeaux)" } : undefined}>
      <div className="panel-head">
        <div>
          <h3 id={`msg-${m.id}`}>{isUnread && <span className="pill warn" style={{ marginRight: 8 }}>New</span>}{m.name}</h3>
          <p className="small muted">{m.email} · {when(m.createdAt)}</p>
        </div>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          <a className="btn btn-sm btn-primary" href={replyLink(m)}>Reply by email</a>
          <form action={form.action} onSubmit={handleSubmit}>
            <input type="hidden" name="id" value={m.id} />
            <input type="hidden" name="read" value={isUnread ? "1" : "0"} />
            <SubmitButton>{isUnread ? "Mark read" : "Mark unread"}</SubmitButton>
          </form>
        </div>
      </div>
      <p style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere", margin: 0 }}>{m.message}</p>
      <div className="panel-foot">
        <Result answer={answer} />
        <ConfirmForm action={deleteMessage} fields={{ id: m.id }} trigger="Delete…" triggerClassName="btn btn-sm btn-ghost"
          title={`Delete the message from ${m.name}?`} body="There's no undo. Export first if you want to keep a copy." confirmLabel="Delete message" />
      </div>
    </article>
  );
}

/** The inbox: unread first by default, searchable. */
export function MessagesList({ messages }) {
  const unread = messages.filter((m) => !m.readAt).length;
  const [filter, setFilter] = useState(unread ? "unread" : "all");
  const [query, setQuery] = useState("");
  // Marked during this visit: they stay in place under "Unread", so nothing
  // slides under the pointer and "Mark unread" can take it back.
  const [marked, setMarked] = useState(() => new Set());
  const q = query.trim().toLowerCase();
  const shown = messages
    .filter((m) => filter === "all" || !m.readAt || marked.has(m.id))
    .filter((m) => !q || `${m.name} ${m.email} ${m.message}`.toLowerCase().includes(q));

  function handleFilter(id) {
    setFilter(id);
    setMarked(new Set());
  }

  return (
    <>
      <div className="toolbar" style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginBottom: 12 }}>
        <input type="search" placeholder="Search name, email or text…" aria-label="Search messages" value={query} onChange={(e) => setQuery(e.target.value)} style={{ flex: "1 1 220px" }} />
        <div className="chips" role="group" aria-label="Show">
          {FILTERS.map(([id, label]) => (
            <label key={id} className="chip">
              <input type="radio" name="msg-filter" checked={filter === id} onChange={() => handleFilter(id)} />
              <span>{label} <span className="muted">{id === "unread" ? unread : messages.length}</span></span>
            </label>
          ))}
        </div>
      </div>
      {shown.length === 0
        ? <p className="empty-note">{messages.length === 0 ? "No messages yet. The contact form saves them here." : filter === "unread" && !q ? "All caught up." : "Nothing matches."}</p>
        : <div className="stack">{shown.map((m) => <Message key={m.id} m={m} onMark={(id) => setMarked((all) => new Set(all).add(id))} />)}</div>}
    </>
  );
}
