// Investor documents: one-page summary, pitch deck, full report. All in English.
// Each opens as a print-ready page. The builder or coach prints or saves as PDF.

const Docs = (() => {
  const e = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const T = (s, k) => s[k + '_en'] || s[k] || '';
  const P = (s, k) => e(T(s, k)).replace(/\n+/g, '</p><p>');
  const money = (s, n) => `${s.currency || ''} ${fmt(n)}`;
  const usd = (s, n) => `US$ ${fmt(num(n) / (num(s.fx) || 1))}`;
  const both = (s, n) => `${money(s, n)} <span class="usd">(${usd(s, n)})</span>`;
  const draft = s => !s.coachSignoff;
  const img = (photos, k, cls = '') => photos[k] ? `<img class="${cls}" src="${photos[k]}" alt="">` : '';
  const pct = x => `${Math.round(x * 100)}%`;

  function facts(s) {
    const m = modelOf(s);
    const p = project(s, 'expected');
    const b = project(s, 'bad');
    const margin = num(s.price) ? (num(s.price) - num(s.costPerUnit)) / num(s.price) : 0;
    const dealName = { loan: 'Loan', revshare: 'Revenue share', equity: 'Equity' }[s.dealType] || 'To be agreed';
    return { m, p, b, margin, dealName, tier: TIERS[s.tier] || { name: '' }, start: startupTotal(s), gap: gap(s) };
  }

  function dealTerms(s) {
    const amt = num(s.amountRequested);
    if (s.dealType === 'loan') return `Loan of ${both(s, amt)} at ${num(s.interestRate || 8)}% a year. Interest only for the first ${s.graceMonths === undefined || s.graceMonths === '' ? 6 : num(s.graceMonths)} months, then repaid in ${num(s.termMonths) || 30} equal monthly payments.`;
    if (s.dealType === 'revshare') return `Revenue share: ${both(s, amt)} repaid as ${num(s.revSharePct || 6)}% of monthly sales${num(s.rsGraceMonths) ? `, starting after ${num(s.rsGraceMonths)} months,` : ''} until the investor receives ${num(s.capMultiple) || 1.5} times the amount (${both(s, amt * (num(s.capMultiple) || 1.5))}).`;
    if (s.dealType === 'equity') return `Equity: ${both(s, amt)} for ${num(s.equityPct || 30)}% of the business. ${num(s.payoutPct || 50)}% of yearly profit paid out to owners. Requires a registered company and a shareholder agreement.`;
    return 'Terms to be agreed.';
  }

  function story(s, f) {
    const groups = num(s.groups) ? ` ${e(s.name)} serves ${fmt(s.groups)} groups${num(s.people) ? ` with about ${fmt(s.people)} people` : ''} in ${e(s.town)}, ${e(s.country)}.` : '';
    return `<p>${P(s, 'story')}</p>${s.includeImpact !== false ? `<p>${groups} The work needs ${both(s, s.monthlyNeed)} a month; today ${e(s.name)} earns ${both(s, s.currentIncome)}. <strong>${e(s.businessName)}</strong> is built to close that gap of ${both(s, f.gap)} a month.</p>` : ''}`;
  }

  const baseCss = `
    *{box-sizing:border-box} body{font-family:Georgia,'Times New Roman',serif;color:#1d1d1b;margin:0;line-height:1.45;font-size:11pt}
    h1,h2,h3,.sans{font-family:'Helvetica Neue',Arial,sans-serif} h1{font-size:22pt;margin:0 0 4pt} h2{font-size:13pt;margin:16pt 0 6pt;color:#1e4d3a;border-bottom:1px solid #d8d2c4;padding-bottom:3pt} h3{font-size:11pt;margin:10pt 0 4pt}
    p{margin:0 0 6pt} table{border-collapse:collapse;width:100%;font-family:Arial,sans-serif;font-size:8.5pt;margin:4pt 0 8pt} th,td{border-bottom:1px solid #e4dfd3;padding:3pt 4pt;text-align:right} th:first-child,td:first-child{text-align:left} table:not(.wrap) td:not(:first-child),table:not(.wrap) th:not(:first-child){white-space:nowrap} table.wrap td{text-align:left;vertical-align:top} table.wrap td:first-child{width:30%;font-weight:bold} th{background:#f3efe6}
    .label{background:#b3261e;color:#fff;font:bold 10pt Arial,sans-serif;text-align:center;padding:5pt;letter-spacing:.5pt}
    .usd{color:#6b665c;font-size:.9em} .muted{color:#6b665c} .small{font-size:9pt}
    .draftmark{position:fixed;top:40%;left:0;right:0;text-align:center;font:bold 90pt Arial;color:rgba(200,60,40,.12);transform:rotate(-25deg);pointer-events:none;z-index:9}
    .toolbar{position:sticky;top:0;background:#1e4d3a;color:#fff;padding:8px 12px;font-family:Arial;display:flex;gap:10px;align-items:center;z-index:10}
    .toolbar button{font:inherit;padding:6px 14px;border:0;border-radius:6px;background:#f2c14e;color:#1d1d1b;font-weight:bold}
    @media print{.toolbar{display:none}}
    img{max-width:100%;border-radius:4pt}
    .kpis{display:flex;gap:8pt;margin:6pt 0} .kpi{flex:1;background:#f3efe6;border-radius:6pt;padding:6pt 8pt;font-family:Arial} .kpi b{display:block;font-size:14pt;color:#1e4d3a} .kpi span{font-size:8pt;color:#6b665c}
    blockquote{margin:4pt 0 8pt;padding:4pt 10pt;border-left:3pt solid #f2c14e;font-style:italic}`;

  const shell = (s, title, css, body) => `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${e(title)}</title><style>${baseCss}${css}</style></head><body>
    <div class="toolbar"><button onclick="print()">Print or save as PDF</button><span>${e(title)}</span></div>
    ${s.docLabel && !/class="slide"/.test(body) ? `<div class="label">${e(s.docLabel)}</div>` : ''}${draft(s) ? '<div class="draftmark">DRAFT</div>' : ''}${body}</body></html>`;

  const signoffLine = s => s.coachSignoff ? `Reviewed and signed off by coach ${e(s.coachName || '')} on ${new Date(s.coachSignoffDate || Date.now()).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}.` : 'DRAFT: not yet signed off by a coach.';

  // Largest 5 start-up items, the rest grouped, so the one-pager stays on one page.
  function topItems(s) {
    const items = (s.startupItems || []).filter(i => i.name).slice().sort((a, b) => num(b.amount) - num(a.amount));
    if (items.length <= 6) return items;
    const rest = items.slice(5);
    return items.slice(0, 5).concat([{ name: `Other (${rest.length} items)`, amount: rest.reduce((t, i) => t + num(i.amount), 0) }]);
  }

  function quotes(s) {
    return T(s, 'quotes').split(/\n+/).filter(Boolean).slice(0, 3).map(q => `<blockquote>${e(q)}</blockquote>`).join('');
  }

  // ---------- One-page summary ----------
  function onepager(s, photos) {
    const f = facts(s);
    const y = f.p.years;
    const body = `<main class="page">
      <div class="top"><div><p class="sans muted small">INVESTMENT PROPOSAL · ${e(s.town)}, ${e(s.country)} · ${f.tier.name}</p><h1>${e(s.businessName)}</h1>
      <p class="sans">${e(f.m.name)} led by ${e(s.name)}</p></div>${img(photos, 'photoBuilder', 'portrait')}</div>
      ${story(s, f)}
      <div class="cols"><div>
        <h2>Problem and customer</h2><p>${P(s, 'problem')}</p><p class="small">Today they buy: ${e(T(s, 'buyNow'))}</p>
        <h2>The business</h2><p>${P(s, 'businessDesc')}</p>
        <h2>Evidence</h2><p><strong>${fmt(s.interviewsYes)} of ${fmt(s.interviews)}</strong> people interviewed said they would buy.</p>${quotes(s).split('</blockquote>')[0]}${quotes(s) ? '</blockquote>' : ''}
      </div><div>
        <h2>The ask</h2><p><strong>${both(s, s.amountRequested)}</strong></p><p class="small">${dealTerms(s)}</p>
        <h3>Use of funds</h3><table>${topItems(s).map(i => `<tr><td>${e(i.name)}</td><td>${money(s, i.amount)}</td></tr>`).join('')}<tr><th>Total${s.tier === 'scalable' ? ' per new unit' : ''}</th><th>${money(s, f.start)}</th></tr></table>
        <h2>Three numbers</h2>
        <div class="kpis"><div class="kpi"><b>${f.p.breakEvenMonth ? 'Month ' + f.p.breakEvenMonth : 'Not in 3 yrs'}</b><span>Break-even</span></div>
        <div class="kpi"><b>${usd(s, y[2].net)}</b><span>Year 3 profit</span></div>
        <div class="kpi"><b>${f.p.sustainMonth ? 'Month ' + f.p.sustainMonth : 'Not in 3 yrs'}</b><span>Funds the monthly gap</span></div></div>
        <p class="small">Bad case (sales 30% lower and costs 15% higher for all 3 years): year 3 profit ${usd(s, f.b.years[2].net)}; lowest cash ${usd(s, f.b.minCash)}.</p>
        <h2>Reporting</h2><p class="small">Monthly report with sales, costs, profit, cash and a photo of the record book, sent on ${e(s.reportDay || 'the 5th')} of each month.</p>
      </div></div>
      <p class="small muted foot">${signoffLine(s)} Figures in ${e(s.currency)} converted at ${e(s.fx)} = US$1. Projections are estimates by a first-time builder, checked against benchmarks for this type of business.</p>
    </main>`;
    const css = `@page{size:A4;margin:12mm} .page{max-width:190mm;margin:0 auto;padding:8mm 0} .top{display:flex;justify-content:space-between;gap:12pt;align-items:flex-start;border-bottom:3pt solid #f2c14e;padding-bottom:6pt;margin-bottom:8pt} .portrait{width:34mm;height:34mm;object-fit:cover}
      .cols{display:grid;grid-template-columns:1fr 1fr;gap:14pt} .cols h2:first-child{margin-top:4pt} body{font-size:9.5pt;line-height:1.35} h2{font-size:11.5pt;margin:9pt 0 4pt} h1{font-size:20pt} td,th{padding:2pt 4pt} .kpi b{font-size:12pt} .foot{margin-top:8pt;border-top:1px solid #d8d2c4;padding-top:4pt} @media print{.page{padding:0}}`;
    return shell(s, `${s.businessName || 'Proposal'}: one-page summary`, css, body);
  }

  // ---------- Pitch deck ----------
  function deck(s, photos) {
    const f = facts(s);
    const y = f.p.years;
    const slide = (n, title, inner, photo) => `<section class="slide">${s.docLabel ? `<div class="slabel">${e(s.docLabel)}</div>` : ''}<div class="sn sans">${n} / 12</div><h1>${title}</h1><div class="sb ${photo ? 'withphoto' : ''}"><div>${inner}</div>${photo || ''}</div></section>`;
    const teamRows = (s.team || []).filter(t => t.role).map(t => `<tr><td>${e(t.role)}</td><td>${fmt(t.count || 1)}</td><td>${money(s, t.wage)}</td></tr>`).join('');
    const slides = [
      slide(1, e(s.businessName), `<p class="lead">${e(f.m.name)} in ${e(s.town)}, ${e(s.country)}</p><p>Led by ${e(s.name)}</p>${story(s, f)}`, img(photos, 'photoBuilder')),
      slide(2, 'The problem', `<p class="lead">${P(s, 'problem')}</p><p>Today people buy here: ${e(T(s, 'buyNow'))}</p>`, img(photos, 'photoMarket')),
      slide(3, 'The customers', `<p>Real people who will pay:</p><ul><li>${e(s.customer1)}</li><li>${e(s.customer2)}</li><li>${e(s.customer3)}</li></ul>${quotes(s)}`),
      slide(4, 'The business', `<p class="lead">${P(s, 'businessDesc')}</p><h3>Why it works here</h3><p>${P(s, 'whyHere')}</p>`),
      slide(5, 'Evidence and competition', `<p class="lead"><strong>${fmt(s.interviewsYes)} of ${fmt(s.interviews)}</strong> people interviewed said they would buy.</p>
        <table><tr><th>Seller</th><th>Price per ${e(s.unitName)}</th></tr>${(s.competitors || []).filter(c => c.name).map(c => `<tr><td>${e(c.name)}</td><td>${money(s, c.price)}</td></tr>`).join('')}<tr><th>${e(s.businessName)}</th><th>${money(s, s.price)}</th></tr></table>`, img(photos, 'photoPrices')),
      slide(6, 'How it makes money', `<div class="kpis"><div class="kpi"><b>${money(s, s.price)}</b><span>Price per ${e(s.unitName)}</span></div><div class="kpi"><b>${money(s, s.costPerUnit)}</b><span>Cost per unit</span></div><div class="kpi"><b>${pct(f.margin)}</b><span>Kept from each sale (benchmark ${pct(f.m.margin[0])} to ${pct(f.m.margin[1])})</span></div></div>
        <p>Normal ${f.m.period}: ${fmt(s.normal)} ${e(s.unitName)}. Slow: ${fmt(s.slow)}. Busy: ${fmt(s.busy)}.</p><p>Monthly fixed costs: ${money(s, fixedTotal(s) + (hasTeam(s) ? payrollTotal(s) : 0))}${s.tier === 'scalable' ? ' per unit' : ''}.</p>`),
      slide(7, 'Start-up costs and use of funds', `<table>${(s.startupItems || []).filter(i => i.name).map(i => `<tr><td>${e(i.name)}</td><td>${both(s, i.amount)}</td></tr>`).join('')}<tr><th>Total${s.tier === 'scalable' ? ' per new unit' : ''}</th><th>${both(s, f.start)}</th></tr></table><p>Builder's own contribution: ${both(s, s.ownContribution)}</p>`, img(photos, 'photoQuote')),
      slide(8, '3-year projection', `<table><tr><th></th><th>Year 1</th><th>Year 2</th><th>Year 3</th></tr>
        <tr><td>Sales</td>${y.map(x => `<td>${usd(s, x.revenue)}</td>`).join('')}</tr>
        <tr><td>Profit</td>${y.map(x => `<td>${usd(s, x.net)}</td>`).join('')}</tr>
        <tr><td>Profit, bad case</td>${f.b.years.map(x => `<td>${usd(s, x.net)}</td>`).join('')}</tr>
        <tr><td>Cash at year end</td>${y.map(x => `<td>${usd(s, x.cash)}</td>`).join('')}</tr></table>
        <p>Break-even: ${f.p.breakEvenMonth ? 'month ' + f.p.breakEvenMonth : 'not within 3 years'}. Covers the builder's monthly gap: ${f.p.sustainMonth ? 'month ' + f.p.sustainMonth : 'not within 3 years'}.</p>`),
      slide(9, 'Who runs it', `<p class="lead">Daily manager: ${e(s.dailyManager)}. ${e(s.name)} gives ${fmt(s.ownerHours)} hours a week.</p><p>${P(s, 'opsDesc')}</p>
        ${teamRows ? `<table><tr><th>Role</th><th>People</th><th>Pay per month</th></tr>${teamRows}</table>` : ''}
        ${T(s, 'cashControls') ? `<h3>Cash controls</h3><p>${P(s, 'cashControls')}</p>` : ''}
        ${s.tier === 'scalable' ? `<h3>Growth plan</h3><p>Units: ${fmt(s.unitsY1)} by end of year 1, ${fmt(s.unitsY2)} by year 2, ${fmt(s.unitsY3)} by year 3. ${P(s, 'growthTriggers')}</p>` : ''}`),
      slide(10, 'Risks and responses', `<table class="wrap"><tr><th>Risk</th><th>Response</th></tr>${(s.risks || []).filter(r => r.risk).map(r => `<tr><td>${e(r.risk)}</td><td style="text-align:left">${e(r.plan)}</td></tr>`).join('')}</table>`),
      slide(11, 'The deal and reporting', `<p class="lead">${dealTerms(s)}</p><p>Expected paid to the investor within 3 years: ${both(s, f.p.totalPaid)} (${f.p.investorMultiple.toFixed(2)} times)${f.p.outstanding > 1 ? `; ${both(s, f.p.outstanding)} still due after year 3` : ''}.</p>
        <h3>Monthly reporting promise</h3><p>Sales, costs, profit, cash and a photo of the record book, sent on ${e(s.reportDay || 'the 5th')} of each month.</p>`),
      slide(12, s.includeImpact !== false ? 'The impact' : 'Summary', `${s.includeImpact !== false ? `<p class="lead">When this business covers ${both(s, f.gap)} a month, ${e(s.name)} can keep serving ${num(s.groups) ? fmt(s.groups) + ' groups' : 'the work'} without depending on outside gifts.</p>` : ''}
        <p>${signoffLine(s)}</p>${s.coachNotes ? `<h3>Coach's note</h3><p>${e(s.coachNotes)}</p>` : ''}<p class="small muted">Figures converted at ${e(s.fx)} ${e(s.currency)} = US$1. Projections are estimates checked against benchmarks.</p>`),
    ];
    const css = `@page{size:254mm 143mm;margin:0} body{background:#ccc} .slide{width:254mm;height:143mm;background:#fff;margin:8mm auto;padding:12mm 16mm;position:relative;overflow:hidden;page-break-after:always;break-after:page}
      @media print{body{background:#fff}.slide{margin:0}} .slide h1{font-size:24pt;color:#1e4d3a;border-bottom:3pt solid #f2c14e;padding-bottom:4pt;margin-bottom:8pt} .sn{position:absolute;right:16mm;top:6mm;font-size:8pt;color:#6b665c} .slabel{position:absolute;left:16mm;top:5mm;font:bold 8pt Arial,sans-serif;color:#b3261e}
      .sb{font-size:12pt} .sb.withphoto{display:grid;grid-template-columns:1fr 70mm;gap:10mm} .sb.withphoto img{width:70mm;height:85mm;object-fit:cover} .lead{font-size:15pt} .sb table{font-size:10pt} .sb table.wrap{font-size:9pt} ul{margin:0 0 8pt}`;
    return shell(s, `${s.businessName || 'Proposal'}: pitch deck`, css, slides.join(''));
  }

  // ---------- Full report ----------
  function report(s, photos) {
    const f = facts(s);
    const sc = ['expected', 'bad', 'good'].map(k => project(s, k));
    const rowsOf = (list, label) => {
      const cols = [['Sales', 'revenue'], ['Cost of sales', 'cogs'], ['Fixed costs', 'fixed'], ['Owner pay', 'ownerPay'], ['Tax', 'tax'], ['Net profit', 'net'], ['Paid to investor', 'payment'], ['Cash at end', 'cash']];
      return `<table><tr><th>${label}</th>${list.map(x => `<th>${e(x.label || 'M' + x.t)}</th>`).join('')}</tr>${cols.map(([n, k]) => `<tr><td>${n}</td>${list.map(x => `<td>${fmt(x[k])}</td>`).join('')}</tr>`).join('')}</table>`;
    };
    const tierSteps = s.tier === 'mid' || s.tier === 'scalable';
    const body = `<main class="page">
      <p class="sans muted small">INVESTMENT PROPOSAL · FULL REPORT</p><h1>${e(s.businessName)}</h1><p class="sans">${e(f.m.name)} · ${e(s.town)}, ${e(s.country)} · ${f.tier.name} tier · prepared by ${e(s.name)}</p>
      <p class="small muted">${signoffLine(s)} All amounts in ${e(s.currency)} unless shown; US$ at ${e(s.fx)} ${e(s.currency)} = US$1.</p>

      <h2>1. Summary</h2>
      <div class="kpis"><div class="kpi"><b>${usd(s, s.amountRequested)}</b><span>Investment asked (${f.dealName})</span></div><div class="kpi"><b>${f.p.breakEvenMonth ? 'Month ' + f.p.breakEvenMonth : 'Not in 3 yrs'}</b><span>Break-even</span></div><div class="kpi"><b>${usd(s, f.p.years[2].net)}</b><span>Year 3 profit</span></div><div class="kpi"><b>${f.p.investorMultiple.toFixed(2)}×</b><span>Returned to investor in 3 yrs</span></div></div>
      <p>${P(s, 'businessDesc')}</p>

      <h2>2. The builder's story</h2>${img(photos, 'photoBuilder', 'right')}${story(s, f)}
      <p>Business experience: ${fmt(s.yearsBusiness)} years; has managed up to ${fmt(s.managedWorkers)} workers; can give ${fmt(s.hoursPerWeek)} hours a week.${s.tier === 'scalable' ? ` Prior profitable business verified by coach: ${s.coachVerified ? 'yes' : 'NOT YET'}.` : ''}</p>

      <h2>3. Problem and customers</h2><p>${P(s, 'problem')}</p><p><strong>Where they buy today:</strong> ${e(T(s, 'buyNow'))}</p>
      <p><strong>Named customers:</strong> ${e(s.customer1)}; ${e(s.customer2)}; ${e(s.customer3)}.</p>

      <h2>4. The business and why it fits here</h2><p>${P(s, 'whyHere')}</p>

      <h2>5. Field evidence and competition</h2>
      <p>The builder interviewed <strong>${fmt(s.interviews)}</strong> people; <strong>${fmt(s.interviewsYes)}</strong> said they would buy (${num(s.interviews) ? pct(num(s.interviewsYes) / num(s.interviews)) : '0%'}).</p>${quotes(s)}
      <table><tr><th>Seller</th><th>Price per ${e(s.unitName)}</th></tr>${(s.competitors || []).filter(c => c.name).map(c => `<tr><td>${e(c.name)}</td><td>${money(s, c.price)}</td></tr>`).join('')}<tr><th>${e(s.businessName)}</th><th>${money(s, s.price)}</th></tr></table>

      <h2>6. Unit economics</h2>
      <table><tr><td>Price per ${e(s.unitName)}</td><td>${money(s, s.price)}</td></tr><tr><td>Cost per unit</td><td>${money(s, s.costPerUnit)}</td></tr><tr><td>Kept from each sale</td><td>${pct(f.margin)} (benchmark ${pct(f.m.margin[0])} to ${pct(f.m.margin[1])})</td></tr>
      ${(s.fixedCosts || []).filter(c => c.name).map(c => `<tr><td>Monthly: ${e(c.name)}</td><td>${money(s, c.amount)}</td></tr>`).join('')}
      ${hasTeam(s) ? `<tr><td>Monthly payroll</td><td>${money(s, payrollTotal(s))}</td></tr>` : ''}<tr><td>Owner pay per month</td><td>${money(s, s.ownerPay)}</td></tr></table>

      <h2>7. Operations${tierSteps ? ', team and controls' : ''}</h2>
      <p>Daily manager: ${e(s.dailyManager)}. Owner time: ${fmt(s.ownerHours)} hours a week.</p><p>${P(s, 'opsDesc')}</p>
      ${tierSteps ? `<table><tr><th>Role</th><th>People</th><th>Pay per month each</th></tr>${(s.team || []).filter(t => t.role).map(t => `<tr><td>${e(t.role)}</td><td>${fmt(t.count || 1)}</td><td>${money(s, t.wage)}</td></tr>`).join('')}</table>
        <h3>Hiring and training</h3><p>${P(s, 'hiring')}</p><h3>Cash and theft controls</h3><p>${P(s, 'cashControls')}</p><h3>Records</h3><p>${P(s, 'records')}</p>` : ''}
      ${s.tier === 'scalable' ? `<h3>Proven first unit</h3><p>${P(s, 'unitProof')}</p><p>Current monthly profit of the first unit: ${both(s, s.unitProfitNow)}.</p>
        <h3>Growth plan</h3><p>Units at year end: ${fmt(s.unitsY1)} / ${fmt(s.unitsY2)} / ${fmt(s.unitsY3)}.</p><p>${P(s, 'growthTriggers')}</p>
        <p>Funding is released per new unit (${both(s, f.start)} each) as each opening condition is met.</p>` : ''}

      <h2>8. Start-up costs and use of funds</h2>
      <table><tr><th>Item</th><th>${e(s.currency)}</th><th>US$</th></tr>${(s.startupItems || []).filter(i => i.name).map(i => `<tr><td>${e(i.name)}</td><td>${fmt(i.amount)}</td><td>${fmt(num(i.amount) / (num(s.fx) || 1))}</td></tr>`).join('')}
      <tr><th>Total${s.tier === 'scalable' ? ' per new unit' : ''}</th><th>${fmt(f.start)}</th><th>${fmt(f.start / (num(s.fx) || 1))}</th></tr></table>
      <p>Funded by: investor ${both(s, s.amountRequested)}; builder ${both(s, s.ownContribution)}.</p>

      <h2>9. Financial projections</h2>
      <h3>Assumptions</h3>
      <ul class="small">
        <li>Sales at full speed: slow ${fmt(s.slow)}, normal ${fmt(s.normal)}, busy ${fmt(s.busy)} ${e(s.unitName)} per ${f.m.period}${f.m.period === 'day' ? `, ${num(s.daysPerWeek) || 6} days a week` : ''} (builder's estimate, weighted 25/50/25).</li>
        <li>Ramp-up from the model library for a new ${e(f.m.name.toLowerCase())}: ${f.m.ramp.map(pct).join(', ')} of full speed in months 1 to ${f.m.ramp.length}.</li>
        <li>Slow months (sales at 75%): ${(s.slowMonths || []).map(k => MONTHS[k]).join(', ') || 'none given'}. Growth: ${pct(f.m.growth[0])} in year 2, ${pct(f.m.growth[1])} in year 3 (library benchmark).</li>
        <li>Tax on profit: ${num(s.taxRate)}%. Bad case: sales 30% lower and unit and fixed costs 15% higher, for all 3 years, with no price increase. Good case: sales 15% higher.</li>
        <li>Sources: price, costs and volumes from the builder and field work; ramp, growth and margin ranges from starter benchmarks for this business type; reviewed by the coach.</li>
      </ul>
      <h3>Three scenarios</h3>
      <table><tr><th>Scenario</th><th>Profit Y1</th><th>Profit Y2</th><th>Profit Y3</th><th>Lowest cash</th><th>Break-even</th><th>Covers gap</th></tr>
      ${sc.map(p => `<tr><td>${p.scenario}</td>${p.years.map(x => `<td>${fmt(x.net)}</td>`).join('')}<td>${fmt(p.minCash)}</td><td>${p.breakEvenMonth ? 'M' + p.breakEvenMonth : '-'}</td><td>${p.sustainMonth ? 'M' + p.sustainMonth : '-'}</td></tr>`).join('')}</table>
      <h3>Year 1 by month (expected)</h3>${rowsOf(f.p.months.slice(0, 6), 'Month')}${rowsOf(f.p.months.slice(6, 12), 'Month')}
      <h3>Years 2 and 3 by quarter (expected)</h3>${rowsOf(f.p.quarters.slice(0, 4), 'Quarter')}${rowsOf(f.p.quarters.slice(4), 'Quarter')}
      <h3>Years in total (expected)</h3>${rowsOf(f.p.years, '')}

      <h2>10. Risks and responses</h2>
      <table class="wrap"><tr><th>Risk</th><th style="text-align:left">Response</th></tr>${(s.risks || []).filter(r => r.risk).map(r => `<tr><td>${e(r.risk)}</td><td style="text-align:left">${e(r.plan)}</td></tr>`).join('')}</table>

      <h2>11. Investment terms and reporting</h2>
      <p>${dealTerms(s)}</p><p>Expected returned within 3 years: ${both(s, f.p.totalPaid)} (${f.p.investorMultiple.toFixed(2)}×)${f.p.outstanding > 1 ? `; ${both(s, f.p.outstanding)} still due after year 3` : ''}. In the bad case: ${both(s, sc[1].totalPaid)}.</p>${sc[1].years[2].net < 0 ? `<p><strong>Honest note:</strong> in the bad case the business still loses money in year 3. The builder's responses are in the risks section; the investor should weigh this before committing.</p>` : ''}
      <p><strong>Reporting:</strong> every month, on ${e(s.reportDay || 'the 5th')}, the builder sends sales, costs, profit, cash in hand, the payment made, and a photo of the record book.</p>

      ${s.includeImpact !== false ? `<h2>12. Impact</h2><p>The builder's work needs ${both(s, s.monthlyNeed)} a month. Current income is ${both(s, s.currentIncome)}. In the expected case the business brings the builder enough to close the gap from month ${f.p.sustainMonth || '(not within 3 years)'}.</p>` : ''}

      ${s.coachNotes ? `<h2>Coach's note</h2><p>${e(s.coachNotes)}</p>` : ''}
      ${['photoMarket', 'photoPrices', 'photoQuote'].some(k => photos[k]) ? `<h2>Appendix: photo evidence</h2><div class="photos">${img(photos, 'photoMarket')}${img(photos, 'photoPrices')}${img(photos, 'photoQuote')}</div>` : ''}
    </main>`;
    const css = `@page{size:A4;margin:14mm} .page{max-width:182mm;margin:0 auto;padding:8mm 0} h2{page-break-after:avoid} table{page-break-inside:avoid} .right{float:right;width:45mm;margin:0 0 6pt 10pt} .photos{display:grid;grid-template-columns:1fr 1fr;gap:8pt}`;
    return shell(s, `${s.businessName || 'Proposal'}: full report`, css, body);
  }

  return { onepager, deck, report };
})();
