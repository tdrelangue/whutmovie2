(function () {
  const { A, el, mount, notes, thumb, confirmDialog, saveBar, picker, toast } = WM;
  const isNew = new URLSearchParams(location.search).has("new");
  mount("groups");
  const main = document.getElementById("main");

  const src = A.groups.slice().sort((a, b) => b.members.length - a.members.length)[0];
  const g = isNew ? { title: "", slug: "", description: "", members: [], usedIn: [] } : { ...src, members: src.members.map((m) => ({ ...m })) };
  const save = saveBar(isNew ? "Create group" : "Save changes");
  const dirty = () => save.dirty();
  const list = el("ol", { style: "list-style:none;margin:0;padding:0" });

  function move(i, d) {
    const j = i + d;
    if (j < 0 || j >= g.members.length) return;
    [g.members[i], g.members[j]] = [g.members[j], g.members[i]];
    dirty();
    render();
    list.querySelectorAll("li")[j].querySelector("button").focus();
  }

  function render() {
    list.replaceChildren(...g.members.map((m, i) => {
      const spoiler = el("input", { type: "checkbox", checked: m.spoiler, on: { change: (e) => { m.spoiler = e.target.checked; dirty(); } } });
      return el("li", { class: "slot", style: "grid-template-columns:36px 52px 1fr auto" }, [
        el("div", { class: "rank", text: String(i + 1), "aria-label": "Position " + (i + 1) }),
        thumb(m.poster),
        el("div", {}, [el("div", { class: "who-title", text: m.title + (m.year ? " (" + m.year + ")" : "") }), el("label", { class: "small muted", style: "display:flex;gap:6px;align-items:center;margin-top:4px" }, [spoiler, el("span", { text: "Hide my take until clicked (spoiler)" })])]),
        el("div", { class: "slot-actions" }, [
          el("button", { class: "btn btn-sm btn-ghost", type: "button", "aria-label": "Move " + m.title + " up", text: "↑", disabled: i === 0, on: { click: () => move(i, -1) } }),
          el("button", { class: "btn btn-sm btn-ghost", type: "button", "aria-label": "Move " + m.title + " down", text: "↓", disabled: i === g.members.length - 1, on: { click: () => move(i, 1) } }),
          el("button", { class: "btn btn-sm btn-ghost", type: "button", text: "Remove", on: { click: () => { g.members.splice(i, 1); dirty(); render(); toast("Removed from the group. Save to keep it."); } } }),
        ]),
      ]);
    }));
  }

  const title = el("input", { type: "text", id: "g-title", value: g.title, on: { input: dirty } });
  const desc = el("textarea", { id: "g-desc", rows: "4", on: { input: dirty } });
  desc.value = g.description || "";

  main.append(
    el("a", { class: "crumb", href: "groups.html", text: "← Groups" }),
    el("div", { class: "page-head" }, [el("div", {}, [el("h1", { text: isNew ? "New group" : g.title }), el("p", { class: "sub", text: isNew ? "Name it, then add the films in watching order." : "Used in: " + (g.usedIn.join(", ") || "no category yet") })])]),
    el("div", { class: "grid-2" }, [
      el("div", { class: "stack" }, [
        el("section", { class: "panel" }, [
          el("h2", { text: "The group" }),
          el("div", { class: "field" }, [el("label", { for: "g-title" }, [document.createTextNode("Title"), el("span", { class: "req", text: " *" })]), title]),
          el("div", { class: "field" }, [el("label", { for: "g-desc", text: "Description" }), desc]),
        ]),
        el("section", { class: "panel", "aria-labelledby": "gm-h" }, [
          el("div", { class: "panel-head" }, [el("div", {}, [el("h2", { id: "gm-h", text: "Films, in watching order" }), el("p", { text: "Move with the arrows; the order is the order on the site." })])]),
          list,
          el("div", { style: "margin-top:12px" }, [el("span", { class: "label", text: "Add a film" }), el("div", { style: "margin-top:6px" }, [picker({ items: A.movies.map((m) => ({ title: m.title, year: m.year, poster: m.poster })), onPick: (m) => { g.members.push({ ...m, spoiler: false }); dirty(); render(); } })])]),
        ]),
      ]),
      el("div", { class: "stack" }, [
        el("section", { class: "panel" }, [el("h2", { text: "Page address" }), isNew ? el("p", { class: "small muted", text: "Made from the title, then fixed." }) : el("div", { class: "locked" }, [el("span", { text: "🔒" }), el("code", { text: "/groups/" + g.slug })])]),
        isNew ? null : el("section", { class: "panel danger-zone" }, [
          el("h2", { text: "Delete this group" }),
          el("p", { class: "small muted", text: "The films stay in your library." }),
          el("button", { class: "btn btn-danger btn-sm", type: "button", text: "Delete group…", on: { click: () => confirmDialog({ title: "Delete “" + g.title + "”?", body: "There's no undo.", list: g.usedIn.length ? g.usedIn.map((c) => "It disappears from " + c) : ["No category uses it."], typeToConfirm: "DELETE", confirmLabel: "Delete for good", onConfirm: () => toast("(mock) deleted") }) } }),
        ]),
      ].filter(Boolean)),
    ]),
    save.bar,
    notes([
      "Films are reordered with up and down buttons (keyboard-friendly) instead of typing order numbers.",
      "The spoiler option is a labelled checkbox on each film, saying what it does.",
      "Adding a film uses the same search-with-posters picker as categories.",
      "One save for everything, and delete behind a confirmation that lists the categories it would empty.",
    ])
  );
  render();
})();
