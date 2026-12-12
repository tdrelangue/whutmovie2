(function () {
  const { A, el, mount, notes, thumb, runtimeText } = WM;
  mount("movies");
  const main = document.getElementById("main");

  const FILTERS = [
    { id: "all", label: "All", test: () => true },
    { id: "orphans", label: "In no category", test: (m) => m.inCategories.length === 0 },
    { id: "nofr", label: "Not streaming in France", test: (m) => !m.streaming.some((s) => s.region === "FR") },
    { id: "notmdb", label: "No TMDB ID", test: (m) => !m.tmdbId },
  ];
  let filter = new URLSearchParams(location.search).get("filter") || "all";
  let query = "";

  const search = el("input", { type: "search", placeholder: "Search title or year…", "aria-label": "Search movies" });
  const filterBar = el("div", { role: "group", "aria-label": "Filter movies", style: "display:flex;gap:6px;flex-wrap:wrap" });
  const tbody = el("tbody");
  const countLine = el("p", { class: "count-line", "aria-live": "polite" });

  function categoryTags(m) {
    if (m.inCategories.length === 0) return [el("span", { class: "muted small", text: "—" })];
    return m.inCategories.map((c) => el("span", { class: "tag" + (c.rank ? " rank" : ""), text: (c.rank ? "#" + c.rank + " " : "HM · ") + c.title }));
  }

  function streamingCell(m) {
    const fr = [...new Set(m.streaming.filter((s) => s.region === "FR").map((s) => s.platform))];
    return fr.length ? el("span", { class: "pill ok", text: fr.length + " in FR" }) : el("span", { class: "pill warn", text: "None in FR" });
  }

  function row(m) {
    return el("tr", {}, [
      el("td", {}, [thumb(m.poster)]),
      el("td", {}, [el("a", { class: "title", href: "movie-edit.html", text: m.title }), el("div", { class: "small muted", text: [m.year, runtimeText(m.runtime)].filter(Boolean).join(" · ") })]),
      el("td", { class: "small" }, categoryTags(m)),
      el("td", {}, [streamingCell(m)]),
      el("td", { class: "nowrap" }, [el("a", { class: "btn btn-sm", href: "movie-edit.html", text: "Edit" })]),
    ]);
  }

  function render() {
    const f = FILTERS.find((x) => x.id === filter) || FILTERS[0];
    const q = query.toLowerCase();
    const rows = A.movies.filter(f.test).filter((m) => !q || m.title.toLowerCase().includes(q) || String(m.year).includes(q));
    tbody.replaceChildren(...rows.map(row));
    countLine.textContent = `${rows.length} of ${A.movies.length} films`;
    filterBar.replaceChildren(
      ...FILTERS.map((x) =>
        el("button", { class: "filter", type: "button", "aria-pressed": String(x.id === filter), on: { click: () => { filter = x.id; render(); } } }, [
          document.createTextNode(x.label),
          el("span", { class: "n", text: String(A.movies.filter(x.test).length) }),
        ])
      )
    );
  }

  search.addEventListener("input", () => { query = search.value.trim(); render(); });

  main.append(
    el("div", { class: "page-head" }, [
      el("div", {}, [el("h1", { text: "Movies" }), el("p", { class: "sub", text: "Every film, searchable. Click one to edit it." })]),
      el("a", { class: "btn btn-primary", href: "movie-edit.html?new", text: "+ Add a movie" }),
    ]),
    el("div", { class: "toolbar" }, [el("div", { class: "search" }, [search]), filterBar]),
    el("div", { class: "table-wrap" }, [
      el("table", { class: "list" }, [
        el("thead", {}, [el("tr", {}, ["", "Film", "In categories", "Streaming", ""].map((h) => el("th", { scope: "col", text: h })))]),
        tbody,
      ]),
    ]),
    countLine,
    notes([
      "The list comes first, with search and filters. Today the page opens on an add-movie form and a quick-add-genre box, and the 134 films sit under them (24,673 px of page).",
      "No Delete button in the list. Deleting moves to the movie's own page, behind a confirmation. Today one click next to Edit deletes a film for good.",
      "Each row shows where the film is used (#1 in X, HM in Y) and whether it streams in France, so gaps are visible at a glance.",
      "Filters answer real questions: which films are in no category, which aren't streaming, which lack a TMDB ID.",
      "Adding a movie gets its own page (same layout as editing).",
    ])
  );
  render();
})();
