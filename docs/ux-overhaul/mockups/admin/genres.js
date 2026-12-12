(function () {
  const { A, el, mount, notes, confirmDialog, toast } = WM;
  mount("genres");
  const main = document.getElementById("main");
  const genres = A.genres.map((g) => ({ ...g }));
  const tbody = el("tbody");

  function mergeDialog(g) {
    const select = el("select", { "aria-label": "Merge into" }, genres.filter((x) => x !== g).map((x) => el("option", { text: x.name })));
    const dlg = el("dialog", { "aria-labelledby": "mg-h" }, [
      el("h2", { id: "mg-h", text: "Merge “" + g.name + "” into…" }),
      el("p", { text: `Its ${g.count} films get the other genre instead, then “${g.name}” is removed. Nothing is lost.` }),
      select,
      el("div", { class: "actions" }, [
        el("button", { class: "btn", type: "button", text: "Cancel", on: { click: () => dlg.close() } }),
        el("button", { class: "btn btn-primary", type: "button", text: "Merge", on: { click: () => { dlg.close(); toast(`(mock) ${g.name} merged into ${select.value}`); } } }),
      ]),
    ]);
    dlg.addEventListener("close", () => dlg.remove());
    document.body.append(dlg);
    dlg.showModal();
  }

  function row(g) {
    const name = el("input", { type: "text", value: g.name, "aria-label": "Rename " + g.name, style: "max-width:240px" });
    const saveBtn = el("button", { class: "btn btn-sm", type: "button", text: "Rename", disabled: true, on: { click: () => { g.name = name.value; saveBtn.disabled = true; toast("Renamed"); } } });
    name.addEventListener("input", () => (saveBtn.disabled = name.value.trim() === g.name || !name.value.trim()));
    return el("tr", {}, [
      el("td", {}, [el("div", { style: "display:flex;gap:6px;align-items:center" }, [name, saveBtn])]),
      el("td", { class: "small" }, [el("a", { href: "movies.html", text: g.count + " film" + (g.count === 1 ? "" : "s") })]),
      el("td", { class: "nowrap" }, [
        el("button", { class: "btn btn-sm btn-ghost", type: "button", text: "Merge…", on: { click: () => mergeDialog(g) } }),
        el("button", { class: "btn btn-sm btn-ghost", type: "button", text: "Delete…", on: { click: () => confirmDialog({ title: "Delete “" + g.name + "”?", body: g.count ? `${g.count} films lose this genre. Merging keeps them tagged instead.` : "No film uses it.", typeToConfirm: g.count > 10 ? "DELETE" : null, confirmLabel: "Delete genre", onConfirm: () => toast("(mock) deleted") }) } }),
      ]),
    ]);
  }

  const newName = el("input", { type: "text", placeholder: "New genre name", "aria-label": "New genre name", style: "max-width:260px" });
  main.append(
    el("div", { class: "page-head" }, [el("div", {}, [el("h1", { text: "Genres" }), el("p", { class: "sub", text: "Tags on films. Sorted by how many films use them." })])]),
    el("div", { class: "toolbar" }, [newName, el("button", { class: "btn btn-primary btn-sm", type: "button", text: "Add genre", on: { click: () => { if (newName.value.trim()) { toast("Added “" + newName.value.trim() + "”"); newName.value = ""; } } } })]),
    el("div", { class: "table-wrap" }, [el("table", { class: "list" }, [el("thead", {}, [el("tr", {}, ["Name", "Used by", ""].map((h) => el("th", { scope: "col", text: h })))]), tbody])]),
    notes([
      "Genres is in the menu (today it's only reachable from a dashboard card or the quick-add box on Movies).",
      "Rename in place; the Rename button only lights up when the name changed.",
      "“Merge into…” is the safe way to clean up duplicates: films keep a genre. Today the only option is Delete, which unlinks up to 65 films in one click.",
      "Delete asks first, and for big genres asks you to type DELETE.",
    ])
  );
  tbody.replaceChildren(...genres.sort((a, b) => b.count - a.count).map(row));
})();
