"use client";

import { useState } from "react";
import { EditForm, useMarkDirty } from "@/components/admin/kit/edit-form";
import { FilmPicker } from "@/components/admin/kit/film-picker";
import { posterAt } from "@/lib/poster";

function MemberRow({ member, index, total, onMove, onSpoiler, onRemove }) {
  return (
    <li className="slot" style={{ gridTemplateColumns: "36px 52px 1fr auto" }}>
      <div className="rank" aria-label={`Position ${index + 1}`}>{index + 1}</div>
      {member.posterUrl ? <img className="thumb" src={posterAt(member.posterUrl, "w92")} alt="" width="52" height="78" /> : <span className="thumb" />}
      <div>
        <div className="who-title">{member.title}{member.year ? ` (${member.year})` : ""}</div>
        <label className="small muted" style={{ display: "flex", gap: 6, alignItems: "center", marginTop: 4 }}>
          <input type="checkbox" checked={member.spoilerHidden} onChange={(e) => onSpoiler(e.target.checked)} />
          <span>Hide my take until clicked (spoiler)</span>
        </label>
      </div>
      <div className="slot-actions" style={{ display: "flex", gap: 4 }}>
        <button type="button" className="btn btn-sm btn-ghost" aria-label={`Move ${member.title} up`} disabled={index === 0} onClick={() => onMove(-1)}>↑</button>
        <button type="button" className="btn btn-sm btn-ghost" aria-label={`Move ${member.title} down`} disabled={index === total - 1} onClick={() => onMove(1)}>↓</button>
        <button type="button" className="btn btn-sm btn-ghost" style={{ marginLeft: 16 }} onClick={onRemove}>Remove<span className="sr-only"> {member.title}</span></button>
      </div>
    </li>
  );
}

function Members({ initial, movies }) {
  const markDirty = useMarkDirty();
  const [members, setMembers] = useState(initial);
  const used = new Set(members.map((m) => m.movieId));

  function update(next) {
    setMembers(next);
    markDirty();
  }

  function move(i, delta) {
    const j = i + delta;
    const next = [...members];
    [next[i], next[j]] = [next[j], next[i]];
    update(next);
  }

  const payload = JSON.stringify(members.map((m) => ({ movieId: m.movieId, spoilerHidden: m.spoilerHidden })));
  return (
    <section className="panel" aria-labelledby="members-h">
      <input type="hidden" name="members" value={payload} />
      <div className="panel-head"><div><h2 id="members-h">Films, in watching order</h2><p>Move with the arrows; the order is the order on the site.</p></div></div>
      <ol style={{ listStyle: "none", margin: 0, padding: 0 }}>
        {members.map((m, i) => (
          <MemberRow key={m.movieId} member={m} index={i} total={members.length} onMove={(d) => move(i, d)}
            onSpoiler={(v) => update(members.map((x) => (x.movieId === m.movieId ? { ...x, spoilerHidden: v } : x)))}
            onRemove={() => update(members.filter((x) => x.movieId !== m.movieId))} />
        ))}
      </ol>
      {members.length === 0 && <p className="small muted">No films yet.</p>}
      <div style={{ marginTop: 12 }}>
        <span className="label">Add a film</span>
        <div style={{ marginTop: 6 }}>
          <FilmPicker items={movies.filter((m) => !used.has(m.id))} label="Add a film to the group"
            onPick={(m) => update([...members, { movieId: m.id, title: m.title, year: m.year, posterUrl: m.posterUrl, spoilerHidden: false }])} />
        </div>
      </div>
    </section>
  );
}

/** Group title, description and films in order, saved together. */
export function GroupEditor({ action, group, movies, isNew }) {
  return (
    <EditForm action={action} isNew={isNew} saveLabel={isNew ? "Create group" : "Save changes"}>
      {!isNew && <input type="hidden" name="id" value={group.id} />}
      <div className="stack">
        <section className="panel" aria-labelledby="group-h">
          <h2 id="group-h">The group</h2>
          <div className="field"><label htmlFor="title">Title<span className="req"> *</span></label><input id="title" name="title" type="text" required defaultValue={group.title ?? ""} /></div>
          <div className="field"><label htmlFor="description">Description</label><textarea id="description" name="description" rows={4} defaultValue={group.description ?? ""} /></div>
        </section>
        <Members initial={group.members ?? []} movies={movies} />
      </div>
    </EditForm>
  );
}
