// Shared shell for the admin mock-ups: sidebar, mock-up bar, notes, dialogs, toasts, movie picker.
(function () {
  const A = window.ADMIN;

  function el(tag, attrs, children) {
    const node = document.createElement(tag);
    Object.entries(attrs || {}).forEach(([k, v]) => {
      if (v === undefined || v === null || v === false) return;
      if (k === "text") node.textContent = v;
      else if (k === "on") Object.entries(v).forEach(([ev, fn]) => node.addEventListener(ev, fn));
      else node.setAttribute(k, v === true ? "" : v);
    });
    (children || []).forEach((c) => c !== null && c !== undefined && c !== false && node.append(c));
    return node;
  }

  function poster(url, size) {
    return url ? url.replace("/w500/", "/" + (size || "w92") + "/") : "";
  }

  function thumb(url, cls) {
    return el("img", { class: cls || "thumb", src: poster(url, "w92"), alt: "", loading: "lazy", width: "34", height: "51" });
  }

  function runtimeText(min) {
    if (!min) return "";
    if (min < 60) return min + " min";
    const r = min % 60;
    return Math.floor(min / 60) + "h" + (r ? " " + String(r).padStart(2, "0") : "");
  }

  const incomplete = A.categories.filter((c) => (c.type === "GROUPS" ? c.groupPicks : c.picks).filter((p) => !p.hm).length < 3);
  const riddleTotal = Object.values(A.riddleCounts).reduce((a, b) => a + b, 0);

  const NAV = [
    { group: "Content" },
    { id: "dashboard", label: "Dashboard", href: "dashboard.html" },
    { id: "movies", label: "Movies", href: "movies.html", count: A.movies.length },
    { id: "categories", label: "Categories", href: "categories.html", count: A.categories.length },
    { id: "groups", label: "Groups", href: "groups.html", count: A.groups.length },
    { id: "genres", label: "Genres", href: "genres.html", count: A.genres.length },
    { group: "Easter egg" },
    { id: "riddles", label: "Riddles", href: "riddles.html", count: riddleTotal },
    { group: "Settings" },
    { id: "data", label: "Backup & import", href: "data.html" },
    { id: "users", label: "Account", href: "users.html" },
  ];

  function sidebar(current) {
    const side = el("nav", { class: "side", id: "side", "aria-label": "Admin" }, [
      el("a", { class: "brand", href: "dashboard.html" }, [document.createTextNode("Whut"), el("span", { text: "Movie" }), el("small", { text: "Admin" })]),
    ]);
    NAV.forEach((item) => {
      if (item.group) return side.append(el("div", { class: "group-label", text: item.group }));
      side.append(
        el("a", { class: "nav", href: item.href, "aria-current": item.id === current ? "page" : null }, [
          el("span", { text: item.label }),
          item.count !== undefined ? el("span", { class: "count", text: String(item.count) }) : null,
        ])
      );
    });
    side.append(el("div", { class: "spacer" }));
    side.append(el("a", { class: "nav", href: "../category-v2.html" }, [el("span", { text: "↗ View the public site" })]));
    side.append(el("div", { class: "who" }, [el("span", { text: "@" + A.users[0].username }), el("a", { href: "login.html", text: "Sign out" })]));
    return side;
  }

  function topbar() {
    const btn = el("button", { class: "btn btn-sm", type: "button", "aria-controls": "side", "aria-expanded": "false", text: "Menu" });
    btn.addEventListener("click", () => {
      const side = document.getElementById("side");
      const open = side.classList.toggle("open");
      btn.setAttribute("aria-expanded", String(open));
    });
    return el("div", { class: "topbar" }, [el("a", { class: "brand", href: "dashboard.html" }, [document.createTextNode("Whut"), el("span", { text: "Movie" }), document.createTextNode(" admin")]), btn]);
  }

  function mockbar(extra) {
    const notesBtn = el("button", { type: "button", "aria-pressed": "true", text: "Notes" });
    notesBtn.addEventListener("click", () => {
      const hidden = document.body.classList.toggle("hide-notes");
      notesBtn.setAttribute("aria-pressed", String(!hidden));
    });
    return el("div", { class: "mockbar", role: "region", "aria-label": "Mock-up controls" }, [
      el("strong", { text: "Admin mock-up · real data" }),
      el("a", { href: "index.html", text: "All admin screens" }),
      notesBtn,
      ...(extra || []),
    ]);
  }

  /** Mount the shell around <main id="main">. */
  function mount(current, opts) {
    const main = document.getElementById("main");
    const shell = el("div", { class: "shell" }, [sidebar(current)]);
    main.parentNode.insertBefore(shell, main);
    shell.append(main);
    document.body.prepend(topbar());
    document.body.prepend(mockbar(opts && opts.mockControls));
    document.body.append(el("div", { class: "toast", id: "toast", role: "status", "aria-live": "polite" }));
  }

  function notes(items) {
    return el("aside", { class: "notes", "aria-label": "Mock-up notes" }, [el("h2", { text: "What changed (mock-up notes)" }), el("ol", {}, items.map((t) => el("li", { text: t })))]);
  }

  let toastTimer;
  function toast(msg) {
    const t = document.getElementById("toast");
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove("show"), 2600);
  }

  /**
   * Confirmation dialog. Destructive confirms can require typing a word.
   * opts: { title, body, list, confirmLabel, typeToConfirm, onConfirm }
   */
  function confirmDialog(opts) {
    const input = opts.typeToConfirm ? el("input", { type: "text", "aria-label": "Type " + opts.typeToConfirm + " to confirm", autocomplete: "off" }) : null;
    const ok = el("button", { class: "btn btn-danger-solid", type: "button", text: opts.confirmLabel || "Delete", disabled: !!input });
    const cancel = el("button", { class: "btn", type: "button", text: "Cancel", autofocus: true });
    const dlg = el("dialog", { "aria-labelledby": "dlg-title" }, [
      el("h2", { id: "dlg-title", text: opts.title }),
      opts.body ? el("p", { text: opts.body }) : null,
      opts.list && opts.list.length ? el("ul", {}, opts.list.map((t) => el("li", { text: t }))) : null,
      input ? el("label", { class: "label", text: "Type " + opts.typeToConfirm + " to confirm" }) : null,
      input,
      el("div", { class: "actions" }, [cancel, ok]),
    ]);
    if (input) input.addEventListener("input", () => (ok.disabled = input.value.trim() !== opts.typeToConfirm));
    cancel.addEventListener("click", () => dlg.close());
    ok.addEventListener("click", () => {
      dlg.close();
      if (opts.onConfirm) opts.onConfirm();
    });
    dlg.addEventListener("close", () => dlg.remove());
    document.body.append(dlg);
    dlg.showModal();
    cancel.focus();
  }

  /**
   * Search-as-you-type movie picker (combobox). Replaces the 128-item dropdown.
   * opts: { items: [{ title, year, poster, note }], placeholder, onPick(item) }
   */
  function picker(opts) {
    const id = "pk" + Math.random().toString(36).slice(2, 7);
    const input = el("input", { type: "search", role: "combobox", "aria-expanded": "false", "aria-controls": id, "aria-autocomplete": "list", placeholder: opts.placeholder || "Search a film…", autocomplete: "off" });
    const list = el("div", { class: "picker-list", id, role: "listbox" });
    const wrap = el("div", { class: "picker" }, [input, list]);
    let active = 0;
    let shown = [];

    function render() {
      const q = input.value.trim().toLowerCase();
      shown = opts.items.filter((m) => !q || m.title.toLowerCase().includes(q)).slice(0, 30);
      list.replaceChildren(
        ...(shown.length
          ? shown.map((m, i) =>
              el("div", { class: "picker-option", role: "option", "aria-selected": String(i === active), on: { mousedown: (e) => { e.preventDefault(); choose(m); } } }, [
                thumb(m.poster),
                el("div", {}, [el("span", { text: m.title }), el("small", { text: [m.year, m.note].filter(Boolean).join(" · ") })]),
              ])
            )
          : [el("div", { class: "picker-empty", text: "No film matches. Add it from Movies first." })])
      );
    }
    function open() { wrap.classList.add("open"); input.setAttribute("aria-expanded", "true"); render(); }
    function close() { wrap.classList.remove("open"); input.setAttribute("aria-expanded", "false"); }
    function choose(m) { close(); input.value = ""; opts.onPick(m); }

    input.addEventListener("focus", open);
    input.addEventListener("input", () => { active = 0; open(); });
    input.addEventListener("blur", () => setTimeout(close, 120));
    input.addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown") { active = Math.min(active + 1, shown.length - 1); render(); e.preventDefault(); }
      if (e.key === "ArrowUp") { active = Math.max(active - 1, 0); render(); e.preventDefault(); }
      if (e.key === "Enter" && shown[active]) { choose(shown[active]); e.preventDefault(); }
      if (e.key === "Escape") close();
    });
    return wrap;
  }

  /** Track unsaved changes and show them in a save bar. */
  function saveBar(label, onSave) {
    const state = el("span", { class: "state", text: "All changes saved" });
    const save = el("button", { class: "btn btn-primary", type: "button", text: label || "Save changes", disabled: true });
    const discard = el("button", { class: "btn btn-ghost", type: "button", text: "Discard", disabled: true });
    const bar = el("div", { class: "savebar" }, [state, el("div", {}, [discard, document.createTextNode(" "), save])]);
    function dirty() { state.textContent = "Unsaved changes"; state.classList.add("dirty"); save.disabled = false; discard.disabled = false; }
    function clean(msg) { state.textContent = msg || "All changes saved"; state.classList.remove("dirty"); save.disabled = true; discard.disabled = true; }
    save.addEventListener("click", () => { if (onSave && onSave() === false) return; clean("Saved just now"); toast("Saved"); });
    discard.addEventListener("click", () => location.reload());
    return { bar, dirty, clean };
  }

  window.WM = { A, el, poster, thumb, runtimeText, mount, notes, toast, confirmDialog, picker, saveBar, incomplete };
})();
