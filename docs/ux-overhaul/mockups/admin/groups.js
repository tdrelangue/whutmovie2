(function () {
  const { A, el, mount, notes, thumb } = WM;
  mount("groups");
  const main = document.getElementById("main");

  const rows = A.groups.map((g) =>
    el("tr", {}, [
      el("td", {}, [el("div", { style: "display:flex;gap:3px" }, g.members.slice(0, 4).map((m) => thumb(m.poster)))]),
      el("td", {}, [el("a", { class: "title", href: "group-edit.html", text: g.title }), el("div", { class: "small muted", text: g.members.length + " films · " + g.members.map((m) => m.title).slice(0, 3).join(", ") + (g.members.length > 3 ? "…" : "") })]),
      el("td", { class: "small" }, g.usedIn.length ? g.usedIn.map((t) => el("span", { class: "tag", text: t })) : [el("span", { class: "pill warn", text: "Not used" })]),
      el("td", {}, [el("a", { class: "btn btn-sm", href: "group-edit.html", text: "Edit" })]),
    ])
  );

  main.append(
    el("div", { class: "page-head" }, [
      el("div", {}, [el("h1", { text: "Groups" }), el("p", { class: "sub", text: "Sagas and sets watched together, used as picks in group categories." })]),
      el("a", { class: "btn btn-primary", href: "group-edit.html?new", text: "+ New group" }),
    ]),
    el("div", { class: "table-wrap" }, [el("table", { class: "list" }, [el("thead", {}, [el("tr", {}, ["Films", "Group", "Used in", ""].map((h) => el("th", { scope: "col", text: h })))]), el("tbody", {}, rows)])]),
    notes([
      "Same list layout as movies and categories, with the films' posters and where each group is used.",
      "A group that no category uses is flagged, since it shows nowhere on the site.",
      "Delete moves into the group's page, behind a confirmation.",
    ])
  );
})();
