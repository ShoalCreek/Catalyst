// Business model library, journey steps and question text.
// Benchmarks are STARTER ASSUMPTIONS. Replace them with local data from real businesses.

const MODELS = [
  // ---------- Low labor ----------
  {
    id: 'grain-mill', tier: 'low', name: 'Grain mill', icon: '🌾',
    unit: 'kg milled', period: 'day',
    example: 'Mama Grace runs one mill with two workers, open 6 days a week. Farmers pay per kg milled.',
    margin: [0.35, 0.6], ramp: [0.35, 0.5, 0.65, 0.8, 0.9, 1], growth: [0.08, 0.05],
    commonCosts: ['power or fuel', 'repairs', 'rent', 'worker', 'licence'],
  },
  {
    id: 'rental-rooms', tier: 'low', name: 'Rental rooms', icon: '🏠',
    unit: 'rooms rented', period: 'month',
    example: 'Peter built 6 single rooms near a college. Students pay monthly rent.',
    margin: [0.7, 0.9], ramp: [0.5, 0.65, 0.8, 0.9, 1, 1], growth: [0.05, 0.05],
    commonCosts: ['repairs', 'water', 'security', 'property tax', 'caretaker'],
  },
  {
    id: 'water-kiosk', tier: 'low', name: 'Water kiosk', icon: '💧',
    unit: 'jerricans (20 L)', period: 'day',
    example: 'Esther sells clean water by the jerrican from a kiosk next to the market.',
    margin: [0.4, 0.7], ramp: [0.4, 0.55, 0.7, 0.85, 0.95, 1], growth: [0.08, 0.05],
    commonCosts: ['water supply', 'filters', 'power', 'attendant', 'licence', 'repairs'],
  },
  // ---------- Mid labor ----------
  {
    id: 'poultry-layers', tier: 'mid', name: 'Poultry (egg layers)', icon: '🥚',
    unit: 'trays of eggs', period: 'day',
    example: 'Samuel keeps 1,000 layers with 3 workers and sells trays to shops and hotels.',
    margin: [0.15, 0.35], ramp: [0, 0, 0, 0, 0.6, 0.9], growth: [0.15, 0.1],
    commonCosts: ['feed', 'vaccines', 'workers', 'transport', 'repairs', 'licence'],
  },
  {
    id: 'bakery', tier: 'mid', name: 'Bakery', icon: '🍞',
    unit: 'loaves', period: 'day',
    example: 'Ruth bakes 400 loaves a day with 5 workers and delivers to 20 shops.',
    margin: [0.25, 0.45], ramp: [0.3, 0.45, 0.6, 0.75, 0.85, 0.95], growth: [0.15, 0.1],
    commonCosts: ['flour and ingredients', 'fuel or power', 'workers', 'rent', 'transport', 'licence', 'repairs'],
  },
  {
    id: 'tailoring', tier: 'mid', name: 'Tailoring workshop', icon: '🧵',
    unit: 'garments', period: 'day',
    example: 'Joseph runs 5 machines and makes school uniforms under contract with 3 schools.',
    margin: [0.3, 0.5], ramp: [0.3, 0.5, 0.65, 0.8, 0.9, 1], growth: [0.12, 0.1],
    commonCosts: ['fabric', 'workers', 'rent', 'power', 'machine repairs', 'licence'],
  },
  // ---------- Scalable labor ----------
  {
    id: 'branch-kiosks', tier: 'scalable', name: 'Branch kiosks (retail or mobile money)', icon: '🏪',
    unit: 'sales', period: 'day',
    example: 'Grace proved one mobile money kiosk for 2 years, then opened 4 more with trained attendants.',
    margin: [0.1, 0.25], ramp: [0.4, 0.55, 0.7, 0.85, 0.95, 1], growth: [0.1, 0.1],
    commonCosts: ['attendants', 'rent', 'float or stock', 'security', 'licence', 'supervisor'],
  },
  {
    id: 'transport-fleet', tier: 'scalable', name: 'Motorbike or delivery fleet', icon: '🏍️',
    unit: 'days of hire', period: 'day',
    example: 'David leases motorbikes to riders on hire-purchase. Each rider pays a daily amount.',
    margin: [0.5, 0.7], ramp: [0.6, 0.8, 0.9, 1, 1, 1], growth: [0.1, 0.1],
    commonCosts: ['insurance', 'repairs', 'tracking', 'licence', 'supervisor'],
  },
  {
    id: 'salon-chain', tier: 'scalable', name: 'Salon or barber chain', icon: '💈',
    unit: 'customers served', period: 'day',
    example: 'Mercy runs 3 salons with a manager in each and one training center.',
    margin: [0.4, 0.6], ramp: [0.3, 0.5, 0.65, 0.8, 0.9, 1], growth: [0.12, 0.1],
    commonCosts: ['stylists', 'rent', 'products', 'power', 'water', 'licence'],
  },
  // ---------- Any tier ----------
  {
    id: 'other', tier: 'any', name: 'My own idea', icon: '💡',
    unit: 'sales', period: 'day',
    example: 'Describe your own business. Your coach will compare it with similar businesses.',
    margin: [0.2, 0.5], ramp: [0.3, 0.45, 0.6, 0.75, 0.85, 0.95], growth: [0.1, 0.08],
    commonCosts: ['rent', 'workers', 'transport', 'repairs', 'licence'],
  },
];

const TIERS = {
  low: { name: 'Low labor', short: 'An asset does the work. 0 to 2 workers.', deal: 'Loan' },
  mid: { name: 'Mid labor', short: 'Steady daily work. 3 to 10 workers.', deal: 'Revenue share' },
  scalable: { name: 'Scalable', short: 'One proven unit copied to more places. 10+ workers.', deal: 'Revenue share or equity, in stages' },
};

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const RISK_IDEAS = ['Drought or bad harvest', 'Theft', 'I get sick', 'Power cuts', 'A new competitor', 'Machine breaks', 'Prices of supplies go up', 'Workers leave', 'Government rules change'];

// Each step: id, stage, title, q = question in en/fr/sw, example, fields, tiers (optional)
// French and Swahili text is a first draft. A native speaker must check it.
const STEPS = [
  {
    id: 'about', stage: 'Start', title: 'About you',
    q: {
      en: 'Tell us your name and where you live. You can use a short name if you want to stay private.',
      fr: 'Dites-nous votre nom et où vous habitez. Vous pouvez utiliser un nom court si vous voulez rester discret.',
      sw: 'Tuambie jina lako na unapoishi. Unaweza kutumia jina fupi kama unataka kubaki faragha.',
    },
    example: 'Joseph, Kisumu, Kenya. Money: KES. 1 US dollar = 130 KES.',
    fields: [
      { key: 'name', type: 'text', label: 'Your name (or a short name)', required: true },
      { key: 'town', type: 'text', label: 'Town or area', required: true },
      { key: 'country', type: 'text', label: 'Country', required: true },
      { key: 'currency', type: 'text', label: 'Your money (for example KES, NGN, INR, XOF)', required: true, placeholder: 'KES' },
      { key: 'fx', type: 'number', label: 'How many of your money = 1 US dollar?', required: true, help: 'Ask your coach if you are not sure.' },
      { key: 'photoBuilder', type: 'photo', label: 'A photo of you at work (optional)' },
    ],
  },
  {
    id: 'story', stage: 'Discover', title: 'Your story',
    q: {
      en: 'Tell us your story. Who do you serve? How many groups meet? Why do you want a business?',
      fr: 'Racontez votre histoire. Qui servez-vous ? Combien de groupes se réunissent ? Pourquoi voulez-vous une entreprise ?',
      sw: 'Tuambie hadithi yako. Unawahudumia nani? Vikundi vingapi vinakutana? Kwa nini unataka biashara?',
    },
    example: 'I am Joseph. I serve 14 groups in villages near Kisumu. I farm, but it is not enough to keep visiting the groups.',
    fields: [
      { key: 'story', type: 'textarea', label: 'Your story', required: true, en: true },
      { key: 'groups', type: 'number', label: 'How many groups do you serve?' },
      { key: 'people', type: 'number', label: 'About how many people are in them?' },
    ],
  },
  {
    id: 'need', stage: 'Discover', title: 'The money gap',
    q: {
      en: 'How much does your disciple making work need each month? How much do you earn now?',
      fr: "De combien votre travail de formation de disciples a-t-il besoin chaque mois ? Combien gagnez-vous aujourd'hui ?",
      sw: 'Kazi yako ya kufanya wanafunzi inahitaji pesa ngapi kila mwezi? Unapata kiasi gani sasa?',
    },
    example: 'I need 25,000 shillings a month for travel, food and phone. I earn 9,000 from farming.',
    fields: [
      { key: 'monthlyNeed', type: 'money', label: 'Money needed each month', required: true },
      { key: 'currentIncome', type: 'money', label: 'Money you earn now each month', required: true },
    ],
    after: 'gap',
  },
  {
    id: 'tier', stage: 'Discover', title: 'Your experience',
    q: {
      en: 'Tell us about your business experience. This helps us find the right size of business for you.',
      fr: "Parlez-nous de votre expérience en affaires. Cela nous aide à trouver la bonne taille d'entreprise pour vous.",
      sw: 'Tuambie kuhusu uzoefu wako wa biashara. Hii itatusaidia kupata ukubwa sahihi wa biashara kwako.',
    },
    example: 'I ran a small shop for 3 years. I never had workers. I can give 10 hours a week.',
    fields: [
      { key: 'yearsBusiness', type: 'number', label: 'Years you have run a business (0 if none)' },
      { key: 'managedWorkers', type: 'number', label: 'Most workers you have managed at one time' },
      { key: 'hoursPerWeek', type: 'number', label: 'Hours a week you can give the business' },
      { key: 'profitable12m', type: 'check', label: 'I have run a business that made a profit for 12 months or more' },
      { key: 'proofContacts', type: 'textarea', label: 'If yes: names and phone numbers of 2 or 3 regular customers or suppliers your coach can call', showIf: s => s.profitable12m },
      { key: 'photoRecords', type: 'photo', label: 'If yes: photo of your record book', showIf: s => s.profitable12m },
      { key: 'tier', type: 'tier', label: 'Business size', required: true },
      { key: 'coachVerified', type: 'check', label: 'COACH: I called the contacts and checked the records. This builder qualifies for the scalable tier.', coach: true, showIf: s => s.tier === 'scalable' },
    ],
  },
  {
    id: 'model', stage: 'Define', title: 'Pick a business',
    q: {
      en: 'Look at these businesses. Which one do people in your town pay for every week?',
      fr: 'Regardez ces entreprises. Pour laquelle les gens de votre ville paient-ils chaque semaine ?',
      sw: 'Angalia biashara hizi. Ni ipi ambayo watu wa mji wako hulipia kila wiki?',
    },
    fields: [
      { key: 'modelId', type: 'model', label: 'Business type', required: true },
      { key: 'businessName', type: 'text', label: 'Name of your business', required: true },
      { key: 'businessDesc', type: 'textarea', label: 'What will you sell, and to whom?', required: true, en: true },
      { key: 'whyHere', type: 'textarea', label: 'Why will this work in your town?', required: true, en: true },
    ],
  },
  {
    id: 'customers', stage: 'Define', title: 'Your customers',
    q: {
      en: 'Name three real people who would pay you. Where do they buy today? What problem do they have?',
      fr: "Nommez trois vraies personnes qui vous paieraient. Où achètent-elles aujourd'hui ? Quel problème ont-elles ?",
      sw: 'Taja watu watatu halisi ambao wangekulipa. Wananunua wapi leo? Wana tatizo gani?',
    },
    example: 'Mama Akinyi, a farmer. She walks 5 km to the mill in town and waits 2 hours.',
    fields: [
      { key: 'customer1', type: 'text', label: 'Customer 1', required: true },
      { key: 'customer2', type: 'text', label: 'Customer 2', required: true },
      { key: 'customer3', type: 'text', label: 'Customer 3', required: true },
      { key: 'buyNow', type: 'textarea', label: 'Where do they buy today?', required: true, en: true },
      { key: 'problem', type: 'textarea', label: 'What problem do they have?', required: true, en: true },
      { key: 'photoMarket', type: 'photo', label: 'Photo of where they buy today (optional)' },
    ],
  },
  {
    id: 'field', stage: 'Define', title: 'Field task: talk to 10 people',
    fieldTask: true,
    q: {
      en: 'This week, ask 10 people these 3 questions: 1) Do you buy this now? 2) What do you pay? 3) Would you buy from me, and why? Write what they say.',
      fr: 'Cette semaine, posez ces 3 questions à 10 personnes : 1) Achetez-vous cela maintenant ? 2) Combien payez-vous ? 3) Achèteriez-vous chez moi, et pourquoi ? Notez leurs réponses.',
      sw: 'Wiki hii, waulize watu 10 maswali haya 3: 1) Unanunua hiki sasa? 2) Unalipa kiasi gani? 3) Ungenunua kwangu, na kwa nini? Andika wanachosema.',
    },
    example: '"I would come to you because the town mill is too far. I pay 10 shillings a kilo." (Mama Akinyi)',
    fields: [
      { key: 'interviews', type: 'number', label: 'How many people did you talk to?', required: true },
      { key: 'interviewsYes', type: 'number', label: 'How many said they would buy from you?', required: true },
      { key: 'quotes', type: 'textarea', label: 'Write 3 things people said (their words)', required: true, en: true },
    ],
  },
  {
    id: 'price', stage: 'Define', title: 'Field task: prices',
    fieldTask: true,
    q: {
      en: 'What will you charge for one unit? What do others charge? Take a photo of their price board or receipt.',
      fr: "Combien allez-vous facturer pour une unité ? Combien les autres facturent-ils ? Prenez une photo de leur tableau de prix ou d'un reçu.",
      sw: 'Utatoza kiasi gani kwa kipimo kimoja? Wengine wanatoza kiasi gani? Piga picha ya ubao wao wa bei au risiti.',
    },
    example: 'Unit: 1 kg milled. Town mill: 10 shillings. Market mill: 12 shillings. My price: 10 shillings.',
    fields: [
      { key: 'unitName', type: 'text', label: 'What is one unit? (for example: 1 kg, 1 loaf, 1 room for a month)', required: true },
      { key: 'price', type: 'money', label: 'Your price for one unit', required: true },
      { key: 'competitors', type: 'list', label: 'Other sellers and their price', item: [{ key: 'name', label: 'Seller' }, { key: 'price', label: 'Price', type: 'money' }] },
      { key: 'photoPrices', type: 'photo', label: 'Photo of a price board or receipt' },
    ],
  },
  {
    id: 'costs', stage: 'Develop', title: 'Your costs',
    q: {
      en: 'Each time you sell one unit, what do you spend? What must you pay every month even if you sell nothing?',
      fr: "Chaque fois que vous vendez une unité, combien dépensez-vous ? Que devez-vous payer chaque mois même si vous ne vendez rien ?",
      sw: 'Kila unapouza kipimo kimoja, unatumia kiasi gani? Ni nini lazima ulipe kila mwezi hata usipouza kitu?',
    },
    example: 'Per kg: 2 shillings power. Every month: rent 4,000, worker 6,000, repairs 1,500.',
    fields: [
      { key: 'costPerUnit', type: 'money', label: 'Cost for each unit you sell', required: true },
      { key: 'fixedCosts', type: 'list', label: 'Monthly costs you always pay', required: true, item: [{ key: 'name', label: 'Cost' }, { key: 'amount', label: 'Per month', type: 'money' }] },
      { key: 'ownerPay', type: 'money', label: 'Pay for yourself each month from the business (0 if none)', help: 'Profit after this is what funds your disciple making work.' },
      { key: 'taxRate', type: 'number', label: 'Tax on profit, in percent (ask your coach)', placeholder: '0' },
    ],
    after: 'commonCosts',
  },
  {
    id: 'startup', stage: 'Develop', title: 'What you need to start',
    q: {
      en: 'List everything you must buy before your first sale. Write the price of each.',
      fr: 'Listez tout ce que vous devez acheter avant votre première vente. Écrivez le prix de chaque chose.',
      sw: 'Orodhesha kila kitu lazima ununue kabla ya mauzo ya kwanza. Andika bei ya kila kimoja.',
    },
    example: 'Milling machine 180,000. Building repairs 40,000. Wiring 25,000. Licence 5,000. Cash reserve for 2 months 30,000.',
    fields: [
      { key: 'startupItems', type: 'list', label: 'Things to buy before the first sale', required: true, item: [{ key: 'name', label: 'Item' }, { key: 'amount', label: 'Price', type: 'money' }] },
      { key: 'ownContribution', type: 'money', label: 'How much will you put in yourself?' },
      { key: 'photoQuote', type: 'photo', label: 'Photo of a quote from a seller' },
    ],
    after: 'startupTotal',
  },
  {
    id: 'ops', stage: 'Develop', title: 'Who runs it',
    q: {
      en: 'Who opens the business each day? How many hours a week will you give it?',
      fr: "Qui ouvre l'entreprise chaque jour ? Combien d'heures par semaine allez-vous y consacrer ?",
      sw: 'Nani atafungua biashara kila siku? Utatoa saa ngapi kwa wiki?',
    },
    example: 'My nephew runs the mill. I check the record book every Friday.',
    fields: [
      { key: 'dailyManager', type: 'text', label: 'Who runs it each day?', required: true },
      { key: 'ownerHours', type: 'number', label: 'Your hours each week', required: true },
      { key: 'opsDesc', type: 'textarea', label: 'Describe a normal day at the business', en: true },
    ],
  },
  {
    id: 'team', stage: 'Develop', title: 'Your team', tiers: ['mid', 'scalable'],
    q: {
      en: 'Who will work for you? What will each person do and earn? How will you hire and train them?',
      fr: 'Qui travaillera pour vous ? Que fera et gagnera chaque personne ? Comment allez-vous les recruter et les former ?',
      sw: 'Nani atakufanyia kazi? Kila mtu atafanya nini na atapata kiasi gani? Utawaajiri na kuwafundisha vipi?',
    },
    example: '1 manager 15,000 a month. 3 bakers 9,000 each. 1 delivery rider 8,000.',
    fields: [
      { key: 'team', type: 'list', label: 'Workers', required: true, item: [{ key: 'role', label: 'Job' }, { key: 'count', label: 'How many', type: 'number' }, { key: 'wage', label: 'Pay per month each', type: 'money' }] },
      { key: 'hiring', type: 'textarea', label: 'How will you hire and train them?', en: true },
    ],
  },
  {
    id: 'systems', stage: 'Develop', title: 'Money and records', tiers: ['mid', 'scalable'],
    q: {
      en: 'Who handles the cash each day? How will you stop theft? How will you keep records?',
      fr: "Qui gère l'argent chaque jour ? Comment allez-vous empêcher le vol ? Comment allez-vous tenir les comptes ?",
      sw: 'Nani atashughulikia pesa kila siku? Utazuia wizi vipi? Utaweka kumbukumbu vipi?',
    },
    example: 'All payments by mobile money. The manager counts stock every evening. I check the book every week.',
    fields: [
      { key: 'cashControls', type: 'textarea', label: 'Cash and theft controls', required: true, en: true },
      { key: 'records', type: 'textarea', label: 'How you keep records', required: true, en: true },
    ],
  },
  {
    id: 'unitproof', stage: 'Develop', title: 'Prove one unit', tiers: ['scalable'],
    q: {
      en: 'Tell us about the first unit you already run. What does it sell and earn each month?',
      fr: "Parlez-nous de la première unité que vous gérez déjà. Que vend-elle et combien gagne-t-elle chaque mois ?",
      sw: 'Tuambie kuhusu kitengo cha kwanza unachoendesha tayari. Kinauza nini na kinapata kiasi gani kila mwezi?',
    },
    example: 'My first kiosk has run for 2 years. It makes 40,000 shillings profit a month.',
    fields: [
      { key: 'unitProof', type: 'textarea', label: 'Your first unit today', required: true, en: true },
      { key: 'unitProfitNow', type: 'money', label: 'Profit of your first unit each month now', required: true },
    ],
  },
  {
    id: 'growth', stage: 'Develop', title: 'Growth plan', tiers: ['scalable'],
    q: {
      en: 'How many units will you run at the end of each year? What must be true before you open the next one?',
      fr: "Combien d'unités aurez-vous à la fin de chaque année ? Que faut-il avant d'ouvrir la suivante ?",
      sw: 'Utakuwa na vitengo vingapi mwisho wa kila mwaka? Nini lazima kiwe kweli kabla ya kufungua kingine?',
    },
    example: 'Year 1: 2 units. Year 2: 4. Year 3: 6. I open a new one only when the last one makes profit for 3 months.',
    fields: [
      { key: 'unitsY1', type: 'number', label: 'Units at end of year 1', required: true },
      { key: 'unitsY2', type: 'number', label: 'Units at end of year 2', required: true },
      { key: 'unitsY3', type: 'number', label: 'Units at end of year 3', required: true },
      { key: 'growthTriggers', type: 'textarea', label: 'What must be true before opening the next unit?', required: true, en: true },
    ],
  },
  {
    id: 'volume', stage: 'Develop', title: 'How much you will sell',
    q: {
      en: 'When the business is running well, how many units will you sell on a slow day, a normal day and a busy day?',
      fr: "Quand l'entreprise marchera bien, combien d'unités vendrez-vous un jour calme, un jour normal et un jour chargé ?",
      sw: 'Biashara ikienda vizuri, utauza vipimo vingapi siku ya chini, siku ya kawaida na siku yenye shughuli nyingi?',
    },
    example: 'Slow day: 60 kg. Normal day: 120 kg. Busy day (market day): 250 kg. Open 6 days a week.',
    fields: [
      { key: 'slow', type: 'number', label: 'Slow', required: true, periodLabel: true },
      { key: 'normal', type: 'number', label: 'Normal', required: true, periodLabel: true },
      { key: 'busy', type: 'number', label: 'Busy', required: true, periodLabel: true },
      { key: 'daysPerWeek', type: 'number', label: 'Days open each week', placeholder: '6', showIf: (s, m) => m.period === 'day' },
      { key: 'slowMonths', type: 'months', label: 'Tap the slow months of the year' },
    ],
    after: 'projectionPreview',
  },
  {
    id: 'risks', stage: 'Deliver', title: 'What could go wrong',
    q: {
      en: 'What could kill this business? For each one, what will you do about it?',
      fr: 'Qu’est-ce qui pourrait tuer cette entreprise ? Pour chaque risque, que ferez-vous ?',
      sw: 'Nini kinaweza kuua biashara hii? Kwa kila kimoja, utafanya nini?',
    },
    example: 'Machine breaks: I keep 15,000 for repairs and know a mechanic. Theft: mobile money only, lock at night.',
    fields: [
      { key: 'risks', type: 'list', label: 'Risks and your plan', required: true, ideas: RISK_IDEAS, item: [{ key: 'risk', label: 'Risk' }, { key: 'plan', label: 'What I will do' }] },
    ],
  },
  {
    id: 'deal', stage: 'Deliver', title: 'Sharing the harvest',
    q: {
      en: 'How do you want to share the harvest with your partner? Choose one way.',
      fr: 'Comment voulez-vous partager la récolte avec votre partenaire ? Choisissez une façon.',
      sw: 'Unataka kugawana mavuno na mshirika wako vipi? Chagua njia moja.',
    },
    fields: [
      { key: 'dealType', type: 'deal', label: 'Way of sharing', required: true },
      { key: 'amountRequested', type: 'money', label: 'Money you ask from the partner', required: true },
      { key: 'interestRate', type: 'number', label: 'Interest per year, percent', placeholder: '8', showIf: s => s.dealType === 'loan' },
      { key: 'graceMonths', type: 'number', label: 'Months before the first payment (grace)', placeholder: '6', showIf: s => s.dealType === 'loan' },
      { key: 'termMonths', type: 'number', label: 'Months to repay after the grace', placeholder: '30', showIf: s => s.dealType === 'loan' },
      { key: 'revSharePct', type: 'number', label: 'Percent of sales paid to the partner', placeholder: '6', showIf: s => s.dealType === 'revshare' },
      { key: 'rsGraceMonths', type: 'number', label: 'Months before the first payment (while the business starts)', placeholder: '0', showIf: s => s.dealType === 'revshare' },
      { key: 'capMultiple', type: 'number', label: 'Stop paying when the partner gets back this many times their money', placeholder: '1.5', showIf: s => s.dealType === 'revshare' },
      { key: 'equityPct', type: 'number', label: 'Percent of the business the partner owns', placeholder: '30', showIf: s => s.dealType === 'equity' },
      { key: 'payoutPct', type: 'number', label: 'Percent of yearly profit paid out to owners', placeholder: '50', showIf: s => s.dealType === 'equity' },
    ],
    after: 'dealPreview',
  },
  {
    id: 'reporting', stage: 'Deliver', title: 'Monthly reporting',
    q: {
      en: 'Every month you will send your partner a short report and a photo of your record book. Can you promise this?',
      fr: 'Chaque mois, vous enverrez à votre partenaire un court rapport et une photo de votre cahier de comptes. Pouvez-vous le promettre ?',
      sw: 'Kila mwezi utamtumia mshirika wako ripoti fupi na picha ya kitabu chako cha kumbukumbu. Unaweza kuahidi hili?',
    },
    fields: [
      { key: 'reportingPromise', type: 'check', label: 'Yes. I promise to send a report every month.', required: true },
      { key: 'reportDay', type: 'text', label: 'Which day of the month will you send it?', placeholder: 'The 5th' },
    ],
  },
  {
    id: 'review', stage: 'Review', title: 'Check and send to your coach',
    q: {
      en: 'Look at the checks below. Fix what you can. Then send your file to your coach.',
      fr: 'Regardez les vérifications ci-dessous. Corrigez ce que vous pouvez. Puis envoyez votre fichier à votre coach.',
      sw: 'Angalia ukaguzi hapa chini. Rekebisha unachoweza. Kisha tuma faili lako kwa kocha wako.',
    },
    fields: [],
    review: true,
  },
];

const REPORT_KPIS = ['Sales', 'Costs', 'Profit', 'Cash in hand', 'Payment to partner', 'Number of customers'];
