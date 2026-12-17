"use client";

import { useEffect, useRef, useState } from "react";
import { EditForm, useMarkDirty } from "@/components/admin/kit/edit-form";
import { FilmPicker } from "@/components/admin/kit/film-picker";
import { posterAt } from "@/lib/poster";

const RANKS = [1, 2, 3];

function Thumb({ url }) {
  return url ? <img className="thumb" src={posterAt(url, "w92")} alt="" width="52" height="78" /> : <span className="thumb" />;
}

function itemLabel(item) {
  return `${item.title}${item.year ? ` (${item.year})` : ""}`;
}

// Asks before a film takes a rank that someone already holds.
function ReplaceDialog({ pending, onConfirm, onCancel }) {
  const ref = useRef(null);
  useEffect(() => {
    if (pending) ref.current?.showModal();
    else ref.current?.close();
  }, [pending]);
  return (
    <dialog ref={ref} aria-labelledby="replace-h" onClose={onCancel}>
      {pending && (
        <>
          <h2 id="replace-h">Replace #{pending.rank}?</h2>
          <p>{pending.holder.title} is #{pending.rank} today.</p>
          <ul>
            <li>{pending.item.title} becomes #{pending.rank}</li>
            <li>{pending.holder.title} moves to the honorable mentions (not deleted)</li>
          </ul>
          <div className="actions">
            <button type="button" className="btn" onClick={onCancel} autoFocus>Cancel</button>
            <button type="button" className="btn btn-primary" onClick={onConfirm}>Replace</button>
          </div>
        </>
      )}
    </dialog>
  );
}

function AngleInput({ pick, placeholder, onChange }) {
  return (
    <input type="text" value={pick.angleLabel ?? ""} placeholder={placeholder} maxLength={80}
      aria-label={`Angle label for ${pick.title}`} onChange={(e) => onChange(e.target.value)} />
  );
}

function Slot({ rank, pick, available, onPick, onAngle, onRemove, kindLabel }) {
  if (!pick) {
    return (
      <div className="slot empty">
        <div className="rank">#{rank}</div>
        <div>
          <div className="small muted" style={{ marginBottom: 6 }}>Empty: the public page shows a gap here.</div>
          <FilmPicker items={available} onPick={onPick} placeholder={`Search a ${kindLabel} for #${rank}…`} label={`Choose #${rank}`} />
        </div>
      </div>
    );
  }
  return (
    <div className={`slot${rank === 1 ? " first" : ""}`}>
      <div className="rank">#{rank}</div>
      <Thumb url={pick.posterUrl} />
      <div>
        <div className="who-title">{itemLabel(pick)}</div>
        <AngleInput pick={pick} placeholder="Angle label, e.g. Goofy, Dark wildcard" onChange={onAngle} />
      </div>
      <div className="slot-actions">
        <button type="button" className="btn btn-sm btn-ghost" onClick={onRemove}>Remove<span className="sr-only"> {pick.title}</span></button>
      </div>
    </div>
  );
}

function Mention({ pick, onAngle, onPromote, onRemove }) {
  return (
    <div className="slot" style={{ gridTemplateColumns: "52px 1fr auto" }}>
      <Thumb url={pick.posterUrl} />
      <div>
        <div className="who-title">{itemLabel(pick)}</div>
        <AngleInput pick={pick} placeholder="Angle (optional)" onChange={onAngle} />
      </div>
      <div className="slot-actions" style={{ display: "flex", gap: 6, alignItems: "center" }}>
        <select aria-label={`Promote ${pick.title}`} value="" onChange={(e) => e.target.value && onPromote(Number(e.target.value))}>
          <option value="">Promote…</option>
          {RANKS.map((r) => <option key={r} value={r}>to #{r}</option>)}
        </select>
        <button type="button" className="btn btn-sm btn-ghost" onClick={onRemove}>Remove<span className="sr-only"> {pick.title}</span></button>
      </div>
    </div>
  );
}

// Picks editor for one kind (films or groups). State is the list of
// { itemId, rank, angleLabel, title, year, posterUrl }.
function PicksEditor({ picks, setPicks, items, kindLabel }) {
  const markDirty = useMarkDirty();
  const [pending, setPending] = useState(null);
  const used = new Set(picks.map((p) => p.itemId));
  const available = items.filter((it) => !used.has(it.id));

  function update(next) {
    setPicks(next);
    markDirty();
  }

  function place(item, rank) {
    const holder = picks.find((p) => p.rank === rank && p.itemId !== item.id);
    if (holder) return setPending({ item, rank, holder });
    return commitPlace(item, rank);
  }

  function commitPlace(item, rank) {
    const without = picks.filter((p) => p.itemId !== item.id);
    const existing = picks.find((p) => p.itemId === item.id);
    const demoted = without.map((p) => (p.rank === rank ? { ...p, rank: null } : p));
    update([...demoted, { itemId: item.id, title: item.title, year: item.year, posterUrl: item.posterUrl, angleLabel: existing?.angleLabel ?? "", rank }]);
    setPending(null);
  }

  const setAngle = (itemId, angleLabel) => update(picks.map((p) => (p.itemId === itemId ? { ...p, angleLabel } : p)));
  const remove = (itemId) => update(picks.filter((p) => p.itemId !== itemId));
  const mentions = picks.filter((p) => !p.rank);

  return (
    <>
      <section className="panel" aria-labelledby="picks-h">
        <div className="panel-head"><div><h2 id="picks-h">The three picks</h2><p>Three very different {kindLabel}s. The angle label says how each one is different.</p></div></div>
        {RANKS.map((rank) => {
          const pick = picks.find((p) => p.rank === rank);
          return (
            <Slot key={rank} rank={rank} pick={pick} available={available} kindLabel={kindLabel}
              onPick={(item) => place(item, rank)} onAngle={(v) => setAngle(pick.itemId, v)} onRemove={() => remove(pick.itemId)} />
          );
        })}
      </section>
      <section className="panel" aria-labelledby="hm-h">
        <h2 id="hm-h">Honorable mentions</h2>
        <div className="stack-sm">
          {mentions.map((p) => (
            <Mention key={p.itemId} pick={p} onAngle={(v) => setAngle(p.itemId, v)} onRemove={() => remove(p.itemId)}
              onPromote={(rank) => place({ id: p.itemId, title: p.title, year: p.year, posterUrl: p.posterUrl }, rank)} />
          ))}
          {mentions.length === 0 && <p className="small muted">None yet. They show under the top 3, for people who've seen those.</p>}
        </div>
        <div style={{ marginTop: 12 }}>
          <span className="label">Add an honorable mention</span>
          <div style={{ marginTop: 6 }}>
            <FilmPicker items={available} label="Add an honorable mention" placeholder={`Search a ${kindLabel}…`}
              onPick={(item) => update([...picks, { itemId: item.id, title: item.title, year: item.year, posterUrl: item.posterUrl, angleLabel: "", rank: null }])} />
          </div>
        </div>
      </section>
      <ReplaceDialog pending={pending} onCancel={() => setPending(null)} onConfirm={() => commitPlace(pending.item, pending.rank)} />
    </>
  );
}

function serialise(picks) {
  return JSON.stringify(picks.map((p) => ({ itemId: p.itemId, rank: p.rank, angleLabel: p.angleLabel })));
}

function paragraphCount(text) {
  return text.split(/\n\s*\n/).filter((p) => p.trim()).length;
}

function Details({ category, type, setType }) {
  const markDirty = useMarkDirty();
  const [intro, setIntro] = useState(category.description ?? "");
  const n = paragraphCount(intro);
  return (
    <section className="panel" aria-labelledby="mood-h">
      <h2 id="mood-h">The mood</h2>
      <div className="field">
        <label htmlFor="title">Title<span className="req"> *</span></label>
        <input id="title" name="title" type="text" required defaultValue={category.title ?? ""} />
      </div>
      <div className="field">
        <label htmlFor="description">Intro<span className="req"> *</span></label>
        <textarea id="description" name="description" rows={9} required value={intro} onChange={(e) => setIntro(e.target.value)} />
        <div className="hint">{n} paragraph{n === 1 ? "" : "s"} · shown in full, before the picks. Leave a blank line between paragraphs.</div>
      </div>
      <div className="field">
        <span className="label" id="type-label">Picks are</span>
        <div className="chips" role="radiogroup" aria-labelledby="type-label">
          {[["MOVIES", "Single films"], ["GROUPS", "Movie groups (sagas)"]].map(([value, text]) => (
            <label key={value} className="chip">
              <input type="radio" name="categoryType" value={value} checked={type === value} onChange={() => { setType(value); markDirty(); }} />
              <span>{text}</span>
            </label>
          ))}
        </div>
      </div>
    </section>
  );
}

function EditorBody({ category, movies, groups }) {
  const [type, setType] = useState(category.categoryType ?? "MOVIES");
  const [moviePicks, setMoviePicks] = useState(category.moviePicks ?? []);
  const [groupPicks, setGroupPicks] = useState(category.groupPicks ?? []);
  const isGroups = type === "GROUPS";
  return (
    <div className="stack">
      <input type="hidden" name="moviePicks" value={serialise(moviePicks)} />
      <input type="hidden" name="groupPicks" value={serialise(groupPicks)} />
      <Details category={category} type={type} setType={setType} />
      {isGroups
        ? <PicksEditor key="groups" picks={groupPicks} setPicks={setGroupPicks} items={groups} kindLabel="group" />
        : <PicksEditor key="movies" picks={moviePicks} setPicks={setMoviePicks} items={movies} kindLabel="film" />}
    </div>
  );
}

/** Edits a category's title, intro, picks, mentions and angle labels, saved together. */
export function CategoryEditor({ action, category, movies, groups, isNew }) {
  return (
    <EditForm action={action} isNew={isNew} saveLabel={isNew ? "Create category" : "Save changes"}>
      {!isNew && <input type="hidden" name="id" value={category.id} />}
      <EditorBody category={category} movies={movies} groups={groups} />
    </EditForm>
  );
}
