(function () {
  const { A, el, mount, notes, thumb } = WM;
  mount("categories");
  const main = document.getElementById("main");

  let query = "";
  let onlyIncomplete = false;
  const tbody = el("tbody");
  const countLine = el("p", { class: "count-line", "aria-live": "polite" });
  const search = el("input", { type: "search", placeholder: "Search categories…", "aria-label": "Search categories" });
  const incBtn = el("button", { class: "filter", type: "button", "aria-pressed": "false" });

  const picksOf = (c) => (c.type === "GROUPS" ? c.groupPicks : c.picks);
  const ranked = (c) => picksOf(c).filter((p) => !p.hm).sort((a, b) => a.rank - b.rank);

  function row(c) {
    const r = ranked(c);
    const hm = picksOf(c).filter((p) => p.hm).length;
    const status = r.length >= 3 ? el("span", { class: "pill ok", text: "3 picks" }) : el("span", { class: "pill bad", text: r.length + " of 3" });
    return el("tr", {}, [
      el("td", {}, [el("div", { style: "display:flex;gap:3px" }, [1, 2, 3].map((n) => { const p = r.find((x) => x.rank === n); return p && p.poster ? thumb(p.poster) : el("span", { class: "thumb", "aria-hidden": "true" }); }))]),
      el("td", {}, [el("a", { class: "title", href: "category-edit.html", text: c.title }), el("div", { class: "small muted", text: c.type === "GROUPS" ? "Picks are movie groups" : r.map((p) => p.title).join(" · ") })]),
      el("td", {}, [status]),
      el("td", { class: "small", text: hm ? hm + " mention" + (hm > 1 ? "s" : "") : "—" }),
      el("td", { class: "small muted nowrap", text: new Date(c.updatedAt).toLocaleDateString("en-GB") }),
      el("td", {}, [el("a", { class: "btn btn-sm", href: "category-edit.html", text: "Edit" })]),
    ]);
  }

  function render() {
    const q = query.toLowerCase();
    const rows = A.categories.filter((c) => (!onlyIncomplete || ranked(c).length < 3) && (!q || c.title.toLowerCase().includes(q)));
    tbody.replaceChildren(...rows.map(row));
    countLine.textContent = `${rows.length} of ${A.categories.length} categories`;
    const inc = A.categories.filter((c) => ranked(c).length < 3).length;
    incBtn.replaceChildren(document.createTextNode("Missing picks"), el("span", { class: "n", text: String(inc) }));
    incBtn.setAttribute("aria-pressed", String(onlyIncomplete));
  }
  search.addEventListener("input", () => { query = search.value.trim(); render(); });
  incBtn.addEventListener("click", () => { onlyIncomplete = !onlyIncomplete; render(); });

  main.append(
    el("div", { class: "page-head" }, [
      el("div", {}, [el("h1", { text: "Categories" }), el("p", { class: "sub", text: "Each mood and its three picks. Newest edits first." })]),
      el("a", { class: "btn btn-primary", href: "category-edit.html?new", text: "+ New category" }),
    ]),
    el("div", { class: "toolbar" }, [el("div", { class: "search" }, [search]), incBtn]),
    el("div", { class: "table-wrap" }, [el("table", { class: "list" }, [el("thead", {}, [el("tr", {}, ["Picks", "Category", "Status", "Honorable", "Edited", ""].map((h) => el("th", { scope: "col", text: h })))]), tbody])]),
    countLine,
    notes([
      "Each row shows the three posters and titles, so you can see a category's picks without opening it.",
      "Categories missing picks are flagged and can be filtered: those are the ones visitors would see half-empty.",
      "No Delete in the list. It moves into the category's page, behind a confirmation.",
    ])
  );
  render();
})();
