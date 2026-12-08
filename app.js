/* Beleef Admin Connectors tab prototype.
   Data: data/connectors.json (baked in, includes prefilled gifting details).
   Edits made in the browser are saved as overrides in localStorage and layered on top. */
(function () {
  "use strict";

  var STORE_KEY = "beleefConnectorsPrototype.v4";
  var GIFT_FIELDS = [
    ["contactPerson", "Addressed to / contact person"],
    ["email", "Email"],
    ["phone", "Phone"],
    ["postalAddress", "Postal address"],
    ["giftNotes", "Gift notes"],
    ["lastGiftDate", "Last gift sent (date)"],
    ["lastGiftWhat", "Last gift sent (what)"]
  ];

  var NAV = [
    { heading: "Overview", items: ["Dashboard", "Pilot", "Billing Report", "Financial Summary", "Reports", "Deposits", "Users Activity", "Page Visits", "AI Usage & Cost", "Pilot Conversations", "Pilot Knowledge", "Pilot Comms", "Owner Intelligence", "Registry Search Usage"] },
    { heading: "Users & Access", items: ["Users", "Beleef Mentors", "Add Admin", "Subscriptions", "Settings", "Change Password"] },
    { heading: "Organizations & Offices", items: ["Network", "Division", "Authority Grants", "Teams", "Template Library", "Company", "Organization", "Contractor Company", "Connectors", "Office", "Contractors", "Agency Party", "Suburb", "Property Sales", "Suburb Ownership"] },
    { heading: "Properties", items: ["Property", "Calendar", "Event Types", "Campaign Events"] },
    { heading: "Marketing & Campaigns", items: ["Buyer Campaign Management", "Social Post", "Campaign Faqs", "Campaign Flow", "Open Home Music"] },
    { heading: "Media & Edits", items: ["Edits", "Gemini Validation Logs", "Photo Edit Styles", "Upload Video", "Train Me Library"] },
    { heading: "Products & Orders", items: ["Products", "Packages", "Package Rules", "Services List", "Shop", "Prints", "Contractor Jobs", "Orders", "Company Orders"] },
    { heading: "Comms & Templates", items: ["SMS Templates", "Sms Logs", "Email Logs", "Vendor Comms Log", "Landlord Comms Log", "Landlord Templates", "CommsLog Vendor Templates", "CommsLog Buyer Templates", "CommsLog Vendor Tags"] },
    { heading: "Community & Alerts", items: ["Product announcements", "Community Trigger Options", "Community Triggers", "Contact Alerts", "Add Alert"] },
    { heading: "AI & Automation", items: ["AI Call", "Prompt", "Rental Prompts", "Logical Price"] },
    { heading: "Compliance & Legal", items: ["Legal Documents", "Jurisdiction Rules", "AML", "Waitlist"] },
    { heading: "Admin Overrides", items: ["Admin Overrides", "Change Address"] }
  ];

  var state = {
    base: [], categories: [],
    store: { overrides: {}, added: [] },
    view: "all",
    selected: {},
    filters: { q: "", category: "", status: "", gift: "" }
  };

  var $ = function (id) { return document.getElementById(id); };
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function emptyGift() {
    var g = {}; GIFT_FIELDS.forEach(function (f) { g[f[0]] = ""; }); return g;
  }

  /* ---------- storage ---------- */
  function loadStore() {
    try {
      var raw = localStorage.getItem(STORE_KEY);
      if (raw) {
        var s = JSON.parse(raw);
        state.store.overrides = s.overrides || {};
        state.store.added = s.added || [];
      }
    } catch (e) { /* ignore */ }
  }
  function saveStore() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(state.store)); } catch (e) { /* ignore */ }
  }

  function allConnectors() {
    var list = state.base.concat(state.store.added);
    return list.map(function (c) {
      var o = state.store.overrides[c.id] || {};
      var merged = Object.assign({}, c, o);
      merged.gift = Object.assign(emptyGift(), c.gift || {}, o.gift || {});
      return merged;
    });
  }
  function hasGift(c) {
    return GIFT_FIELDS.some(function (f) { return (c.gift[f[0]] || "").trim() !== ""; });
  }

  /* ---------- sidebar ---------- */
  function renderSidebar() {
    var q = $("sidebarSearch").value.trim().toLowerCase();
    var html = "";
    NAV.forEach(function (g) {
      var items = g.items.filter(function (n) { return !q || n.toLowerCase().indexOf(q) !== -1 || g.heading.toLowerCase().indexOf(q) !== -1; });
      if (!items.length) return;
      html += '<div class="nav-group"><div class="nav-heading">' + esc(g.heading) + "</div>";
      items.forEach(function (n) {
        var active = n === "Connectors";
        html += '<a href="#" class="nav-item' + (active ? " active" : "") + '" data-nav="' + esc(n) + '">' + esc(n) +
          (active ? '<span class="new-tag">New</span>' : "") + "</a>";
      });
      html += "</div>";
    });
    if (!html) html = '<p class="muted" style="padding:8px">No matches.</p>';
    $("sidebarNav").innerHTML = html;
  }
  function openSidebar(open) {
    $("sidebar").classList.toggle("open", open);
    $("sidebar").setAttribute("aria-hidden", open ? "false" : "true");
    $("menuBtn").setAttribute("aria-expanded", open ? "true" : "false");
    $("backdrop").hidden = !open;
  }

  /* ---------- filters ---------- */
  function filtered() {
    var f = state.filters;
    var q = f.q.trim().toLowerCase();
    return allConnectors().filter(function (c) {
      if (state.view === "gift" && !state.selected[c.id]) return false;
      if (f.category && c.category !== f.category) return false;
      if (f.status === "none" && c.status) return false;
      if (f.status && f.status !== "none" && c.status !== f.status) return false;
      if (f.gift === "has" && !hasGift(c)) return false;
      if (f.gift === "none" && hasGift(c)) return false;
      if (q) {
        var hay = [c.name, c.category, c.whatTheyDo, c.offices, c.usedIn, c.notes].concat(
          GIFT_FIELDS.map(function (x) { return c.gift[x[0]]; })).join(" ").toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });
  }

  function statusPill(s) {
    if (s === "Active") return '<span class="pill pill-active">Active</span>';
    if (s === "Inactive") return '<span class="pill pill-inactive">Inactive</span>';
    return '<span class="pill pill-none">Not stated</span>';
  }
  function catPill(c) { return '<span class="pill">' + esc(c) + "</span>"; }

  function giftSummary(c) {
    if (!hasGift(c)) return '<span class="muted">None yet</span>';
    var g = c.gift, out = [];
    if (g.contactPerson) out.push("<div><span class='gift-label'>To:</span> " + esc(g.contactPerson) + "</div>");
    if (g.postalAddress) out.push("<div>" + esc(g.postalAddress) + "</div>");
    if (g.email) out.push("<div>" + esc(g.email) + "</div>");
    if (g.phone) out.push("<div>" + esc(g.phone) + "</div>");
    if (g.lastGiftDate || g.lastGiftWhat) out.push("<div><span class='gift-label'>Last gift:</span> " + esc([g.lastGiftDate, g.lastGiftWhat].filter(Boolean).join(", ")) + "</div>");
    if (!out.length && g.giftNotes) out.push("<div>" + esc(g.giftNotes) + "</div>");
    return '<div class="gift-summary">' + out.join("") + "</div>";
  }

  /* ---------- render ---------- */
  function renderStats() {
    var all = allConnectors();
    var active = all.filter(function (c) { return c.status === "Active"; }).length;
    var inactive = all.filter(function (c) { return c.status === "Inactive"; }).length;
    var gifts = all.filter(hasGift).length;
    var s = [
      [all.length, "Connectors"],
      [active, "Active"],
      [inactive, "Inactive"],
      [gifts, "With gifting details"]
    ];
    $("stats").innerHTML = s.map(function (x) {
      return '<div class="stat"><div class="stat-num">' + x[0] + '</div><div class="stat-label">' + x[1] + "</div></div>";
    }).join("");
  }

  function render() {
    var rows = filtered();
    var giftView = state.view === "gift";
    $("tabAll").classList.toggle("active", !giftView);
    $("tabGift").classList.toggle("active", giftView);
    $("tabAll").setAttribute("aria-selected", giftView ? "false" : "true");
    $("tabGift").setAttribute("aria-selected", giftView ? "true" : "false");
    var selCount = Object.keys(state.selected).filter(function (k) { return state.selected[k]; }).length;
    $("giftCount").textContent = selCount;
    $("clearSelBtn").hidden = selCount === 0;
    $("resultCount").textContent = rows.length + (rows.length === 1 ? " connector" : " connectors") +
      (selCount ? ", " + selCount + " selected" : "");

    var head;
    if (!giftView) {
      head = ["", "Name", "Category", "What they do", "Offices or agencies", "Status", "Where used in Beleef", "Gifting", ""];
    } else {
      head = ["", "Name", "Addressed to / contact", "Postal address", "Email", "Phone", "Gift notes", "Last gift sent", ""];
    }
    $("table").classList.toggle("tbl-gift", giftView);
    var cls = giftView ? [] : ["col-name", "col-cat", "col-what", "col-offices", "col-status", "col-used", "col-gift", "col-edit"];
    $("thead").innerHTML = "<tr>" + head.map(function (h, i) {
      if (i === 0) return '<th class="col-check"><input type="checkbox" id="checkAll" aria-label="Select all shown"></th>';
      return '<th class="' + (cls[i - 1] || "") + '">' + esc(h) + "</th>";
    }).join("") + "</tr>";

    var tb = rows.map(function (c) {
      var checked = state.selected[c.id] ? " checked" : "";
      var chk = '<td class="col-check"><input type="checkbox" class="row-check" data-id="' + c.id + '"' + checked + ' aria-label="Select ' + esc(c.name) + '"></td>';
      var edit = '<td><div class="row-actions"><button class="btn btn-outline btn-sm edit-btn" data-id="' + c.id + '">Edit</button></div></td>';
      var name = '<td><button class="name-btn" data-id="' + c.id + '">' + esc(c.name) + "</button></td>";
      if (!giftView) {
        return "<tr>" + chk + name +
          "<td>" + catPill(c.category) + "</td>" +
          "<td>" + (c.whatTheyDo ? esc(c.whatTheyDo) : '<span class="muted">Not given</span>') + "</td>" +
          "<td>" + (c.offices ? esc(c.offices) : '<span class="muted">Not stated</span>') + "</td>" +
          "<td>" + statusPill(c.status) + "</td>" +
          "<td>" + esc(c.usedIn) + "</td>" +
          "<td>" + giftSummary(c) + "</td>" + edit + "</tr>";
      }
      var g = c.gift;
      var last = [g.lastGiftDate, g.lastGiftWhat].filter(Boolean).join(", ");
      var cell = function (v) { return "<td>" + (v ? esc(v) : '<span class="muted"></span>') + "</td>"; };
      return "<tr>" + chk + name + cell(g.contactPerson) + cell(g.postalAddress) + cell(g.email) + cell(g.phone) + cell(g.giftNotes) + cell(last) + edit + "</tr>";
    }).join("");
    $("tbody").innerHTML = tb;

    // mobile cards
    $("cards").innerHTML = rows.map(function (c) {
      var checked = state.selected[c.id] ? " checked" : "";
      var body;
      if (!giftView) {
        body =
          '<div class="card-row"><span class="k">What they do</span>' + (c.whatTheyDo ? esc(c.whatTheyDo) : '<span class="muted">Not given</span>') + "</div>" +
          '<div class="card-row"><span class="k">Offices or agencies</span>' + (c.offices ? esc(c.offices) : '<span class="muted">Not stated</span>') + "</div>" +
          '<div class="card-row"><span class="k">Where used in Beleef</span>' + esc(c.usedIn) + "</div>" +
          '<div class="card-row"><span class="k">Gifting</span>' + giftSummary(c) + "</div>";
      } else {
        var g = c.gift;
        var last = [g.lastGiftDate, g.lastGiftWhat].filter(Boolean).join(", ");
        body =
          '<div class="card-row"><span class="k">Addressed to / contact</span>' + esc(g.contactPerson) + "</div>" +
          '<div class="card-row"><span class="k">Postal address</span>' + esc(g.postalAddress) + "</div>" +
          (g.email ? '<div class="card-row"><span class="k">Email</span>' + esc(g.email) + "</div>" : "") +
          (g.phone ? '<div class="card-row"><span class="k">Phone</span>' + esc(g.phone) + "</div>" : "") +
          (g.giftNotes ? '<div class="card-row"><span class="k">Gift notes</span>' + esc(g.giftNotes) + "</div>" : "") +
          (last ? '<div class="card-row"><span class="k">Last gift sent</span>' + esc(last) + "</div>" : "");
      }
      return '<div class="card" data-id="' + c.id + '">' +
        '<div class="card-top"><input type="checkbox" class="row-check" data-id="' + c.id + '"' + checked + ' aria-label="Select ' + esc(c.name) + '">' +
        '<div class="card-title"><button class="name-btn" data-id="' + c.id + '">' + esc(c.name) + "</button>" +
        '<div class="card-pills">' + catPill(c.category) + statusPill(c.status) + "</div></div></div>" +
        body +
        '<div class="card-actions"><span></span><button class="btn btn-outline btn-sm edit-btn" data-id="' + c.id + '">Edit</button></div></div>';
    }).join("");

    var empty = $("empty");
    empty.hidden = rows.length !== 0;
    empty.textContent = giftView && selCount === 0
      ? "No connectors selected yet. Tick the ones you want to gift, then open the Gift list."
      : "No connectors match these filters.";

    var ca = $("checkAll");
    if (ca) {
      var shownSelected = rows.filter(function (c) { return state.selected[c.id]; }).length;
      ca.checked = rows.length > 0 && shownSelected === rows.length;
      ca.indeterminate = shownSelected > 0 && shownSelected < rows.length;
    }
  }

  /* ---------- modal ---------- */
  var editingId = null;
  function field(label, name, value, opts) {
    opts = opts || {};
    var full = opts.full ? " full" : "";
    var input;
    if (opts.type === "textarea") {
      input = '<textarea class="form-input" name="' + name + '" rows="2">' + esc(value) + "</textarea>";
    } else if (opts.type === "select") {
      input = '<select class="form-input" name="' + name + '">' + opts.options.map(function (o) {
        return '<option value="' + esc(o[0]) + '"' + (o[0] === value ? " selected" : "") + ">" + esc(o[1]) + "</option>";
      }).join("") + "</select>";
    } else {
      input = '<input class="form-input" type="' + (opts.type || "text") + '" name="' + name + '" value="' + esc(value) + '">';
    }
    return '<label class="field' + full + '"><span class="field-label">' + label + (opts.required ? ' <span class="required">*</span>' : "") + "</span>" + input + "</label>";
  }

  function openModal(id) {
    editingId = id || null;
    var c = id ? allConnectors().filter(function (x) { return x.id === id; })[0] : {
      name: "", category: "", whatTheyDo: "", offices: "", status: "", usedIn: "", notes: "", gift: emptyGift()
    };
    $("modalTitle").textContent = id ? "Edit connector" : "Add connector";
    var cats = state.categories.map(function (x) { return [x, x]; });
    if (c.category && state.categories.indexOf(c.category) === -1) cats.push([c.category, c.category]);
    var html =
      '<div class="form-section">Connector details</div>' +
      '<div class="form-grid">' +
      field("Name", "name", c.name, { required: true }) +
      field("Category", "category", c.category, { type: "select", options: [["", "Choose category"]].concat(cats) }) +
      field("What they do", "whatTheyDo", c.whatTheyDo, { full: true }) +
      field("Offices or agencies they work with", "offices", c.offices) +
      field("Status", "status", c.status, { type: "select", options: [["", "Not stated"], ["Active", "Active"], ["Inactive", "Inactive"]] }) +
      field("Where used in Beleef", "usedIn", c.usedIn) +
      field("Notes", "notes", c.notes) +
      "</div>" +
      '<div class="form-section gift">Gifting details</div>' +
      '<div class="gift-box"><div class="form-grid">' +
      field("Addressed to / contact person", "gift.contactPerson", c.gift.contactPerson) +
      field("Email", "gift.email", c.gift.email, { type: "email" }) +
      field("Phone", "gift.phone", c.gift.phone, { type: "tel" }) +
      field("Postal address", "gift.postalAddress", c.gift.postalAddress) +
      field("Gift notes", "gift.giftNotes", c.gift.giftNotes, { type: "textarea", full: true }) +
      field("Last gift sent (date)", "gift.lastGiftDate", c.gift.lastGiftDate, { type: "date" }) +
      field("Last gift sent (what)", "gift.lastGiftWhat", c.gift.lastGiftWhat) +
      "</div></div>" +
      '<p class="help">Prototype only. Saved in this browser.</p>';
    $("connectorForm").innerHTML = html;
    $("modalBackdrop").hidden = false;
    document.body.style.overflow = "hidden";
    setTimeout(function () { var n = $("connectorForm").querySelector('[name="name"]'); if (n) n.focus(); }, 30);
  }
  function closeModal() {
    $("modalBackdrop").hidden = true;
    document.body.style.overflow = "";
    editingId = null;
  }
  function saveModal(ev) {
    ev.preventDefault();
    var fd = new FormData($("connectorForm"));
    var data = { gift: {} };
    fd.forEach(function (v, k) {
      v = String(v).trim();
      if (k.indexOf("gift.") === 0) data.gift[k.slice(5)] = v; else data[k] = v;
    });
    if (!data.name) { toast("Please add a name"); return; }
    if (editingId) {
      var isAdded = state.store.added.some(function (a) { return a.id === editingId; });
      if (isAdded) {
        state.store.added = state.store.added.map(function (a) { return a.id === editingId ? Object.assign({}, a, data, { gift: Object.assign({}, a.gift, data.gift) }) : a; });
      } else {
        var prev = state.store.overrides[editingId] || {};
        state.store.overrides[editingId] = Object.assign({}, prev, data, { gift: Object.assign({}, prev.gift, data.gift) });
      }
      toast("Saved");
    } else {
      var id = "u" + Date.now();
      state.store.added.push(Object.assign({ id: id, source: { whereFound: "Added in prototype" } }, data));
      toast("Connector added");
    }
    saveStore();
    closeModal();
    renderStats();
    render();
  }

  /* ---------- export ---------- */
  function csvCell(v) {
    v = String(v == null ? "" : v);
    return /[",\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
  }
  function exportCsv() {
    var selIds = Object.keys(state.selected).filter(function (k) { return state.selected[k]; });
    var rows;
    if (selIds.length) rows = allConnectors().filter(function (c) { return state.selected[c.id]; });
    else rows = filtered();
    var headers = ["Name", "Category", "What they do", "Offices or agencies", "Status", "Where used in Beleef", "Notes",
      "Addressed to / contact person", "Email", "Phone", "Postal address", "Gift notes", "Last gift sent (date)", "Last gift sent (what)"];
    var lines = [headers.map(csvCell).join(",")];
    rows.forEach(function (c) {
      var g = c.gift;
      lines.push([c.name, c.category, c.whatTheyDo, c.offices, c.status || "Not stated", c.usedIn, c.notes,
        g.contactPerson, g.email, g.phone, g.postalAddress, g.giftNotes, g.lastGiftDate, g.lastGiftWhat].map(csvCell).join(","));
    });
    var blob = new Blob(["\ufeff" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    var d = new Date();
    var stamp = d.getFullYear() + ("0" + (d.getMonth() + 1)).slice(-2) + ("0" + d.getDate()).slice(-2);
    a.download = (selIds.length || state.view === "gift" ? "beleef-gift-list-" : "beleef-connectors-") + stamp + ".csv";
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
    toast("Exported " + rows.length + (rows.length === 1 ? " connector" : " connectors") + (selIds.length ? " (selected)" : ""));
  }

  var toastTimer;
  function toast(msg) {
    var t = $("toast"); t.textContent = msg; t.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { t.hidden = true; }, 2200);
  }

  /* ---------- events ---------- */
  function bind() {
    $("menuBtn").addEventListener("click", function () { openSidebar(!$("sidebar").classList.contains("open")); });
    $("sidebarClose").addEventListener("click", function () { openSidebar(false); });
    $("backdrop").addEventListener("click", function () { openSidebar(false); });
    $("sidebarSearch").addEventListener("input", renderSidebar);
    $("sidebarNav").addEventListener("click", function (e) {
      var a = e.target.closest("[data-nav]"); if (!a) return;
      e.preventDefault();
      if (a.getAttribute("data-nav") !== "Connectors") toast("Prototype only. Only the Connectors page is built.");
      openSidebar(false);
    });

    $("searchInput").addEventListener("input", function (e) { state.filters.q = e.target.value; render(); });
    $("categoryFilter").addEventListener("change", function (e) { state.filters.category = e.target.value; render(); });
    $("statusFilter").addEventListener("change", function (e) { state.filters.status = e.target.value; render(); });
    $("giftFilter").addEventListener("change", function (e) { state.filters.gift = e.target.value; render(); });

    $("tabAll").addEventListener("click", function () { state.view = "all"; render(); });
    $("tabGift").addEventListener("click", function () { state.view = "gift"; render(); });
    $("clearSelBtn").addEventListener("click", function () { state.selected = {}; render(); });

    $("addBtn").addEventListener("click", function () { openModal(null); });
    $("exportBtn").addEventListener("click", exportCsv);
    $("modalClose").addEventListener("click", closeModal);
    $("cancelBtn").addEventListener("click", closeModal);
    $("modalBackdrop").addEventListener("click", function (e) { if (e.target === $("modalBackdrop")) closeModal(); });
    $("connectorForm").addEventListener("submit", saveModal);
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") { if (!$("modalBackdrop").hidden) closeModal(); else openSidebar(false); }
    });

    function listClick(e) {
      var t = e.target;
      if (t.classList.contains("row-check")) {
        state.selected[t.getAttribute("data-id")] = t.checked;
        render();
        return;
      }
      if (t.id === "checkAll") {
        filtered().forEach(function (c) { state.selected[c.id] = t.checked; });
        render();
        return;
      }
      var b = t.closest(".edit-btn, .name-btn");
      if (b) openModal(b.getAttribute("data-id"));
    }
    $("tableWrap").addEventListener("click", listClick);
    $("cards").addEventListener("click", listClick);
    $("tableWrap").addEventListener("change", function () {});
  }

  /* ---------- init ---------- */
  function init() {
    renderSidebar();
    bind();
    loadStore();
    fetch("data/connectors.json", { cache: "no-cache" }).then(function (r) { return r.json(); }).then(function (d) {
      state.base = d.connectors || [];
      state.categories = d.categories || [];
      $("categoryFilter").innerHTML = '<option value="">All categories</option>' +
        state.categories.map(function (c) { return '<option value="' + esc(c) + '">' + esc(c) + "</option>"; }).join("");
      renderStats();
      render();
    }).catch(function () {
      $("empty").hidden = false;
      $("empty").textContent = "Could not load connector data.";
    });
  }
  document.addEventListener("DOMContentLoaded", init);
})();
