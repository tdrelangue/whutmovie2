"use client";

import { useId, useMemo, useState } from "react";

const MAX_RESULTS = 40;

function matches(item, query) {
  if (!query) return true;
  const q = query.toLowerCase();
  return item.title.toLowerCase().includes(q) || String(item.year ?? "").includes(q);
}

/**
 * Search-as-you-type film chooser (combobox). `items` are
 * `{ id, title, year, posterUrl, note }`; `onPick(item)` gets the choice.
 */
export function FilmPicker({ items, onPick, placeholder = "Search a film…", label = "Search a film" }) {
  const listId = useId();
  const [query, setQuery] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const [active, setActive] = useState(0);
  const results = useMemo(() => items.filter((it) => matches(it, query)).slice(0, MAX_RESULTS), [items, query]);

  function choose(item) {
    onPick(item);
    setQuery("");
    setIsOpen(false);
  }

  function handleKeyDown(e) {
    if (e.key === "ArrowDown") { e.preventDefault(); setIsOpen(true); setActive((a) => Math.min(a + 1, results.length - 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
    else if (e.key === "Enter" && isOpen && results[active]) { e.preventDefault(); choose(results[active]); }
    else if (e.key === "Escape") setIsOpen(false);
  }

  return (
    <div className={`picker${isOpen ? " open" : ""}`}>
      <input type="search" role="combobox" aria-label={label} aria-expanded={isOpen} aria-controls={listId}
        aria-autocomplete="list" aria-activedescendant={isOpen && results[active] ? `${listId}-${active}` : undefined}
        placeholder={placeholder} value={query} autoComplete="off"
        onChange={(e) => { setQuery(e.target.value); setIsOpen(true); setActive(0); }}
        onFocus={() => setIsOpen(true)} onBlur={() => setTimeout(() => setIsOpen(false), 150)}
        onKeyDown={handleKeyDown} />
      <div className="picker-list" role="listbox" id={listId}>
        {results.length === 0 && <div className="picker-empty">No film matches “{query}”.</div>}
        {results.map((item, i) => (
          <div key={item.id} id={`${listId}-${i}`} role="option" aria-selected={i === active} className="picker-option"
            onMouseDown={(e) => { e.preventDefault(); choose(item); }} onMouseEnter={() => setActive(i)}>
            {item.posterUrl ? <img className="thumb" src={item.posterUrl} alt="" width="30" height="45" /> : <span className="thumb" />}
            <span>{item.title}{item.year ? ` (${item.year})` : ""}{item.note && <small>{item.note}</small>}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
