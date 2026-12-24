// jjindustries.in: mobile menu, project filter, RFQ checklist, forms and share buttons.
const PHONE = '919925017170', EMAIL = 'bhavik@jjindustries.in';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];

/* menu on phones */
{
  const header = $('header'), menu = $('#mobile-menu'), burger = $('[aria-label="Open menu"]', header);
  for (const top of $$('nav > a, nav > div', header)) {
    const links = top.matches('a') ? [top] : $$('a', top);
    links.forEach((a, i) => {
      const m = document.createElement('a');
      m.href = a.getAttribute('href'); m.textContent = a.textContent.trim();
      if (i) m.className = 'sub';
      if (m.pathname === location.pathname) m.setAttribute('aria-current', 'page');
      menu.append(m);
    });
  }
  const q = document.createElement('a'); q.href = '/contact'; q.textContent = 'Get Quote'; menu.append(q);
  const toggle = open => { menu.hidden = !open; burger.setAttribute('aria-expanded', open); burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu'); };
  burger.onclick = () => toggle(menu.hidden);
  addEventListener('keydown', e => { if (e.key === 'Escape') toggle(false); });
}

/* projects: sector filter */
{
  const group = $('[aria-label="Filter projects by sector"]');
  if (group) {
    const buttons = [...group.children], on = buttons[0].style.cssText, off = buttons[1].style.cssText, cards = $$('main article');
    const pick = b => {
      for (const x of buttons) { x.style.cssText = x === b ? on : off; x.setAttribute('aria-pressed', x === b); }
      const s = b.textContent.trim();
      for (const c of cards) c.style.display = s === 'All' || $('span.absolute', c).textContent.trim() === s ? 'flex' : 'none';
    };
    group.onclick = e => { const b = e.target.closest('button'); if (b) pick(b); };
    pick(buttons[0]);
  }
}

/* resources: RFQ checklist, remembered in this browser */
{
  const items = $$('main button').filter(b => $('.lucide-square', b));
  if (items.length) {
    let ticks = [];
    try { ticks = JSON.parse(localStorage.getItem('rfq-ticks')) || []; } catch {}
    const label = $$('main span').find(s => /^\d+ \/ \d+ items$/.test(s.textContent));
    const bar = label.parentElement.nextElementSibling.firstElementChild;
    const draw = () => {
      items.forEach((b, i) => {
        const done = !!ticks[i], svg = $('svg', b);
        svg.innerHTML = '<rect width="18" height="18" x="3" y="3" rx="2"></rect>' + (done ? '<path d="m9 12 2 2 4-4"></path>' : '');
        svg.style.color = done ? 'hsl(var(--primary))' : 'hsl(var(--muted-foreground))';
        $('span', b).style.textDecoration = done ? 'line-through' : 'none';
        b.setAttribute('aria-pressed', done);
      });
      const n = items.filter((_, i) => ticks[i]).length;
      label.textContent = `${n} / ${items.length} items`;
      bar.style.width = n / items.length * 100 + '%';
    };
    items.forEach((b, i) => b.onclick = () => { ticks[i] = !ticks[i]; try { localStorage.setItem('rfq-ticks', JSON.stringify(ticks)); } catch {} draw(); });
    $$('main button').find(b => b.textContent.trim() === 'Print checklist').onclick = () => print();
    draw();
  }
}

/* forms: sent to Netlify Forms; if that fails, WhatsApp or email */
for (const form of $$('form[data-netlify], form[name="enquiry"], form[name="newsletter"]')) {
  form.noValidate = true;
  const fields = $$('input,select,textarea', form).filter(f => f.type !== 'hidden' && !['_gotcha', 'honeypot'].includes(f.name));
  const label = f => $(`label[for="${f.id}"]`, form)?.textContent.replace('*', '').trim() || f.name;
  const note = (cls, text) => { $('.error,.sent,.send-panel', form)?.remove(); if (!text) return; const p = document.createElement('div'); p.className = cls; p.setAttribute('role', cls === 'error' ? 'alert' : 'status'); p.textContent = text; form.append(p); return p; };
  form.onsubmit = async e => {
    e.preventDefault();
    for (const f of fields) {
      if (f.required && !f.value.trim()) { note('error', `Please fill in: ${label(f)}.`); f.focus(); return; }
      if (f.type === 'email' && f.value && !/^\S+@\S+\.\S+$/.test(f.value)) { note('error', 'Please check the email address.'); f.focus(); return; }
    }
    note();
    const button = $('[type=submit]', form), text = fields.filter(f => f.value.trim()).map(f => `${label(f)}: ${f.tagName === 'SELECT' ? f.selectedOptions[0].textContent.trim() : f.value.trim()}`).join('\n');
    button.disabled = true;
    try {
      const r = await fetch('/', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(new FormData(form)).toString() });
      if (!r.ok) throw new Error(r.status);
      form.reset();
      note('sent', form.getAttribute('name') === 'enquiry' ? 'Thank you. Your enquiry has been sent, and we will reply within 48 working hours.' : 'Thank you. You are on the list.');
    } catch {
      const box = note('send-panel', 'This could not be sent just now. Please send it on WhatsApp or by email: ');
      const a = (t, h) => { const x = document.createElement('a'); x.href = h; x.target = '_blank'; x.rel = 'noopener'; x.textContent = t; box.append(x); };
      a('WhatsApp', `https://wa.me/${PHONE}?text=${encodeURIComponent(text)}`);
      a('Email', `mailto:${EMAIL}?subject=${encodeURIComponent('Website enquiry')}&body=${encodeURIComponent(text)}`);
    } finally { button.disabled = false; }
  };
}

/* share buttons */
{
  const url = encodeURIComponent('https://jjindustries.in' + location.pathname), t = encodeURIComponent(document.title);
  const to = { Facebook: `https://www.facebook.com/sharer/sharer.php?u=${url}`, LinkedIn: `https://www.linkedin.com/sharing/share-offsite/?url=${url}`, WhatsApp: `https://wa.me/?text=${t}%20${url}`, X: `https://twitter.com/intent/tweet?url=${url}&text=${t}` };
  for (const b of $$('button[aria-label^="Share on "]')) {
    const a = document.createElement('a');
    a.className = b.className; a.style.cssText = b.style.cssText; a.innerHTML = b.innerHTML;
    a.setAttribute('aria-label', b.getAttribute('aria-label')); a.target = '_blank'; a.rel = 'noopener';
    a.href = to[b.textContent.trim()]; b.replaceWith(a);
  }
  for (const b of $$('button[aria-label="Copy link"]')) b.onclick = async () => {
    const s = $('span', b) || b.lastChild, old = s.textContent;
    try { await navigator.clipboard.writeText('https://jjindustries.in' + location.pathname); s.textContent = 'Copied'; } catch { s.textContent = 'Copy failed'; }
    setTimeout(() => s.textContent = old, 1800);
  };
}
