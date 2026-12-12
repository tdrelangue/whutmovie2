(function () {
  const { A, el, mount, notes, toast, confirmDialog } = WM;
  mount("users");
  const main = document.getElementById("main");
  const u = A.users[0];

  const cur = el("input", { type: "password", id: "p-cur", autocomplete: "current-password" });
  const next = el("input", { type: "password", id: "p-new", autocomplete: "new-password", minlength: "12" });
  const again = el("input", { type: "password", id: "p-again", autocomplete: "new-password" });
  const msg = el("p", { class: "small", "aria-live": "polite", style: "margin:0" });
  function check() {
    if (next.value && next.value.length < 12) msg.textContent = "At least 12 characters.";
    else if (again.value && again.value !== next.value) msg.textContent = "The two new passwords don't match.";
    else msg.textContent = "";
  }
  [next, again].forEach((i) => i.addEventListener("input", check));

  const field = (id, label, input, hint) => el("div", { class: "field" }, [el("label", { for: id, text: label }), input, hint ? el("div", { class: "hint", text: hint }) : null]);

  main.append(
    el("div", { class: "page-head" }, [el("div", {}, [el("h1", { text: "Account" }), el("p", { class: "sub", text: "Signed in as @" + u.username + " · admin since " + new Date(u.createdAt).toLocaleDateString("en-GB") })])]),
    el("div", { class: "grid-2" }, [
      el("section", { class: "panel", "aria-labelledby": "pw-h" }, [
        el("h2", { id: "pw-h", text: "Change password" }),
        field("p-cur", "Current password", cur),
        field("p-new", "New password", next, "At least 12 characters."),
        field("p-again", "New password again", again),
        msg,
        el("button", { class: "btn btn-primary", type: "button", style: "margin-top:10px", text: "Change password", on: { click: () => { check(); if (!msg.textContent && next.value) toast("(mock) password changed · other devices signed out"); } } }),
      ]),
      el("div", { class: "stack" }, [
        el("section", { class: "panel" }, [
          el("h2", { text: "Where you're signed in" }),
          el("p", { class: "small muted", text: "This browser, and any other device you signed in on." }),
          el("button", { class: "btn btn-sm", type: "button", text: "Sign out everywhere else", on: { click: () => confirmDialog({ title: "Sign out other devices?", body: "You stay signed in here.", confirmLabel: "Sign them out", onConfirm: () => toast("(mock) done") }) } }),
        ]),
        el("section", { class: "panel" }, [
          el("h2", { text: "Other admins" }),
          el("p", { class: "small muted", text: "You're the only admin. Add someone only if they should be able to change the whole site." }),
          el("button", { class: "btn btn-sm", type: "button", text: "+ Invite an admin", on: { click: () => toast("(mock) username + temporary password form") } }),
        ]),
      ]),
    ]),
    notes([
      "“Account” is in the menu (today Users is only on a dashboard card).",
      "Changing your password asks for the current one, and the fields are real password fields.",
      "The Password Hash Generator is gone: it showed passwords on screen in a plain text box, and only served to paste hashes into the database by hand.",
      "The Prisma Studio box is gone (a terminal command, not an admin action).",
      "“Sign out everywhere else” for when a device is lost.",
    ])
  );
})();
