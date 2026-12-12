(function () {
  const { A, el, mount, notes, thumb, confirmDialog, saveBar, picker, toast } = WM;
  const isNew = new URLSearchParams(location.search).has("new");
  mount("categories");
  const main = document.getElementById("main");

  const src = isNew ? null : A.categories.find((c) => c.slug === "spy-movies") || A.categories[0];
  const cat = isNew
    ? { title: "", slug: "", description: "", picks: [] }
    : { ...src, picks: src.picks.map((p) => ({ ...p })) };
  const save = saveBar(isNew ? "Create category" : "Save changes");
  const dirty = () => save.dirty();

  const movieItems = A.movies.map((m) => ({ title: m.title, year: m.year, poster: m.poster, slug: m.slug, note: m.inCategories.length ? "in " + m.inCategories.length + " categor" + (m.inCategories.length > 1 ? "ies" : "y") : "in no category" }));
  const usedSlugs = () => new Set(cat.picks.map((p) => p.slug));
  const available = () => movieItems.filter((m) => !usedSlugs().has(m.slug));

  // --- Details
  const title = el("input", { type: "text", id: "c-title", value: cat.title, on: { input: dirty } });
  const intro = el("textarea", { id: "c-intro", rows: "9", on: { input: dirty } });
  intro.value = cat.description;
  const paraCount = () => intro.value.split(/\n\s*\n/).filter((p) => p.trim()).length;
  const introHint = el("div", { class: "hint" });
  const updateHint = () => (introHint.textContent = `${paraCount()} paragraph${paraCount() === 1 ? "" : "s"} · shown in full, before the picks. Leave a blank line between paragraphs.`);
  intro.addEventListener("input", updateHint);
  updateHint();

  const details = el("section", { class: "panel", "aria-labelledby": "cd-h" }, [
    el("h2", { id: "cd-h", text: "The mood" }),
    el("div", { class: "field" }, [el("label", { for: "c-title" }, [document.createTextNode("Title"), el("span", { class: "req", text: " *" })]), title]),
    el("div", { class: "field" }, [el("label", { for: "c-intro" }, [document.createTextNode("Intro"), el("span", { class: "req", text: " *" })]), intro, introHint]),
    el("div", { class: "field" }, [
      el("span", { class: "label", text: "Picks are" }),
      el("div", { class: "chips", role: "radiogroup", "aria-label": "Picks are" }, [
        el("label", { class: "chip" }, [el("input", { type: "radio", name: "ptype", checked: true, on: { change: dirty } }), el("span", { text: "Single films" })]),
        el("label", { class: "chip" }, [el("input", { type: "radio", name: "ptype", on: { change: dirty } }), el("span", { text: "Movie groups (sagas)" })]),
      ]),
    ]),
  ]);

  // --- Picks: three fixed slots
  const slotsWrap = el("div");
  const mentionsWrap = el("div");

  function angleInput(p) {
    const inp = el("input", { type: "text", value: p.angle || "", placeholder: p.hm ? "Angle (optional)" : "Angle label, e.g. Goofy, Dark wildcard", "aria-label": "Angle label for " + p.title });
    inp.addEventListener("input", () => { p.angle = inp.value; dirty(); });
    return inp;
  }

  function placeIn(rank, movie) {
    const current = cat.picks.find((p) => !p.hm && p.rank === rank);
    const put = () => {
      if (current) { current.hm = true; current.rank = null; }
      cat.picks.push({ rank, hm: false, angle: "", title: movie.title, slug: movie.slug, year: movie.year, poster: movie.poster });
      dirty();
      render();
      toast(current ? `${movie.title} is #${rank}. ${current.title} moved to the honorable mentions.` : `${movie.title} is #${rank}.`);
    };
    if (!current) return put();
    confirmDialog({ title: `Replace #${rank}?`, body: `${current.title} is #${rank} today.`, list: [`${movie.title} becomes #${rank}`, `${current.title} moves to the honorable mentions (not deleted)`], confirmLabel: "Replace", onConfirm: put });
  }

  function slot(rank) {
    const p = cat.picks.find((x) => !x.hm && x.rank === rank);
    if (!p) {
      return el("div", { class: "slot empty" }, [
        el("div", { class: "rank", text: "#" + rank }),
        el("div", {}, [el("div", { class: "small muted", style: "margin-bottom:6px", text: "Empty: the public page shows a gap here." }), picker({ items: available(), placeholder: `Search a film for #${rank}…`, onPick: (m) => placeIn(rank, m) })]),
      ]);
    }
    return el("div", { class: "slot" + (rank === 1 ? " first" : "") }, [
      el("div", { class: "rank", text: "#" + rank }),
      thumb(p.poster),
      el("div", {}, [el("div", { class: "who-title", text: p.title + (p.year ? " (" + p.year + ")" : "") }), angleInput(p)]),
      el("div", { class: "slot-actions" }, [
        el("button", { class: "btn btn-sm btn-ghost", type: "button", text: "Swap…", on: { click: () => swapDialog(rank) } }),
        el("button", { class: "btn btn-sm btn-ghost", type: "button", text: "Remove", on: { click: () => confirmDialog({ title: `Remove ${p.title} from #${rank}?`, body: "The film stays in your library; only this pick is removed.", confirmLabel: "Remove pick", onConfirm: () => { cat.picks = cat.picks.filter((x) => x !== p); dirty(); render(); } }) } }),
      ]),
    ]);
  }

  function swapDialog(rank) {
    const dlg = el("dialog", { "aria-labelledby": "sw-h" }, [
      el("h2", { id: "sw-h", text: `Who should be #${rank}?` }),
      el("p", { text: "Search your library. If the spot is taken, the current pick moves to the honorable mentions." }),
      picker({ items: available(), onPick: (m) => { dlg.close(); placeIn(rank, m); } }),
      el("div", { class: "actions" }, [el("button", { class: "btn", type: "button", text: "Cancel", on: { click: () => dlg.close() } })]),
    ]);
    dlg.addEventListener("close", () => dlg.remove());
    document.body.append(dlg);
    dlg.showModal();
  }

  function mentionRow(p) {
    return el("div", { class: "slot", style: "grid-template-columns:52px 1fr auto" }, [
      thumb(p.poster),
      el("div", {}, [el("div", { class: "who-title", text: p.title + (p.year ? " (" + p.year + ")" : "") }), angleInput(p)]),
      el("div", { class: "slot-actions" }, [
        el("select", { "aria-label": "Promote " + p.title, on: { change: (e) => { const r = parseInt(e.target.value, 10); if (r) { cat.picks = cat.picks.filter((x) => x !== p); placeIn(r, p); } } } }, [el("option", { value: "", text: "Promote…" }), ...[1, 2, 3].map((r) => el("option", { value: String(r), text: "to #" + r }))]),
        el("button", { class: "btn btn-sm btn-ghost", type: "button", text: "Remove", on: { click: () => { cat.picks = cat.picks.filter((x) => x !== p); dirty(); render(); toast("Removed from the mentions. Save to keep it."); } } }),
      ]),
    ]);
  }

  function render() {
    slotsWrap.replaceChildren(...[1, 2, 3].map(slot));
    const hms = cat.picks.filter((p) => p.hm);
    mentionsWrap.replaceChildren(
      ...(hms.length ? hms.map(mentionRow) : [el("p", { class: "small muted", text: "None yet. They show under the top 3, for people who've seen them." })]),
      el("div", { style: "margin-top:12px" }, [el("label", { class: "label", text: "Add an honorable mention" }), el("div", { style: "margin-top:6px" }, [picker({ items: available(), onPick: (m) => { cat.picks.push({ rank: null, hm: true, angle: "", ...m }); dirty(); render(); } })])])
    );
  }

  const picksPanel = el("section", { class: "panel", "aria-labelledby": "p-h" }, [
    el("div", { class: "panel-head" }, [el("div", {}, [el("h2", { id: "p-h", text: "The three picks" }), el("p", { text: "Three very different films. The angle label says how each one is different." })])]),
    slotsWrap,
  ]);
  const mentionsPanel = el("section", { class: "panel", "aria-labelledby": "m-h" }, [el("h2", { id: "m-h", text: "Honorable mentions" }), mentionsWrap]);

  const side = el("div", { class: "stack" }, [
    el("section", { class: "panel", "aria-labelledby": "ca-h" }, [
      el("h2", { id: "ca-h", text: "Page address" }),
      isNew ? el("p", { class: "small muted", text: "Made from the title when you create it, then it stays fixed." }) : el("div", {}, [el("div", { class: "locked" }, [el("span", { text: "🔒" }), el("code", { text: "/categories/" + cat.slug })]), el("p", { class: "small muted", text: "Your title is “" + cat.title + "” but the address stays /categories/" + cat.slug + ", so old links keep working." })]),
    ]),
    isNew ? null : el("section", { class: "panel danger-zone", "aria-labelledby": "cx-h" }, [
      el("h2", { id: "cx-h", text: "Delete this category" }),
      el("p", { class: "small muted", text: "The films stay in your library." }),
      el("button", { class: "btn btn-danger btn-sm", type: "button", text: "Delete category…", on: { click: () => confirmDialog({ title: "Delete “" + cat.title + "”?", body: "The page disappears from the site. The films stay in your library. There's no undo.", list: [cat.picks.filter((p) => !p.hm).length + " picks and " + cat.picks.filter((p) => p.hm).length + " honorable mentions are unlinked"], typeToConfirm: "DELETE", confirmLabel: "Delete for good", onConfirm: () => toast("(mock) deleted") }) } }),
    ]),
  ].filter(Boolean));

  main.append(
    el("a", { class: "crumb", href: "categories.html", text: "← Categories" }),
    el("div", { class: "page-head" }, [el("div", {}, [el("h1", { text: isNew ? "New category" : cat.title }), el("p", { class: "sub", text: isNew ? "Title and intro first, then the three picks." : "Everything here saves together." })]), isNew ? null : el("a", { class: "btn btn-ghost", href: "../category-v2.html", text: "View on site ↗" })]),
    el("div", { class: "grid-2" }, [el("div", { class: "stack" }, [details, picksPanel, mentionsPanel]), side]),
    save.bar,
    notes([
      "Picks are three fixed slots. Each film is chosen by typing (search with posters) instead of a 128-film dropdown.",
      "Putting a film in a taken slot asks first, and the old pick moves to the honorable mentions instead of silently vanishing.",
      "Honorable mentions can be promoted to #1, #2 or #3 in one step.",
      "Picks, mentions, angle labels, title and intro all save together with one button, and the bar tells you when something isn't saved. Today adding or removing a pick saves at once while the title and angles need another button.",
      "The address is locked (this example: the title changed to “Are you the double agent or am I”, the address stays /categories/spy-movies). Today the next save would move it.",
      "The intro box counts paragraphs and says how it shows on the site, since the public page now shows it in full before the picks.",
    ])
  );
  render();
})();
