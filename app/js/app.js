// Pitch Builder: the guided journey UI.

const $ = sel => document.querySelector(sel);
const h = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const STAGES = ['Start', 'Discover', 'Define', 'Develop', 'Deliver', 'Review'];

const Settings = {
  get lang() { return localStorage.getItem('pb.lang') || 'fr'; },
  set lang(v) { localStorage.setItem('pb.lang', v); },
  get coach() { return localStorage.getItem('pb.coach') === '1'; },
  set coach(v) { localStorage.setItem('pb.coach', v ? '1' : '0'); },
};

let S = null; // current draft
let saveTimer = null;
function persist() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => Store.save(S), 250);
  const el = $('#saved');
  if (el) { el.textContent = 'Saved on this phone'; }
}

// ---------- Routing ----------
function route() {
  const hash = location.hash.slice(1) || '/';
  const [, page, id, step] = hash.split('/');
  if (page === 'p' && id) {
    S = Store.load(id);
    if (!S) { location.hash = '/'; return; }
    const steps = visibleSteps(S);
    const i = Math.max(0, Math.min(steps.length - 1, parseInt(step || S.step || 0, 10) || 0));
    S.step = i;
    renderStep(steps, i);
  } else renderHome();
  window.scrollTo(0, 0);
}
window.addEventListener('hashchange', route);

// ---------- Home ----------
function renderHome() {
  S = null;
  const drafts = Store.list();
  $('#app').innerHTML = `
    <section class="hero">
      <h1>Build your business proposal</h1>
      <p>Answer one question at a time. Your answers stay on this phone. When you finish, send the file to your coach.</p>
      <button class="btn primary big" id="new">Start a new proposal</button>
    </section>
    ${drafts.length ? `<h2>Your proposals</h2><ul class="drafts">${drafts.map(d => `
      <li><a href="#/p/${h(d.id)}/${h((Store.load(d.id) || {}).step || 0)}">
        <strong>${h(d.business || 'Untitled business')}</strong><span>${h(d.name || 'No name yet')} · ${new Date(d.updated).toLocaleDateString()}</span></a>
        <button class="link danger" data-del="${h(d.id)}" aria-label="Delete">Delete</button></li>`).join('')}</ul>` : ''}
    <h2>Settings</h2>
    <div class="card settings">
      <label>Second language for questions
        <select id="lang">
          <option value="none">English only</option>
          <option value="fr">Français</option>
          <option value="sw">Kiswahili</option>
        </select></label>
      <label class="check"><input type="checkbox" id="coach"> I am a coach (show English rewrite boxes and coach checks)</label>
    </div>
    <h2>Files</h2>
    <div class="card">
      <p>Open a proposal file that a builder or coach sent you.</p>
      <label class="btn">Open a proposal file<input type="file" id="import" accept=".json,application/json" hidden></label>
      <p class="small">Can't use the app? <a href="guides/question-guide.html" target="_blank">Print the question guide</a> or <a href="guides/whatsapp-script.html" target="_blank">use the WhatsApp voice-note script</a>.</p>
    </div>
    <p class="small muted">Works without internet after the first visit. Add it to your home screen from the browser menu.</p>`;
  $('#lang').value = Settings.lang;
  $('#lang').onchange = e => (Settings.lang = e.target.value);
  $('#coach').checked = Settings.coach;
  $('#coach').onchange = e => (Settings.coach = e.target.checked);
  $('#new').onclick = () => { const s = Store.create(); location.hash = `/p/${s.id}/0`; };
  $('#import').onchange = importFile;
  document.querySelectorAll('[data-del]').forEach(b => (b.onclick = async () => {
    if (!confirm('Delete this proposal from this phone? This cannot be undone.')) return;
    await Store.remove(b.dataset.del);
    renderHome();
  }));
}

// ---------- Step ----------
function renderStep(steps, i) {
  const st = steps[i];
  const m = modelOf(S);
  const lang = Settings.lang;
  const stageIdx = STAGES.indexOf(st.stage);
  const progress = Math.round((i / (steps.length - 1)) * 100);
  $('#app').innerHTML = `
    <nav class="path" aria-label="Progress">
      ${STAGES.slice(1).map((name, k) => `<span class="${k + 1 < stageIdx ? 'done' : k + 1 === stageIdx ? 'now' : ''}">${name}</span>`).join('')}
    </nav>
    <div class="bar"><div style="width:${progress}%"></div></div>
    <p class="stepno">Step ${i + 1} of ${steps.length}${st.fieldTask ? ' · <span class="tag">Field task: go and do this</span>' : ''}</p>
    <h1>${h(st.title)}</h1>
    <div class="question">
      <p class="q-en">${h(st.q.en)}</p>
      ${lang !== 'none' && st.q[lang] ? `<p class="q-other" lang="${lang}">${h(st.q[lang])}</p>` : ''}
    </div>
    ${st.example ? `<div class="example"><strong>Example</strong><p>${h(st.example)}</p></div>` : ''}
    <form id="form" autocomplete="off">${st.fields.map(f => fieldHtml(f, m)).join('')}</form>
    <div id="after">${afterHtml(st.after)}</div>
    ${st.review ? reviewHtml() : ''}
    <div class="navbtns">
      ${i > 0 ? `<a class="btn" href="#/p/${S.id}/${i - 1}">Back</a>` : '<a class="btn" href="#/">Home</a>'}
      <span id="saved" class="small muted"></span>
      ${i < steps.length - 1 ? `<a class="btn primary" href="#/p/${S.id}/${i + 1}">Next</a>` : ''}
    </div>`;
  bindFields(st, m);
  if (st.review) bindReview();
  persist();
}

function showField(f, m) {
  if (f.coach && !Settings.coach) return false;
  if (f.showIf && !f.showIf(S, m)) return false;
  return true;
}

function fieldHtml(f, m) {
  if (!showField(f, m)) return '';
  const v = S[f.key];
  const id = 'f_' + f.key;
  const label = f.periodLabel ? `${f.label}: ${m.period === 'month' ? 'month' : 'day'} (in ${h(S.unitName || m.unit)})` : f.label;
  const lab = `<label for="${id}">${h(label)}${f.required ? ' <span class="req">*</span>' : ''}</label>`;
  const help = f.help ? `<p class="help">${h(f.help)}</p>` : '';
  const enBox = f.en && Settings.coach ? `<label class="enlabel" for="${id}_en">English version for investors (coach)</label><textarea id="${id}_en" data-key="${f.key}_en" rows="3">${h(S[f.key + '_en'])}</textarea>` : '';
  switch (f.type) {
    case 'text':
      return `<div class="field">${lab}<input id="${id}" data-key="${f.key}" value="${h(v)}" placeholder="${h(f.placeholder || '')}">${help}${enBox}</div>`;
    case 'textarea':
      return `<div class="field">${lab}<textarea id="${id}" data-key="${f.key}" rows="4">${h(v)}</textarea>${help}${enBox}</div>`;
    case 'number':
      return `<div class="field">${lab}<input id="${id}" data-key="${f.key}" type="number" inputmode="decimal" value="${h(v)}" placeholder="${h(f.placeholder || '')}">${help}</div>`;
    case 'money':
      return `<div class="field">${lab}<div class="money"><input id="${id}" data-key="${f.key}" type="number" inputmode="decimal" value="${h(v)}"><span>${h(S.currency || '')}</span></div>${help}</div>`;
    case 'check':
      return `<div class="field"><label class="check ${f.coach ? 'coach' : ''}"><input type="checkbox" data-key="${f.key}" data-rerender="1" ${v ? 'checked' : ''}> ${h(f.label)}</label>${help}</div>`;
    case 'photo':
      return `<div class="field photo">${lab}<div class="photorow"><img id="img_${f.key}" alt="" hidden><label class="btn">Take or choose photo<input type="file" accept="image/*" capture="environment" data-photo="${f.key}" hidden></label><button type="button" class="link danger" data-photodel="${f.key}" hidden>Remove</button></div></div>`;
    case 'months':
      return `<div class="field">${lab}<div class="chips">${MONTHS.map((mo, k) => `<button type="button" class="chip ${(v || []).includes(k) ? 'on' : ''}" data-month="${k}">${mo}</button>`).join('')}</div></div>`;
    case 'list': return listHtml(f);
    case 'tier': return tierHtml(f);
    case 'model': return modelHtml(f);
    case 'deal': return dealHtml(f);
  }
  return '';
}

function listHtml(f) {
  const rows = S[f.key] && S[f.key].length ? S[f.key] : [{}];
  return `<div class="field list" data-list="${f.key}">
    <label>${h(f.label)}${f.required ? ' <span class="req">*</span>' : ''}</label>
    ${f.ideas ? `<div class="chips ideas">${f.ideas.map(x => `<button type="button" class="chip" data-idea="${h(x)}">+ ${h(x)}</button>`).join('')}</div>` : ''}
    ${rows.map((r, ri) => `<div class="row">${f.item.map(it => `<input data-row="${ri}" data-col="${it.key}" placeholder="${h(it.label)}" aria-label="${h(it.label)}" value="${h(r[it.key])}" ${it.type === 'money' || it.type === 'number' ? 'type="number" inputmode="decimal"' : ''}>`).join('')}<button type="button" class="link danger" data-rowdel="${ri}" aria-label="Remove row">✕</button></div>`).join('')}
    <button type="button" class="btn small" data-rowadd="1">+ Add another</button>
    ${f.item.some(it => it.type === 'money') ? `<p class="help total">Total: <strong data-total="1">${fmt(sumList(S[f.key], f.item.find(it => it.type === 'money').key))}</strong> ${h(S.currency || '')}</p>` : ''}
  </div>`;
}

function recommendedTier() {
  if (S.profitable12m && num(S.managedWorkers) >= 3) return 'scalable';
  if (num(S.yearsBusiness) >= 1 || num(S.managedWorkers) >= 1) return 'mid';
  return 'low';
}

function tierHtml(f) {
  const rec = recommendedTier();
  return `<div class="field"><label>${h(f.label)} <span class="req">*</span></label><div class="cards">
    ${Object.entries(TIERS).map(([k, t]) => {
      const locked = k === 'scalable' && !S.profitable12m;
      return `<button type="button" class="pick ${S.tier === k ? 'on' : ''}" data-pick="tier" data-val="${k}" ${locked ? 'disabled' : ''}>
        <strong>${t.name}</strong><span>${t.short}</span>${k === rec ? '<em>Recommended for you</em>' : ''}${locked ? '<em class="lock">Needs 12 months of profit in a business you ran</em>' : ''}</button>`;
    }).join('')}</div></div>`;
}

function modelHtml(f) {
  const list = MODELS.filter(m => !S.tier || m.tier === S.tier || m.tier === 'any');
  return `<div class="field"><label>${h(f.label)} <span class="req">*</span></label><div class="cards">
    ${list.map(m => `<button type="button" class="pick ${S.modelId === m.id ? 'on' : ''}" data-pick="modelId" data-val="${m.id}">
      <strong><span class="icon" aria-hidden="true">${m.icon}</span> ${h(m.name)}</strong><span>${h(m.example)}</span></button>`).join('')}
  </div>${!S.tier ? '<p class="help">Choose your business size in the step before to see the best matches.</p>' : ''}</div>`;
}

const DEALS = {
  loan: { name: 'Loan', story: 'Borrow seed, then return the seed plus a small share after the harvest. You pay a fixed amount each month after a grace period.' },
  revshare: { name: 'Revenue share', story: 'Give your partner a few of every 100 you take in, until they get back an agreed amount. When sales are slow you pay less.' },
  equity: { name: 'Shared ownership (equity)', story: 'Your partner owns part of the cow and shares every calf, for as long as the business lives. Only for larger businesses with a company and audited books.' },
};
function dealHtml(f) {
  return `<div class="field"><label>${h(f.label)} <span class="req">*</span></label><div class="cards">
    ${Object.entries(DEALS).map(([k, d]) => {
      const locked = k === 'equity' && S.tier !== 'scalable';
      return `<button type="button" class="pick ${S.dealType === k ? 'on' : ''}" data-pick="dealType" data-val="${k}" ${locked ? 'disabled' : ''}>
      <strong>${d.name}</strong><span>${d.story}</span>${S.tier && TIERS[S.tier].deal.toLowerCase().includes(d.name.split(' ')[0].toLowerCase()) ? '<em>Best fit for your tier</em>' : ''}${locked ? '<em class="lock">Scalable tier only</em>' : ''}</button>`;
    }).join('')}</div></div>`;
}

// ---------- After-blocks (live feedback) ----------
function afterHtml(kind) {
  const cur = S.currency || '';
  if (kind === 'gap') {
    const g = gap(S);
    return g > 0 ? `<div class="note good">Your business must bring you about <strong>${fmt(g, cur)}</strong> each month. This is your sustainability target.</div>` : '';
  }
  if (kind === 'commonCosts') {
    const m = modelOf(S);
    return `<div class="note">Businesses like this usually pay for: <strong>${m.commonCosts.join(', ')}</strong>.</div>`;
  }
  if (kind === 'startupTotal') {
    const t = startupTotal(S);
    return t ? `<div class="note">Total to start: <strong>${fmt(t, cur)}</strong>${S.tier === 'scalable' ? ' for each new unit' : ''} (about US$ ${fmt(t / (num(S.fx) || 1))}).</div>` : '';
  }
  if (kind === 'projectionPreview' && num(S.price) && num(S.normal)) {
    const p = project(S, 'expected');
    const y = p.years;
    return `<div class="note"><strong>Your numbers (expected case)</strong>
      <table class="mini"><tr><th></th><th>Year 1</th><th>Year 2</th><th>Year 3</th></tr>
      <tr><td>Sales</td>${y.map(x => `<td>${fmt(x.revenue)}</td>`).join('')}</tr>
      <tr><td>Profit</td>${y.map(x => `<td>${fmt(x.net)}</td>`).join('')}</tr></table>
      <p>${p.sustainMonth ? `The business covers your monthly gap every month from <strong>month ${p.sustainMonth}</strong>.` : '<strong>The business does not cover your monthly gap within 3 years.</strong>'}</p></div>`;
  }
  if (kind === 'dealPreview' && S.dealType && num(S.amountRequested)) {
    const p = project(S, 'expected');
    return `<div class="note">In 3 years your partner gets back about <strong>${fmt(p.totalPaid, cur)}</strong> (${p.investorMultiple.toFixed(2)} times the money)${p.outstanding > 1 ? `, with ${fmt(p.outstanding, cur)} still to pay after year 3` : ''}.</div>`;
  }
  return '';
}

// ---------- Field binding ----------
function bindFields(st, m) {
  const form = $('#form');
  const refreshAfter = () => { $('#after').innerHTML = afterHtml(st.after); };
  form.addEventListener('input', e => {
    const t = e.target;
    if (t.dataset.key && t.type !== 'checkbox') { S[t.dataset.key] = t.value; persist(); refreshAfter(); }
    if (t.dataset.row !== undefined) {
      const key = t.closest('[data-list]').dataset.list;
      S[key] = S[key] && S[key].length ? S[key] : [{}];
      S[key][+t.dataset.row][t.dataset.col] = t.value;
      persist(); refreshAfter();
      const tot = t.closest('[data-list]').querySelector('[data-total]');
      const f = st.fields.find(x => x.key === key);
      if (tot) tot.textContent = fmt(sumList(S[key], f.item.find(it => it.type === 'money').key));
    }
  });
  form.addEventListener('change', e => {
    const t = e.target;
    if (t.type === 'checkbox' && t.dataset.key) { S[t.dataset.key] = t.checked; Store.save(S); renderStep(visibleSteps(S), S.step); }
    if (t.dataset.photo && t.files[0]) {
      Photos.compress(t.files[0]).then(url => Photos.put(S.id, t.dataset.photo, url)).then(() => showPhoto(t.dataset.photo));
    }
  });
  form.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.pick) {
      S[b.dataset.pick] = b.dataset.val;
      if (b.dataset.pick === 'modelId' && !S.unitName) S.unitName = modelOf(S).unit;
      Store.save(S); renderStep(visibleSteps(S), S.step);
    }
    if (b.dataset.month !== undefined) {
      const k = +b.dataset.month;
      S.slowMonths = S.slowMonths || [];
      S.slowMonths = S.slowMonths.includes(k) ? S.slowMonths.filter(x => x !== k) : [...S.slowMonths, k];
      b.classList.toggle('on'); persist(); refreshAfter();
    }
    const listEl = b.closest('[data-list]');
    if (listEl) {
      const key = listEl.dataset.list;
      S[key] = S[key] && S[key].length ? S[key] : [{}];
      if (b.dataset.rowadd) S[key].push({});
      if (b.dataset.rowdel !== undefined) S[key].splice(+b.dataset.rowdel, 1);
      if (b.dataset.idea) {
        const f = st.fields.find(x => x.key === key);
        const empty = S[key].findIndex(r => !r[f.item[0].key]);
        if (empty >= 0) S[key][empty][f.item[0].key] = b.dataset.idea; else S[key].push({ [f.item[0].key]: b.dataset.idea });
      }
      if (b.dataset.rowadd || b.dataset.rowdel !== undefined || b.dataset.idea) { Store.save(S); renderStep(visibleSteps(S), S.step); }
    }
    if (b.dataset.photodel) { Photos.del(S.id, b.dataset.photodel).then(() => showPhoto(b.dataset.photodel)); }
  });
  st.fields.filter(f => f.type === 'photo' && showField(f, m)).forEach(f => showPhoto(f.key));
}

async function showPhoto(field) {
  const url = await Photos.get(S.id, field);
  const img = document.getElementById('img_' + field);
  const del = document.querySelector(`[data-photodel="${field}"]`);
  if (!img) return;
  img.hidden = !url; if (url) img.src = url;
  if (del) del.hidden = !url;
}

// ---------- Review ----------
function reviewHtml() {
  const checks = runChecks(S);
  const steps = visibleSteps(S);
  const stepLink = id => { const i = steps.findIndex(x => x.id === id); return i >= 0 ? `<a href="#/p/${S.id}/${i}">Go to step</a>` : ''; };
  const blocks = checks.filter(c => c.level === 'block');
  const warns = checks.filter(c => c.level === 'warn');
  const oks = checks.filter(c => c.level === 'ok');
  const ready = blocks.length === 0;
  const group = (title, cls, list) => list.length ? `<h3>${title}</h3><ul class="checks ${cls}">${list.map(c => `<li>${h(c.msg)} ${stepLink(c.step)}</li>`).join('')}</ul>` : '';
  let proj = '';
  if (num(S.price) && num(S.normal)) {
    const rows = ['expected', 'bad', 'good'].map(k => [k, project(S, k)]);
    proj = `<h2>3-year numbers</h2><table class="mini"><tr><th></th><th>Profit Y1</th><th>Profit Y3</th><th>Lowest cash</th><th>Covers gap</th></tr>
      ${rows.map(([k, p]) => `<tr><td>${p.scenario}</td><td>${fmt(p.years[0].net)}</td><td>${fmt(p.years[2].net)}</td><td>${fmt(p.minCash)}</td><td>${p.sustainMonth ? 'Month ' + p.sustainMonth : 'No'}</td></tr>`).join('')}</table>`;
  }
  return `
    <div class="status ${ready ? 'good' : 'bad'}">${ready ? (S.coachSignoff ? 'Signed off by your coach. Ready for investors.' : 'Ready for your coach.') : `${blocks.length} thing(s) to fix before your coach can sign off.`}</div>
    ${group('Must fix', 'block', blocks)}
    ${group('Your coach will ask about', 'warn', warns)}
    ${group('Looking good', 'ok', oks)}
    ${proj}
    <h2>Send to your coach</h2>
    <div class="card">
      <p>Save your proposal as a file, then send it to your coach on WhatsApp or email. Photos are included.</p>
      <button class="btn primary" id="share">Share file</button>
      <button class="btn" id="download">Save file</button>
    </div>
    <h2>Coach</h2>
    <div class="card">
      ${Settings.coach ? `
      <label>Coach name<input data-key2="coachName" value="${h(S.coachName)}"></label>
      <label>Coach notes for the investor (optional)<textarea data-key2="coachNotes" rows="3">${h(S.coachNotes)}</textarea></label>
      <label class="check coach"><input type="checkbox" id="signoff" ${S.coachSignoff ? 'checked' : ''} ${ready ? '' : 'disabled'}> I reviewed this proposal, checked the numbers and the field evidence, and I sign it off.</label>
      ${ready ? '' : '<p class="help">Sign-off opens when nothing is left under "Must fix".</p>'}` : '<p>Your coach reviews and signs here. Coaches: turn on coach mode on the home screen.</p>'}
    </div>
    <h2>Documents for investors</h2>
    <div class="card">
      <p>${S.coachSignoff ? 'These are final.' : 'Until your coach signs off, each page is marked DRAFT.'} Open one, then use Print or Save as PDF.</p>
      <label class="check"><input type="checkbox" id="impact" ${S.includeImpact !== false ? 'checked' : ''}> Include the disciple making impact story. Turn this off if the documents may be seen in a place where that is not safe.</label>
      <div class="exports">
        <button class="btn" data-doc="onepager">One-page summary</button>
        <button class="btn" data-doc="deck">Pitch deck</button>
        <button class="btn" data-doc="report">Full report</button>
      </div>
    </div>`;
}

function bindReview() {
  document.querySelectorAll('[data-key2]').forEach(el => (el.oninput = () => { S[el.dataset.key2] = el.value; persist(); }));
  const so = $('#signoff');
  if (so) so.onchange = () => { S.coachSignoff = so.checked; S.coachSignoffDate = so.checked ? new Date().toISOString() : ''; Store.save(S); renderStep(visibleSteps(S), S.step); };
  $('#impact').onchange = e => { S.includeImpact = e.target.checked; Store.save(S); };
  $('#download').onclick = () => exportFile(false);
  $('#share').onclick = () => exportFile(true);
  document.querySelectorAll('[data-doc]').forEach(b => (b.onclick = () => openDoc(b.dataset.doc)));
}

async function bundle() {
  const photos = await Photos.all(S.id);
  return { app: 'pitch-builder', version: 1, exported: new Date().toISOString(), draft: S, photos };
}
function fileName() {
  return `proposal-${(S.businessName || 'draft').toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${(S.name || '').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.json`;
}
async function exportFile(share) {
  Store.save(S);
  const data = JSON.stringify(await bundle());
  const file = new File([data], fileName(), { type: 'application/json' });
  if (share && navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], title: 'Business proposal' }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file); a.download = file.name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

async function importFile(e) {
  const f = e.target.files[0];
  if (!f) return;
  try {
    const b = JSON.parse(await f.text());
    if (b.app !== 'pitch-builder' || !b.draft || !b.draft.id) throw new Error('Not a proposal file');
    const existing = Store.load(b.draft.id);
    if (existing && !confirm('This proposal is already on this phone. Replace it with the file?')) return;
    Store.save(b.draft);
    await Promise.all(Object.entries(b.photos || {}).map(([k, v]) => Photos.put(b.draft.id, k, v)));
    location.hash = `/p/${b.draft.id}/${visibleSteps(b.draft).length - 1}`;
  } catch (err) {
    alert('Could not open this file: ' + err.message);
  }
}

async function openDoc(kind) {
  Store.save(S);
  const photos = await Photos.all(S.id);
  const html = Docs[kind](S, photos);
  const w = window.open('', '_blank');
  if (!w) { alert('Please allow pop-ups to open the document.'); return; }
  w.document.open(); w.document.write(html); w.document.close();
}

// ---------- Boot ----------
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
route();
