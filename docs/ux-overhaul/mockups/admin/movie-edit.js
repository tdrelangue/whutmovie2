(function () {
  const { A, el, mount, notes, poster, confirmDialog, saveBar, toast, runtimeText } = WM;
  const params = new URLSearchParams(location.search);
  const isNew = params.has("new");
  const showError = params.has("error");
  const mode = isNew ? "new" : showError ? "error" : "edit";

  const modeBtn = (id, label, href) => el("button", { type: "button", "aria-pressed": String(mode === id), text: label, on: { click: () => (location.href = href) } });
  mount("movies", { mockControls: [el("span", { text: "State:" }), modeBtn("edit", "Editing", "movie-edit.html"), modeBtn("error", "Save failed", "movie-edit.html?error"), modeBtn("new", "New movie", "movie-edit.html?new")] });
  const main = document.getElementById("main");

  const base = A.movies.find((m) => m.slug === "les-bronzes") || A.movies[0];
  const m = isNew ? { title: "", slug: "", year: "", runtime: "", tmdbId: "", poster: "", whutSummary: "", description: "", genres: [], streaming: [], inCategories: [] } : base;
  const save = saveBar(isNew ? "Add movie" : "Save changes", () => {
    if (isNew) { toast("Movie added. Now put it in a category →"); return false; }
  });
  const markDirty = () => save.dirty();

  function field(label, input, hint, required) {
    const id = "f" + Math.random().toString(36).slice(2, 7);
    input.id = id;
    input.addEventListener("input", markDirty);
    return el("div", { class: "field" }, [el("label", { for: id }, [document.createTextNode(label), required ? el("span", { class: "req", text: " *" }) : null]), input, hint ? el("div", { class: "hint", text: hint }) : null]);
  }

  // --- Left column: the film itself
  const clash = "Chef";
  const title = el("input", { type: "text", value: showError ? clash : m.title, required: true, "aria-invalid": showError ? "true" : null });
  const details = el("section", { class: "panel", "aria-labelledby": "d-h" }, [
    el("div", { class: "panel-head" }, [el("h2", { id: "d-h", text: "The film" }), el("button", { class: "btn btn-sm", type: "button", text: "Fetch from TMDB", on: { click: () => toast("TMDB: poster, synopsis, runtime and ID filled in. Review, then save.") } })]),
    field("Title", title, showError ? "Another film is already called “" + clash + "”." : null, true),
    el("div", { class: "row" }, [
      field("Year", el("input", { type: "number", value: m.year || "", min: "1900", max: "2100" })),
      field("Runtime (minutes)", el("input", { type: "number", value: m.runtime || "", min: "1" }), m.runtime ? "Shows as " + runtimeText(m.runtime) : "Filled by Fetch from TMDB"),
      field("TMDB ID", el("input", { type: "number", value: m.tmdbId || "" }), "Used by the nightly sync"),
    ]),
  ]);

  const take = el("textarea", { rows: "5" });
  take.value = m.whutSummary;
  const takeCount = el("div", { class: "hint", text: take.value.length + " characters · shown on category pages and the film page" });
  take.addEventListener("input", () => (takeCount.textContent = take.value.length + " characters · shown on category pages and the film page"));
  const synopsis = el("textarea", { rows: "4" });
  synopsis.value = m.description || "";
  const writing = el("section", { class: "panel", "aria-labelledby": "w-h" }, [
    el("h2", { id: "w-h", text: "Your words" }),
    el("div", { class: "field" }, [el("label", { for: "take" }, [document.createTextNode("My take"), el("span", { class: "req", text: " *" })]), take, takeCount]),
    field("Official synopsis", synopsis, "The boring one. Optional; TMDB can fill it."),
  ]);
  take.id = "take";
  take.addEventListener("input", markDirty);

  const genreChips = el("div", { class: "chips", role: "group", "aria-labelledby": "g-h" }, A.genres.map((g) =>
    el("label", { class: "chip" }, [el("input", { type: "checkbox", checked: m.genres.includes(g.name), on: { change: markDirty } }), el("span", { text: g.name })])
  ));
  const genres = el("section", { class: "panel" }, [el("h2", { id: "g-h", text: "Genres" }), genreChips]);

  // --- Right column: poster, address, where it's used, streaming, delete
  const posterPanel = el("section", { class: "panel" }, [
    m.poster ? el("img", { src: poster(m.poster, "w342"), alt: "Poster of " + m.title, style: "width:100%;border-radius:8px;display:block", width: "300", height: "450" }) : el("div", { class: "muted small", text: "No poster yet. Fetch from TMDB to get one." }),
  ]);

  const address = el("section", { class: "panel", "aria-labelledby": "a-h" }, [
    el("h2", { id: "a-h", text: "Page address" }),
    isNew
      ? el("p", { class: "small muted", text: "Made from the title when you add the movie (accents kept as plain letters: é → e). It won't change after that." })
      : el("div", {}, [
          el("div", { class: "locked" }, [el("span", { text: "🔒" }), el("code", { text: "/movies/" + m.slug })]),
          el("p", { class: "small muted", text: "Stays the same when you edit the title, so shared links keep working." }),
          el("button", { class: "btn btn-sm btn-ghost", type: "button", text: "Change address…", on: { click: () => confirmDialog({ title: "Change this film's address?", body: "Links people have shared to /movies/" + m.slug + " will stop working.", confirmLabel: "Change address", onConfirm: () => toast("(mock) address field unlocked") }) } }),
        ]),
  ]);

  const usedList = el("ul", { class: "todo" }, m.inCategories.map((c) => el("li", {}, [
    el("div", {}, [el("span", { class: "tag" + (c.rank ? " rank" : ""), text: c.rank ? "#" + c.rank : "HM" }), document.createTextNode(" " + c.title), c.angle ? el("div", { class: "small muted", text: c.angle }) : null]),
    el("a", { class: "btn btn-sm btn-ghost", href: "category-edit.html", text: "Open" }),
  ])));
  const catSelect = el("select", { "aria-label": "Category" }, [el("option", { text: "Choose a category…" }), ...A.categories.filter((c) => c.type !== "GROUPS").map((c) => el("option", { text: c.title }))]);
  const rankSelect = el("select", { "aria-label": "Place" }, ["Honorable mention", "#1", "#2", "#3"].map((t) => el("option", { text: t })));
  const rankWarn = el("p", { class: "small", style: "color:var(--warn);margin:6px 0 0", "aria-live": "polite" });
  function checkRank() {
    const cat = A.categories.find((c) => c.title === catSelect.value);
    const r = parseInt(rankSelect.value.slice(1), 10);
    const taken = cat && r ? cat.picks.find((p) => p.rank === r && !p.hm) : null;
    rankWarn.textContent = taken ? `#${r} is ${taken.title} today. Adding this film there moves ${taken.title} to the honorable mentions.` : "";
  }
  catSelect.addEventListener("change", checkRank);
  rankSelect.addEventListener("change", checkRank);
  const used = el("section", { class: "panel", "aria-labelledby": "u-h" }, [
    el("h2", { id: "u-h", text: "In categories" }),
    m.inCategories.length ? usedList : el("p", { class: "small muted", text: "Not in any category yet, so it only shows in the Movies list." }),
    el("div", { class: "label", style: "margin-top:12px", text: "Add to a category" }),
    el("div", { style: "display:grid;gap:8px;margin-top:6px" }, [catSelect, rankSelect, rankWarn, el("button", { class: "btn btn-sm", type: "button", text: "Add", on: { click: () => { markDirty(); toast("Added. Save to keep it."); } } })]),
  ]);

  const tmdbLinks = m.streaming.filter((s) => s.source === "TMDB");
  const manual = m.streaming.filter((s) => s.source !== "TMDB");
  const streaming = el("section", { class: "panel", "aria-labelledby": "s-h" }, [
    el("h2", { id: "s-h", text: "Where to watch" }),
    el("div", { class: "small muted", text: "From TMDB (refreshed by the sync, read-only):" }),
    el("div", { style: "margin:6px 0 12px" }, tmdbLinks.length ? tmdbLinks.map((s) => el("span", { class: "tag", text: s.platform + " · " + s.region })) : [el("span", { class: "small muted", text: "None. The public page points to JustWatch." })]),
    el("div", { class: "small muted", text: "Added by you (kept by the sync):" }),
    el("div", { style: "margin:6px 0 8px" }, manual.length ? manual.map((s) => el("span", { class: "tag", text: s.platform + " · " + s.region })) : [el("span", { class: "small muted", text: "None" })]),
    el("button", { class: "btn btn-sm", type: "button", text: "+ Add a link", on: { click: () => toast("(mock) platform, region and URL fields open here") } }),
  ]);

  const danger = isNew ? null : el("section", { class: "panel danger-zone", "aria-labelledby": "x-h" }, [
    el("h2", { id: "x-h", text: "Delete this film" }),
    el("p", { class: "small muted", text: "Removes it from the site and from every category. There's no undo." }),
    el("button", { class: "btn btn-danger btn-sm", type: "button", text: "Delete film…", on: { click: () => confirmDialog({
      title: "Delete “" + m.title + "”?",
      body: "This can't be undone. It will also disappear from:",
      list: m.inCategories.length ? m.inCategories.map((c) => (c.rank ? "#" + c.rank : "Honorable mention") + " in " + c.title) : ["no category (it isn't in any)"],
      typeToConfirm: "DELETE",
      confirmLabel: "Delete for good",
      onConfirm: () => toast("(mock) deleted"),
    }) } }),
  ]);

  const errorBanner = showError ? el("div", { class: "banner error", role: "alert" }, [el("span", { text: "⚠" }), el("div", {}, [el("strong", { text: "Not saved: another film is already called “" + clash + "”." }), el("span", { text: "Pick a different title (add the year, for example) and save again. Everything else you typed is still here." })])]) : null;

  main.append(
    el("a", { class: "crumb", href: "movies.html", text: "← Movies" }),
    el("div", { class: "page-head" }, [el("div", {}, [el("h1", { text: isNew ? "Add a movie" : m.title }), el("p", { class: "sub", text: isNew ? "Start with the title, then Fetch from TMDB." : [m.year, runtimeText(m.runtime)].filter(Boolean).join(" · ") })]), isNew ? null : el("a", { class: "btn btn-ghost", href: "../category-v2.html", text: "View on site ↗" })]),
    errorBanner || "",
    el("div", { class: "grid-2" }, [el("div", { class: "stack" }, [details, writing, genres]), el("div", { class: "stack" }, [posterPanel, address, used, streaming, danger].filter(Boolean))]),
    save.bar,
    notes([
      "Genres are labelled toggles. Today screen readers announce them by database ID (“cmkpirm0r…”).",
      "The page address is locked. Editing the title no longer moves /movies/les-bronzes to /movies/les-bronzs. Changing it is a deliberate step with a warning.",
      "You can put the film in a category from here, with a warning when the rank is taken. Today it's read-only here, and adding at a taken rank on the category page silently replaces the pick.",
      "Failed saves say why and keep what you typed (try “Save failed” in the yellow bar). Today a duplicate title shows “Movie added successfully!” or nothing at all.",
      "One save bar that shows when there are unsaved changes. Delete is at the bottom, behind a confirmation that lists what it breaks and asks you to type DELETE.",
      "TMDB streaming links (replaced by every sync) are separate from the ones you add by hand (which the sync keeps).",
    ])
  );
})();
