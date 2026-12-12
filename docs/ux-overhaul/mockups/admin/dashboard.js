(function () {
  const { A, el, mount, notes, incomplete } = WM;
  mount("dashboard");
  const main = document.getElementById("main");

  const orphans = A.movies.filter((m) => m.inCategories.length === 0);
  const noFrance = A.movies.filter((m) => !m.streaming.some((s) => s.region === "FR"));
  const recent = [...A.categories].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 5);

  function tile(k, v, d, href) {
    return el("a", { class: "tile", href }, [el("div", { class: "k", text: k }), el("div", { class: "v", text: String(v) }), el("div", { class: "d", text: d })]);
  }

  function todo(text, detail, href, action) {
    return el("li", {}, [
      el("div", {}, [el("div", { text }), detail ? el("div", { class: "small muted", text: detail }) : null]),
      el("a", { class: "btn btn-sm", href, text: action }),
    ]);
  }

  main.append(
    el("div", { class: "page-head" }, [
      el("div", {}, [el("h1", { text: "Dashboard" }), el("p", { class: "sub", text: "What needs you, then everything else." })]),
      el("div", {}, [el("a", { class: "btn", href: "category-edit.html?new", text: "+ New category" }), document.createTextNode(" "), el("a", { class: "btn btn-primary", href: "movie-edit.html?new", text: "+ Add a movie" })]),
    ]),
    el("div", { class: "tiles" }, [
      tile("Movies", A.movies.length, orphans.length + " not in any category yet", "movies.html?filter=orphans"),
      tile("Categories", A.categories.length, incomplete.length ? incomplete.length + " missing picks" : "All have 3 picks", "categories.html"),
      tile("Groups", A.groups.length, "Used by " + A.categories.filter((c) => c.type === "GROUPS").length + " category", "groups.html"),
      tile("Riddles", Object.values(A.riddleCounts).reduce((a, b) => a + b, 0), "🍺 " + (A.riddleCounts.beer || 0) + " · 🍿 " + (A.riddleCounts.popcorn || 0) + " · last door " + (A.riddleCounts.final || 0), "riddles.html"),
    ]),
    el("div", { class: "grid-2" }, [
      el("section", { class: "panel", "aria-labelledby": "todo-h" }, [
        el("div", { class: "panel-head" }, [el("div", {}, [el("h2", { id: "todo-h", text: "Needs attention" }), el("p", { text: "Things visitors would notice." })])]),
        el("ul", { class: "todo" }, [
          ...incomplete.map((c) => {
            const n = (c.type === "GROUPS" ? c.groupPicks : c.picks).filter((p) => !p.hm).length;
            return todo(c.title, `Only ${n} of 3 picks. The public page shows a gap.`, "category-edit.html", "Add picks");
          }),
          todo(`${orphans.length} films aren't in any category`, "They only appear in the Movies list.", "movies.html?filter=orphans", "Review"),
          todo(`${noFrance.length} films aren't streaming in France`, "Normal for older films; their pages point to JustWatch.", "movies.html?filter=nofr", "See them"),
        ]),
      ]),
      el("section", { class: "panel", "aria-labelledby": "recent-h" }, [
        el("div", { class: "panel-head" }, [el("h2", { id: "recent-h", text: "Recently edited" })]),
        el("ul", { class: "todo" }, recent.map((c) => el("li", {}, [el("a", { href: "category-edit.html", text: c.title }), el("span", { class: "small muted nowrap", text: new Date(c.updatedAt).toLocaleDateString("en-GB") })]))),
      ]),
    ]),
    notes([
      "One menu, on the left, with every admin page. Today the top bar and the dashboard cards each list different pages (Genres and Users are only on the cards).",
      "The dashboard shows what needs work (missing picks, films in no category) instead of three cards that repeat the menu.",
      "“Add a movie” and “New category” are one click from here.",
      "The Prisma Studio card is gone: it was a terminal command, not something the admin can do.",
    ])
  );
})();
