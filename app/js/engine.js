// Projections engine and coach checks. Pure functions, no DOM.

const num = v => {
  const n = parseFloat(String(v ?? '').replace(/,/g, ''));
  return Number.isFinite(n) ? n : 0;
};
const sumList = (list, key) => (list || []).reduce((t, r) => t + num(r[key]), 0);

function modelOf(s) {
  return MODELS.find(m => m.id === s.modelId) || MODELS.find(m => m.id === 'other');
}

function startupTotal(s) { return sumList(s.startupItems, 'amount'); }
// A cash reserve in the start-up list is money kept, not money spent.
const isReserve = item => /reserve|working capital/i.test(item.name || '');
function startupSpend(s) { return sumList((s.startupItems || []).filter(i => !isReserve(i)), 'amount'); }
function payrollTotal(s) { return (s.team || []).reduce((t, r) => t + num(r.count || 1) * num(r.wage), 0); }
function fixedTotal(s) { return sumList(s.fixedCosts, 'amount'); }
function gap(s) { return Math.max(0, num(s.monthlyNeed) - num(s.currentIncome)); }

function hasTeam(s) { return s.tier === 'mid' || s.tier === 'scalable'; }

// Units sold per month at full speed, before season, ramp and growth.
function fullMonthlyUnits(s, m) {
  const avg = 0.25 * num(s.slow) + 0.5 * num(s.normal) + 0.25 * num(s.busy);
  if (m.period === 'month') return avg;
  const days = num(s.daysPerWeek) || 6;
  return avg * days * 4.33;
}

// Months (1..36) when each unit opens. Unit 0 is month 1.
function unitOpenings(s) {
  if (s.tier !== 'scalable') return [{ month: 1, existing: false }];
  const opens = [{ month: 1, existing: true }]; // the proven unit already runs
  const targets = [num(s.unitsY1) || 1, num(s.unitsY2) || num(s.unitsY1) || 1, num(s.unitsY3) || num(s.unitsY2) || 1];
  let count = 1;
  targets.forEach((target, y) => {
    const add = Math.max(0, Math.round(target) - count);
    for (let k = 0; k < add; k++) {
      const month = y * 12 + 1 + Math.min(11, Math.floor((k * 12) / Math.max(1, add)));
      opens.push({ month, existing: false });
    }
    count = Math.max(count, Math.round(target));
  });
  return opens;
}

const SCENARIOS = {
  expected: { name: 'Expected', volume: 1, unitCost: 1, fixed: 1 },
  bad: { name: 'Bad case', volume: 0.7, unitCost: 1.15, fixed: 1.15 },
  good: { name: 'Good year', volume: 1.15, unitCost: 1, fixed: 1 },
};

function project(s, scenarioKey = 'expected') {
  const sc = SCENARIOS[scenarioKey];
  const m = modelOf(s);
  const price = num(s.price);
  const unitCost = num(s.costPerUnit) * sc.unitCost;
  const fixedPerUnit = (fixedTotal(s) + (hasTeam(s) ? payrollTotal(s) : 0)) * sc.fixed;
  const ownerPay = num(s.ownerPay);
  const tax = num(s.taxRate) / 100;
  const full = fullMonthlyUnits(s, m) * sc.volume;
  const slowMonths = s.slowMonths || [];
  const g1 = s.growthY2 !== undefined && s.growthY2 !== '' ? num(s.growthY2) / 100 : m.growth[0];
  const g2 = s.growthY3 !== undefined && s.growthY3 !== '' ? num(s.growthY3) / 100 : m.growth[1];
  const openings = unitOpenings(s);
  const perUnitStartup = startupTotal(s);
  const amount = num(s.amountRequested);
  const startMonth = new Date().getMonth(); // calendar month for seasons

  let cash = amount + num(s.ownContribution);
  if (s.tier !== 'scalable') cash -= startupSpend(s);
  const openingCash = cash;

  // deal state
  const deal = s.dealType;
  const r = num(s.interestRate || 8) / 100 / 12;
  const grace = s.graceMonths === undefined || s.graceMonths === '' ? 6 : num(s.graceMonths);
  const term = num(s.termMonths) || 30;
  const amort = deal === 'loan' && amount > 0 ? (r > 0 ? amount * r / (1 - Math.pow(1 + r, -term)) : amount / term) : 0;
  let balance = deal === 'loan' ? amount : 0;
  const rsPct = num(s.revSharePct || 6) / 100;
  const cap = amount * (num(s.capMultiple) || 1.5);
  let rsPaid = 0;
  const rsGrace = num(s.rsGraceMonths);
  const eqPct = num(s.equityPct || 30) / 100;
  const payout = num(s.payoutPct || 50) / 100;
  let yearProfit = 0;

  const months = [];
  for (let t = 1; t <= 36; t++) {
    const year = Math.ceil(t / 12);
    const growth = year === 1 ? 1 : year === 2 ? 1 + g1 : (1 + g1) * (1 + g2);
    const cal = (startMonth + t - 1) % 12;
    const season = slowMonths.includes(cal) ? 0.75 : 1;
    let units = 0, activeUnits = 0, unitSpend = 0;
    openings.forEach(o => {
      if (t < o.month) return;
      if (t === o.month && !o.existing && s.tier === 'scalable') unitSpend += perUnitStartup;
      const age = t - o.month;
      const ramp = o.existing ? 1 : (age < m.ramp.length ? m.ramp[age] : 1);
      units += full * season * ramp * growth;
      activeUnits++;
    });
    const revenue = units * price;
    const cogs = units * unitCost;
    const fixed = fixedPerUnit * activeUnits;
    const operating = revenue - cogs - fixed - ownerPay;
    const taxAmt = operating > 0 ? operating * tax : 0;
    const net = operating - taxAmt;

    let payment = 0;
    if (deal === 'loan' && balance > 0.5) {
      const interest = balance * r;
      if (t <= grace) payment = interest;
      else {
        payment = Math.min(amort, balance + interest);
        balance = balance + interest - payment;
      }
    } else if (deal === 'revshare' && rsPaid < cap && t > rsGrace) {
      payment = Math.min(revenue * rsPct, cap - rsPaid);
      rsPaid += payment;
    } else if (deal === 'equity') {
      yearProfit += net;
      if (t % 12 === 0) {
        payment = Math.max(0, yearProfit) * payout * eqPct;
        yearProfit = 0;
      }
    }
    cash += net - payment - unitSpend;
    months.push({ t, year, units, activeUnits, revenue, cogs, fixed, ownerPay, operating, tax: taxAmt, net, payment, startupSpend: unitSpend, cash, toBuilder: ownerPay + Math.max(0, net - payment) });
  }

  const sumBy = (rows, k) => rows.reduce((a, x) => a + x[k], 0);
  const keys = ['units', 'revenue', 'cogs', 'fixed', 'ownerPay', 'operating', 'tax', 'net', 'payment', 'startupSpend'];
  const years = [1, 2, 3].map(y => {
    const rows = months.filter(x => x.year === y);
    const o = { label: `Year ${y}` };
    keys.forEach(k => (o[k] = sumBy(rows, k)));
    o.cash = rows[rows.length - 1].cash;
    o.activeUnits = rows[rows.length - 1].activeUnits;
    return o;
  });
  const quarters = [];
  for (let q = 4; q < 12; q++) {
    const rows = months.slice(q * 3, q * 3 + 3);
    const o = { label: `Y${Math.floor(q / 4) + 1} Q${(q % 4) + 1}` };
    keys.forEach(k => (o[k] = sumBy(rows, k)));
    o.cash = rows[2].cash;
    quarters.push(o);
  }
  const first = (fn) => { const x = months.find(fn); return x ? x.t : null; };
  const g = gap(s);
  const totalPaid = sumBy(months, 'payment');
  let outstanding = 0;
  if (deal === 'loan') outstanding = balance;
  if (deal === 'revshare') outstanding = Math.max(0, cap - rsPaid);

  return {
    scenario: sc.name, months, years, quarters, openingCash,
    breakEvenMonth: (() => { let lastNeg = 0; months.forEach(x => { if (x.net - x.payment < 0) lastNeg = x.t; }); return lastNeg >= 36 ? null : lastNeg + 1; })(),
    // first month from which the builder's income from the business stays at or above the gap
    sustainMonth: g > 0 ? (() => { let lastBelow = 0; months.forEach(x => { if (x.toBuilder < g) lastBelow = x.t; }); return lastBelow >= 36 ? null : lastBelow + 1; })() : 1,
    minCash: Math.min(openingCash, ...months.map(x => x.cash)),
    totalPaid, outstanding,
    investorMultiple: amount > 0 ? totalPaid / amount : 0,
    full, openings,
  };
}

// ---------- Coach checks ----------
// level: 'block' = must fix before coach sign-off, 'warn' = coach must look, 'ok' = good
function runChecks(s) {
  const out = [];
  const add = (level, step, msg) => out.push({ level, step, msg });
  const m = modelOf(s);

  // required fields on visible steps
  visibleSteps(s).forEach(st => {
    st.fields.forEach(f => {
      if (!f.required || f.coach) return;
      if (f.showIf && !f.showIf(s, m)) return;
      const v = s[f.key];
      const empty = v === undefined || v === '' || v === false || (Array.isArray(v) && v.filter(r => Object.values(r).some(x => x !== '' && x !== undefined)).length === 0);
      if (empty) add('block', st.id, `Missing: ${st.title} > ${f.label}`);
    });
  });

  // tier gate
  if (s.tier === 'scalable') {
    if (!s.profitable12m) add('block', 'tier', 'Scalable tier needs a business you have run with profit for 12 months or more. Choose low or mid tier, or add your proof.');
    else if (!s.coachVerified) add('block', 'tier', 'Scalable tier: the coach must call your contacts and check your records before sign-off.');
  }
  if (s.tier && m.tier !== 'any' && m.tier !== s.tier) add('warn', 'model', `${m.name} is a ${TIERS[m.tier].name.toLowerCase()} business, but you chose the ${TIERS[s.tier].name.toLowerCase()} tier.`);

  // field evidence
  const iv = num(s.interviews), yes = num(s.interviewsYes);
  if (iv < 10) add('block', 'field', `Talk to at least 10 people before projecting sales. So far: ${iv}.`);
  else if (yes / iv < 0.3) add('warn', 'field', `Only ${yes} of ${iv} people said they would buy. Is the idea strong enough?`);
  else add('ok', 'field', `${yes} of ${iv} people said they would buy from you.`);
  if (yes > iv) add('block', 'field', 'More people said yes than you talked to. Check the numbers.');

  // price and margin
  const price = num(s.price), uc = num(s.costPerUnit);
  if (price > 0) {
    const margin = (price - uc) / price;
    if (margin <= 0) add('block', 'costs', 'Each unit costs more than you sell it for. You lose money on every sale.');
    else if (margin > m.margin[1] + 0.1) add('warn', 'costs', `You keep ${Math.round(margin * 100)} of every 100 you take in. Similar businesses keep ${Math.round(m.margin[0] * 100)} to ${Math.round(m.margin[1] * 100)}. Did you miss a cost?`);
    else if (margin < m.margin[0] - 0.1) add('warn', 'costs', `You keep only ${Math.round(margin * 100)} of every 100. Similar businesses keep ${Math.round(m.margin[0] * 100)} to ${Math.round(m.margin[1] * 100)}. Can you raise the price or lower costs?`);
    else add('ok', 'costs', `Your margin (${Math.round(margin * 100)} of every 100) is in the normal range for this business.`);
  }
  const comp = (s.competitors || []).map(c => num(c.price)).filter(x => x > 0);
  if (comp.length) {
    const avg = comp.reduce((a, b) => a + b, 0) / comp.length;
    if (price > avg * 1.3) add('warn', 'price', `Your price is more than 30% above other sellers (average ${fmt(avg)}). Why will people pay more?`);
  } else add('warn', 'price', 'No other sellers listed. Investors want to see the competition.');

  // common costs
  const names = (s.fixedCosts || []).map(c => String(c.name || '').toLowerCase()).join(' ') + ' ' + (s.team || []).map(t => String(t.role || '').toLowerCase()).join(' ');
  const SAME = { transport: ['fuel', 'motorbike', 'delivery', 'vehicle'], power: ['electric', 'gas', 'fuel'], 'machine repairs': ['repair'], 'property tax': ['rates'] };
  const staffWords = /worker|attendant|stylist|caretaker|supervisor/;
  const missing = m.commonCosts.filter(c => {
    if (staffWords.test(c) && (s.team || []).some(t => t.role)) return false;
    const words = c.split(/ or | and /).map(w => w.split(' ')[0]).concat(SAME[c] || []);
    return !words.some(w => names.includes(w));
  });
  if (missing.length) add('warn', 'costs', `Businesses like this usually pay for: ${missing.join(', ')}. Check each one is counted, either in your cost per unit or in your monthly costs.`);
  if (!num(s.ownerPay) && hasTeam(s)) add('warn', 'costs', 'No pay for yourself. Who pays you for the hours you give?');

  // startup and ask
  const st = startupTotal(s), ask = num(s.amountRequested), own = num(s.ownContribution);
  if (s.tier !== 'scalable' && st > 0 && ask + own < st) add('block', 'deal', `You need ${fmt(st)} to start but ask for ${fmt(ask)} and put in ${fmt(own)}. The numbers must cover the start-up costs.`);
  if (st > 0 && !(s.startupItems || []).some(i => /reserve|cash|working/i.test(i.name || ''))) add('warn', 'startup', 'No cash reserve in the start-up list. Most new businesses need 2 to 3 months of costs in reserve.');
  if (own === 0) add('warn', 'startup', 'You put in nothing yourself. Investors like to see the builder take some risk, even a small amount.');

  // team and owner time
  if (s.tier === 'mid' && (s.team || []).length === 0) add('block', 'team', 'Mid tier needs a team plan.');
  if (num(s.ownerHours) > num(s.hoursPerWeek) && num(s.hoursPerWeek) > 0) add('warn', 'ops', `The business needs ${s.ownerHours} hours a week from you, but you said you can give ${s.hoursPerWeek}.`);
  if (num(s.ownerHours) > 25) add('warn', 'ops', 'The business takes more than 25 hours a week of your time. Will disciple making still have room?');

  // projections
  if (price > 0 && num(s.normal) > 0) {
    const e = project(s, 'expected'), b = project(s, 'bad');
    if (!e.sustainMonth) add('warn', 'volume', `In 3 years the business never reaches your monthly gap of ${fmt(gap(s))}. Consider a different model or a smaller gap.`);
    else add('ok', 'volume', `The business covers your monthly gap every month from month ${e.sustainMonth}.`);
    if (e.minCash < 0) add('block', 'volume', `Cash runs out (lowest point ${fmt(e.minCash)}). Ask for more, put in more, or lower costs.`);
    if (b.minCash < 0) add('warn', 'volume', `In the bad case (sales 30% lower, costs 15% higher) cash goes down to ${fmt(b.minCash)}. Plan a reserve and a price response.`);
    if (s.dealType === 'loan' && e.years[1].payment > Math.max(0, e.years[1].net) * 0.6) add('warn', 'deal', 'Loan payments take more than 60% of profit in year 2. The loan may be too big or too fast.');
    if (num(s.busy) < num(s.normal) || num(s.normal) < num(s.slow)) add('warn', 'volume', 'Slow day should be less than normal, and normal less than busy.');
  }

  // risks and reporting
  const risks = (s.risks || []).filter(r => r.risk);
  if (risks.length < 3) add('warn', 'risks', 'List at least 3 risks. Investors trust builders who see danger clearly.');
  if (risks.some(r => !r.plan)) add('warn', 'risks', 'Every risk needs a plan.');
  if (s.dealType === 'equity' && s.tier !== 'scalable') add('warn', 'deal', 'Equity is hard to exit for a small business. Consider a loan or revenue share.');
  if (!s.reportingPromise) add('block', 'reporting', 'Monthly reporting is required.');

  return out;
}

function visibleSteps(s) {
  return STEPS.filter(st => !st.tiers || st.tiers.includes(s.tier));
}

function fmt(n, cur) {
  const v = Math.round(num(n));
  return (cur ? cur + ' ' : '') + v.toLocaleString('en-US');
}
