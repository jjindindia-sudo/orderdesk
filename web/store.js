/* OrderDesk storage + sign-in on Supabase.
   Gives app.js the same small API the original page used:
   db.collection(name).onSnapshot(cb) / .orderBy().limit().onSnapshot(cb)
   db.collection(name).doc(id).set(body) / .delete()
   db.doc('config/settings').set(body) / .onSnapshot(cb)
   Every record keeps its full JSON in a `data` column so the order shape is unchanged. */
(() => {
  "use strict";
  const cfg = window.ORDERDESK_CONFIG || {};
  const sb = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
  });

  const TABLE = { orders: "od_orders", clients: "od_clients", activity: "od_activity" };

  function toRow(coll, id, body) {
    const now = new Date().toISOString();
    if (coll === "orders") return { id, so_no: body.no, client_id: body.clientId || null, party: body.party || null, order_date: body.date || null, cancelled: !!body.cancelled, data: body, updated_at: now };
    if (coll === "clients") return { id, name: body.name, data: body, updated_at: now };
    if (coll === "activity") return { id, at: body.at || now, data: body };
    throw new Error("Unknown collection " + coll);
  }

  function wrapErr(error) {
    const e = new Error(error && error.message || "Request failed");
    // Row Level Security refusal: treat as view-only, like the original page did.
    e.code = error && (error.code === "42501" || /row-level security/i.test(error.message || "")) ? "invalid_argument" : (error && error.code) || "unknown";
    return e;
  }

  const snap = rows => ({ docs: rows.map(r => ({ id: r.id, data: () => r.data || {} })) });

  /* one realtime channel; each table refetches when anything in it changes */
  const watchers = new Map();     // table -> Set of refetch fns
  let channel = null;
  function watch(table, fn) {
    if (!watchers.has(table)) watchers.set(table, new Set());
    watchers.get(table).add(fn);
  }
  function startRealtime() {
    if (channel) return;
    channel = sb.channel("orderdesk");
    for (const table of ["od_orders", "od_clients", "od_activity", "od_settings"]) {
      channel.on("postgres_changes", { event: "*", schema: "public", table }, () => kick(table));
    }
    channel.subscribe();
  }
  const timers = {};
  function kick(table) {
    clearTimeout(timers[table]);
    timers[table] = setTimeout(() => (watchers.get(table) || []).forEach(fn => fn()), 150);
  }

  function collection(coll) {
    const table = TABLE[coll];
    let order = null, lim = null;
    const api = {
      orderBy(field, dir) { order = { field, asc: dir !== "desc" }; return api; },
      limit(n) { lim = n; return api; },
      onSnapshot(cb, onErr) {
        const fetchAll = async () => {
          let q = sb.from(table).select("id,data");
          if (order) q = q.order(order.field, { ascending: order.asc });
          q = lim ? q.limit(lim) : q.limit(10000);
          const { data, error } = await q;
          if (error) { onErr && onErr(wrapErr(error)); return; }
          cb(snap(data || []));
        };
        watch(table, fetchAll); fetchAll(); startRealtime();
      },
      doc(id) {
        return {
          async set(body) {
            const { error } = await sb.from(table).upsert(toRow(coll, id, body));
            if (error) throw wrapErr(error);
            kick(table);
          },
          async delete() {
            const { error } = await sb.from(table).delete().eq("id", id);
            if (error) throw wrapErr(error);
            kick(table);
          }
        };
      }
    };
    return api;
  }

  function doc(path) {
    if (path !== "config/settings") throw new Error("Unknown doc " + path);
    return {
      async set(body) {
        const { error } = await sb.from("od_settings").upsert({ id: "settings", data: body, updated_at: new Date().toISOString() });
        if (error) throw wrapErr(error);
        kick("od_settings");
      },
      onSnapshot(cb, onErr) {
        const f = async () => {
          const { data, error } = await sb.from("od_settings").select("data").eq("id", "settings").maybeSingle();
          if (error) { onErr && onErr(wrapErr(error)); return; }
          cb({ exists: !!data, data: () => (data && data.data) || {} });
        };
        watch("od_settings", f); f(); startRealtime();
      }
    };
  }

  const downloads = {
    async save({ filename, data }) {
      const url = URL.createObjectURL(new Blob([data], { type: "text/csv;charset=utf-8" }));
      const a = document.createElement("a"); a.href = url; a.download = filename;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
    }
  };

  /* ---------- sign-in screen ---------- */
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const $ = id => document.getElementById(id);
  function showAuth(html) { $("appShell").hidden = true; $("auth").hidden = false; $("authBody").innerHTML = html; }

  function signInView(msg, isErr) {
    showAuth(`<form id="fSignIn" novalidate>
      <h1 style="font-size:1.3rem">Sign in</h1>
      <div class="field"><label for="siEmail">Work email</label><input class="input" id="siEmail" type="email" autocomplete="username" required></div>
      <div class="field"><label for="siPass">Password</label><input class="input" id="siPass" type="password" autocomplete="current-password" required></div>
      <div class="${isErr ? "err" : "ok"}" id="siMsg" role="alert">${esc(msg || "")}</div>
      <button class="btn primary" type="submit" id="siBtn">Sign in</button>
      <button class="linkbtn" type="button" id="siForgot">Forgot password?</button>
      <button class="linkbtn" type="button" id="siNew">First time here? Create your login</button>
    </form>`);
    setTimeout(() => $("siEmail") && $("siEmail").focus(), 30);
  }
  function signUpView(msg, isErr) {
    showAuth(`<form id="fSignUp" novalidate>
      <h1 style="font-size:1.3rem">Create your login</h1>
      <p class="muted" style="margin:0">Use your work email. Only emails on the OrderDesk staff list can see orders.</p>
      <div class="field"><label for="suEmail">Work email</label><input class="input" id="suEmail" type="email" autocomplete="username" required></div>
      <div class="field"><label for="suPass">Choose a password</label><input class="input" id="suPass" type="password" autocomplete="new-password" minlength="8" required></div>
      <div class="${isErr ? "err" : "ok"}" id="suMsg" role="alert">${esc(msg || "")}</div>
      <button class="btn primary" type="submit" id="suBtn">Create login</button>
      <button class="linkbtn" type="button" id="suBack">Back to sign in</button>
    </form>`);
    setTimeout(() => $("suEmail") && $("suEmail").focus(), 30);
  }
  function setPasswordView(msg) {
    showAuth(`<form id="fSetPass" novalidate>
      <h1 style="font-size:1.3rem">Set your password</h1>
      <p class="muted" style="margin:0">Choose a password for OrderDesk. At least 8 characters.</p>
      <div class="field"><label for="spPass">New password</label><input class="input" id="spPass" type="password" autocomplete="new-password" minlength="8" required></div>
      <div class="field"><label for="spPass2">Type it again</label><input class="input" id="spPass2" type="password" autocomplete="new-password" minlength="8" required></div>
      <div class="err" id="spMsg" role="alert">${esc(msg || "")}</div>
      <button class="btn primary" type="submit" id="spBtn">Save password</button>
    </form>`);
    setTimeout(() => $("spPass") && $("spPass").focus(), 30);
  }
  function notStaffView(email) {
    showAuth(`<h1 style="font-size:1.3rem">No access yet</h1>
      <p style="margin:0">You're signed in as <b>${esc(email)}</b>, but this email isn't on the OrderDesk staff list. Ask the owner to add it.</p>
      <button class="btn" type="button" id="soBtn">Sign out</button>`);
  }

  let started = false, onReadyCb = null, needPassword = /type=(invite|recovery)/.test(location.hash);

  async function enter(session) {
    if (!session) { signInView(); return; }
    if (needPassword) { setPasswordView(); return; }
    const { data: ok, error } = await sb.rpc("od_is_staff");
    if (error || !ok) { notStaffView(session.user.email); return; }
    $("auth").hidden = true; $("appShell").hidden = false;
    if (!started) {
      started = true;
      onReadyCb({ db: { collection, doc }, downloads, user: { email: session.user.email }, signOut });
    }
  }
  async function signOut() { await sb.auth.signOut(); location.hash = ""; location.reload(); }

  document.addEventListener("submit", async e => {
    if (e.target.id === "fSignIn") {
      e.preventDefault();
      const email = $("siEmail").value.trim(), password = $("siPass").value;
      if (!email || !password) { $("siMsg").className = "err"; $("siMsg").textContent = "Enter your email and password."; return; }
      $("siBtn").disabled = true;
      const { data, error } = await sb.auth.signInWithPassword({ email, password });
      if (error) { $("siBtn").disabled = false; $("siMsg").className = "err"; $("siMsg").textContent = "Wrong email or password."; return; }
      enter(data.session);
    }
    if (e.target.id === "fSignUp") {
      e.preventDefault();
      const email = $("suEmail").value.trim().toLowerCase(), password = $("suPass").value;
      if (!email || password.length < 8) { $("suMsg").className = "err"; $("suMsg").textContent = "Enter your email and a password of at least 8 characters."; return; }
      $("suBtn").disabled = true;
      const { data, error } = await sb.auth.signUp({ email, password, options: { emailRedirectTo: location.origin + location.pathname } });
      if (error) { $("suBtn").disabled = false; $("suMsg").className = "err"; $("suMsg").textContent = error.message; return; }
      if (data.session) { enter(data.session); return; }
      if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) { $("suBtn").disabled = false; $("suMsg").className = "err"; $("suMsg").textContent = "This email already has a login (the same one you use for the JJ ERP). Go back and sign in with that password, or tap Forgot password to set a new one."; return; }
      $("suMsg").className = "ok"; $("suMsg").textContent = "Check your inbox and click the confirmation link, then sign in here.";
    }
    if (e.target.id === "fSetPass") {
      e.preventDefault();
      const p = $("spPass").value, p2 = $("spPass2").value;
      if (p.length < 8) { $("spMsg").textContent = "Use at least 8 characters."; return; }
      if (p !== p2) { $("spMsg").textContent = "The two passwords don't match."; return; }
      $("spBtn").disabled = true;
      const { error } = await sb.auth.updateUser({ password: p });
      if (error) { $("spBtn").disabled = false; $("spMsg").textContent = error.message; return; }
      needPassword = false; history.replaceState(null, "", location.pathname);
      const { data } = await sb.auth.getSession(); enter(data.session);
    }
  });
  document.addEventListener("click", async e => {
    if (e.target.id === "siForgot") {
      const email = $("siEmail").value.trim();
      if (!email) { $("siMsg").className = "err"; $("siMsg").textContent = "Type your email above first, then tap Forgot password."; return; }
      await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
      $("siMsg").className = "ok"; $("siMsg").textContent = "If that email has an account, a reset link is on its way.";
    }
    if (e.target.id === "soBtn") signOut();
    if (e.target.id === "siNew") signUpView();
    if (e.target.id === "suBack") signInView();
  });

  window.ODStore = {
    start(cb) {
      onReadyCb = cb;
      sb.auth.onAuthStateChange((event, session) => {
        if (event === "PASSWORD_RECOVERY") { needPassword = true; setPasswordView(); return; }
        if (event === "SIGNED_OUT") { started = false; signInView(); }
      });
      const qp = new URLSearchParams(location.search);
      const th = qp.get("token_hash"), tt = qp.get("type");
      if (th && (tt === "recovery" || tt === "invite" || tt === "signup" || tt === "email")) {
        history.replaceState(null, "", location.pathname);
        sb.auth.verifyOtp({ token_hash: th, type: tt }).then(({ data, error }) => {
          if (error || !data.session) { signInView("That link has expired or was already used. Ask for a new one.", true); return; }
          if (tt === "recovery" || tt === "invite") { needPassword = true; setPasswordView(); return; }
          enter(data.session);
        });
        return;
      }
      sb.auth.getSession().then(({ data }) => enter(data.session));
    }
  };
})();
