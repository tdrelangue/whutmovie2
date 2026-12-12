(function () {
  const { A, el, mount, notes, confirmDialog, toast } = WM;
  mount("riddles");
  const main = document.getElementById("main");

  const DOORS = [
    { id: "beer", label: "🍺 Beer door", hint: "Opened from the 🍺 on the homepage." },
    { id: "popcorn", label: "🍿 Popcorn door", hint: "Opened from the 🍿 on the homepage." },
    { id: "final", label: "Last door", hint: "Reached only from the logo under the contact form, once both are solved." },
  ];
  let door = "beer";
  const tabs = el("div", { class: "tabs", role: "tablist", "aria-label": "Doors" });
  const panel = el("div", { role: "tabpanel" });

  function riddleCard(n) {
    const text = el("textarea", { rows: "3", "aria-label": "Riddle " + n + " text" });
    text.value = "(Riddle " + n + " text. Real riddles are left out of the mock-up so the answers don't end up in the repo.)";
    const answers = el("input", { type: "text", value: "answer one, another accepted spelling", "aria-label": "Riddle " + n + " accepted answers" });
    const saveBtn = el("button", { class: "btn btn-sm", type: "button", text: "Save", disabled: true, on: { click: () => { saveBtn.disabled = true; toast("Riddle saved"); } } });
    [text, answers].forEach((i) => i.addEventListener("input", () => (saveBtn.disabled = false)));
    return el("div", { class: "panel" }, [
      el("div", { class: "panel-head" }, [el("h3", { text: "Riddle " + n }), el("div", {}, [saveBtn, document.createTextNode(" "), el("button", { class: "btn btn-sm btn-ghost", type: "button", text: "Delete…", on: { click: () => confirmDialog({ title: "Delete riddle " + n + "?", body: "Players can no longer get it. There's no undo.", confirmLabel: "Delete riddle", onConfirm: () => toast("(mock) deleted") }) } })])]),
      text,
      el("div", { class: "field", style: "margin:10px 0 0" }, [el("label", { class: "label", text: "Accepted answers" }), answers, el("div", { class: "hint", text: "Separate with commas. Capitals and accents are ignored." })]),
    ]);
  }

  function render() {
    tabs.replaceChildren(...DOORS.map((d) => el("button", { role: "tab", type: "button", "aria-selected": String(d.id === door), on: { click: () => { door = d.id; render(); } } }, [document.createTextNode(d.label + " "), el("span", { class: "muted", text: "(" + (A.riddleCounts[d.id] || 0) + ")" })])));
    const d = DOORS.find((x) => x.id === door);
    const n = A.riddleCounts[door] || 0;
    panel.replaceChildren(
      el("p", { class: "small muted", style: "margin:0 0 12px", text: d.hint + " A player gets one of these " + n + " at random." }),
      el("div", { class: "stack" }, Array.from({ length: n }, (_, i) => riddleCard(i + 1))),
      el("button", { class: "btn btn-primary", type: "button", style: "margin-top:14px", text: "+ Add a riddle to this door", on: { click: () => toast("(mock) new empty riddle") } })
    );
  }

  main.append(
    el("div", { class: "page-head" }, [el("div", {}, [el("h1", { text: "Riddles" }), el("p", { class: "sub", text: "The easter egg. No hints, ever." })])]),
    tabs,
    panel,
    notes([
      "One tab per door with its count, instead of one long page of 15 riddles. Each tab says how players reach that door.",
      "Save lights up only for the riddle you changed; delete asks first.",
      "Riddle text and answers are placeholders here on purpose: the mock-up files may be committed, and the real answers must stay secret.",
    ])
  );
  render();
})();
