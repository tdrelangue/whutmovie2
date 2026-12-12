(function () {
  const { A, el, mount, notes, toast } = WM;
  const step = new URLSearchParams(location.search).get("step") || "start";
  const stepBtn = (id, label) => el("button", { type: "button", "aria-pressed": String(step === id), text: label, on: { click: () => (location.href = "data.html" + (id === "start" ? "" : "?step=" + id)) } });
  mount("data", { mockControls: [el("span", { text: "Import:" }), stepBtn("start", "Choose file"), stepBtn("preview", "Preview")] });
  const main = document.getElementById("main");

  const included = [
    ["Films", A.movies.length + " · title, year, runtime, your take, synopsis, TMDB ID, genres, posters"],
    ["Categories", A.categories.length + " · title, intro, type, picks, honorable mentions, angle labels"],
    ["Movie groups", A.groups.length + " · films in order, spoiler settings"],
    ["Genres", String(A.genres.length)],
    ["Streaming links you added by hand", "TMDB links come back with the next sync"],
    ["Easter-egg riddles", Object.values(A.riddleCounts).reduce((a, b) => a + b, 0) + " · text and answers"],
  ];

  const exportPanel = el("section", { class: "panel", "aria-labelledby": "ex-h" }, [
    el("div", { class: "panel-head" }, [el("div", {}, [el("h2", { id: "ex-h", text: "Backup" }), el("p", { text: "One file with everything needed to rebuild the site's content." })]), el("button", { class: "btn btn-primary", type: "button", text: "Download backup", on: { click: () => toast("(mock) whutmovie-backup-2026-12-12.json") } })]),
    el("table", { class: "list" }, [el("tbody", {}, included.map(([k, v]) => el("tr", {}, [el("td", {}, [el("span", { class: "pill ok", text: k })]), el("td", { class: "small muted", text: v })])))]),
    el("p", { class: "small muted", style: "margin:10px 0 0", text: "Not included: admin accounts and game saves (they belong to people, not content)." }),
  ]);

  let importBody;
  if (step === "preview") {
    importBody = el("div", {}, [
      el("div", { class: "banner warn", role: "status" }, [el("span", { text: "ℹ" }), el("div", {}, [el("strong", { text: "Nothing has changed yet. This is what the file would do." }), el("span", { text: "whutmovie-backup-2026-11-30.json · made 12 days ago" })])]),
      el("table", { class: "list" }, [el("tbody", {}, [
        ["New films", "3", "Paddington 2, Tampopo, Chef", "ok"],
        ["Films updated", "12", "Text changes only", "ok"],
        ["Categories whose picks change", "2", "Spy movies: #2 becomes Kingsman (now Mr. & Mrs. Smith) · Deliciously good: 1 mention removed", "warn"],
        ["Films in the site but not in the file", "4", "Kept (an import never deletes)", "plain"],
      ].map(([k, n, d, s]) => el("tr", {}, [el("td", {}, [el("span", { class: "pill " + s, text: k })]), el("td", { style: "font-weight:700", text: n }), el("td", { class: "small muted", text: d })])))]),
      el("div", { style: "display:flex;gap:8px;justify-content:flex-end;margin-top:14px" }, [el("a", { class: "btn", href: "data.html", text: "Cancel" }), el("button", { class: "btn btn-primary", type: "button", text: "Apply these changes", on: { click: () => toast("(mock) imported · a backup of the current state was saved first") } })]),
    ]);
  } else {
    importBody = el("label", { style: "display:grid;place-items:center;gap:6px;padding:28px;border:2px dashed var(--input);border-radius:10px;cursor:pointer;text-align:center" }, [
      el("span", { style: "font-size:26px", text: "📂" }),
      el("span", { text: "Drop a backup or batch file here, or click to choose" }),
      el("span", { class: "small muted", text: "You'll see what it changes before anything is saved." }),
      el("input", { type: "file", accept: ".json", class: "sr-only", on: { change: () => (location.href = "data.html?step=preview") } }),
    ]);
  }

  main.append(
    el("div", { class: "page-head" }, [el("div", {}, [el("h1", { text: "Backup & import" }), el("p", { class: "sub", text: "Keep a copy of your content, or add many films at once." })])]),
    exportPanel,
    el("section", { class: "panel", "aria-labelledby": "im-h" }, [el("div", { class: "panel-head" }, [el("div", {}, [el("h2", { id: "im-h", text: "Import" }), el("p", { text: "Same format as the backup. Adds and updates; never deletes." })])]), importBody]),
    notes([
      "The backup really is complete. Today's export leaves out movie groups, which categories use groups, riddles, posters and runtimes, so it can't rebuild the site.",
      "The page says exactly what's in the file, and what isn't (accounts and game saves).",
      "Import shows a preview of what will change before saving: new films, updated films, and especially categories whose picks would change. Today an old file silently replaces the picks.",
      "Importing saves a backup of the current state first, so a bad file can be undone.",
      "Example numbers in the preview are illustrative.",
    ])
  );
})();
