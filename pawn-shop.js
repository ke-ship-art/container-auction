'use strict';

const PawnShop = ((economy, empire, loans, seasons, museum) => {
  const INTERVAL = 8000;
  const MAX_PRICE = 1_000_000_000;
  const BANK_PERCENT = 70;
  const customers = [
    { name: '普通买家', mark: '常', key: 'regular', maxPatience: 4, preference: '日用品、二手家电与精品', grades: ['common', 'fine'], range: [95, 110] },
    { name: '古董收藏家', mark: '藏', key: 'collector', maxPatience: 3, preference: '拒收污损藏品，完美或极品藏品预算 150%–180%', grades: ['rare', 'legend'], range: [120, 150] },
    { name: '收废品大爷', mark: '收', key: 'recycler', maxPatience: 3, preference: '把已挂牌的废旧物品整批收走', grades: ['scrap'], range: [65, 93] },
  ];
  const themes = [
    { name: '经典光学套组', parts: [/胶片|照相机/, /胆机/, /版画|签章油画|签名油画/] },
    { name: '名车整备套组', parts: [/轮毂/, /悬架/, /碳纤维/, /仪表/] },
    { name: '金玉呈祥套组', parts: [/金(?:条|镯|饰|坠)|足金|镶金|黄金/, /翡翠|玉牌|玉石/] },
  ];

  function themedSet(listed) {
    const stock = listed.filter((item) => !item.condition.damaged && item.grade.key !== 'scrap');
    for (const theme of themes) {
      const items = [];
      for (const pattern of theme.parts) {
        const item = stock.find((item) => !items.includes(item) && pattern.test(item.name));
        if (!item) break;
        items.push(item);
      }
      if (items.length === theme.parts.length) return { name: theme.name, items };
    }
    return null;
  }

  const retailStates = ['open', 'browsing', 'accepted', 'declined', 'changed', 'walked'];
  const borrowerStates = ['open', 'declined', 'pawned', 'exposed', 'insulted', 'salvaged', 'salvage-refused', 'walked',
    'proved', 'uncorroborated', 'bought'];
  const held = (offer) => offer?.state === 'open' && Boolean(offer.inspected || ['agreed', 'bargaining'].includes(offer.counter));
  const isPaused = (shop) => held(shop.offer);

  function createBorrowers(seed, visitId = 0) {
    return { visitId, offer: null, log: [], seed: (seed ^ 0x9e3779b9) >>> 0, resolvedAt: null };
  }

  function create(now) {
    const seed = Date.now() >>> 0;
    return { visitId: 0, customerIndex: -1, nextAt: now + INTERVAL, offer: null, log: [], seed, borrowers: createBorrowers(seed) };
  }

  const validOffer = (offer, visitId, states) => offer.id === visitId && Array.isArray(offer.lines) && states.includes(offer.state);
  const validLog = (log, states) => log.filter((entry) => entry && states.includes(entry.state)).slice(0, 12);

  function restoreRetail(offer, customer, offset) {
    const { maxPatience } = customer;
    const { patience = offer.state === 'walked' ? 0 : maxPatience, counterPrices } = offer;
    if ((offer.maxPatience !== undefined && offer.maxPatience !== maxPatience)
      || !Number.isInteger(patience) || patience < 0 || patience > maxPatience
      || (offer.state === 'walked' ? patience !== 0 : patience === 0)
      || (counterPrices !== undefined && (!Array.isArray(counterPrices) || counterPrices.length !== offer.lines.length
        || counterPrices.some((price, index) => {
          const ask = offer.lines[index]?.ask;
          return !Number.isSafeInteger(price) || !Number.isSafeInteger(ask) || price < 1 || price > ask;
        })))) return null;
    return { ...offer, customer, maxPatience, patience, expiresAt: offer.expiresAt + offset };
  }

  function restore(saved, offset, completed = 0) {
    if (!saved || !Number.isInteger(saved.visitId) || saved.visitId < 0 || !Number.isInteger(saved.customerIndex)
      || saved.customerIndex < -1 || saved.customerIndex >= customers.length
      || !Number.isFinite(saved.nextAt) || !Number.isInteger(saved.seed) || !Array.isArray(saved.log)) return null;
    const { offer } = saved;
    const legacyBorrower = offer?.kind === 'pledge' ? offer : null;
    const retail = legacyBorrower ? null : offer;
    if (retail && (!validOffer(retail, saved.visitId, retailStates) || !Number.isFinite(retail.expiresAt) || !customers[saved.customerIndex])) return null;
    const restoredRetail = retail ? restoreRetail(retail, customers[saved.customerIndex], offset) : null;
    if (retail && !restoredRetail) return null;

    const borrowers = saved.borrowers ?? createBorrowers(saved.seed, saved.visitId);
    const application = borrowers.offer ?? legacyBorrower;
    if (!Number.isInteger(borrowers.visitId) || !Number.isInteger(borrowers.seed) || !Array.isArray(borrowers.log)
      || (application && (application.kind !== 'pledge' || !validOffer(application, borrowers.visitId, borrowerStates)))) return null;
    const restoredApplication = application ? loans.restore(application) : null;
    if (application && !restoredApplication) return null;

    return {
      ...saved,
      nextAt: saved.nextAt + offset,
      offer: restoredRetail,
      log: validLog(saved.log.filter((entry) => entry && !loans.isBorrower(entry.name)), [...retailStates, 'negotiated', 'agreed', 'bargaining']),
      borrowers: { ...borrowers, offer: restoredApplication,
        resolvedAt: borrowers.resolvedAt ?? (legacyBorrower && legacyBorrower.state !== 'open' ? completed : null),
        log: validLog(saved.borrowers ? borrowers.log : saved.log.filter((entry) => entry && loans.isBorrower(entry.name)), [...borrowerStates, 'pledge']),
      },
    };
  }

  const capacity = (run) => run.peakWorth >= 9000 ? 8 : run.peakWorth >= 2400 ? 6 : 4;
  const worth = (run) => economy.prestigeWorth(run) + economy.inventoryWorth(run) + economy.pledgedWorth(run);

  function log(shop, offer, state) {
    shop.log.unshift({ name: offer.customer.name, kind: offer.kind, state, count: offer.lines.length, amount: offer.amount });
    shop.log.length = Math.min(12, shop.log.length);
  }

  function random(shop) {
    shop.seed = (Math.imul(shop.seed, 1664525) + 1013904223) >>> 0;
    return shop.seed / 4294967296;
  }

  function visit(run, shop, now, rng = () => random(shop)) {
    if (isPaused(shop)) return null;
    const market = seasons.at(run);
    const listed = run.inventory.filter((item) => !item.forged && item.listing && item.id !== run.repair?.itemId);
    const bundle = themedSet(listed);
    const matching = customers.map((customer) => listed.filter((item) => customer.grades.includes(item.grade.key)
      && (customer.key !== 'collector' || !item.condition.damaged)));
    let next = (shop.customerIndex + 1) % customers.length;
    const available = (index) => matching[index].length || (bundle && customers[index].key === 'collector');
    if (customers.some((_, index) => available(index))) {
      while (!available(next)) next = (next + 1) % customers.length;
    }
    const customer = customers[next];
    const eligible = matching[next];
    const set = customer.key === 'collector' ? bundle : null;
    const batch = set ? set.items : customer.key === 'recycler' || !eligible.length ? eligible : [eligible[Math.floor(rng() * eligible.length)]];
    const lines = batch.map((item) => {
      const premium = customer.key === 'collector' && ['perfect', 'pristine'].includes(item.condition.key);
      const [min, max] = premium ? [150, 180] : customer.range;
      const percent = min + Math.floor(rng() * (max - min + 1));
      const bonus = seasons.isCultural(item) ? market.cultureBudget ?? 1 : 1;
      const budget = Math.max(1, Math.round(item.value * percent * bonus * museum.demand(run, item) * (set ? 1.30 : 1) / 100));
      const ask = item.listing.price;
      const openingBudget = ask > item.value ? Math.max(1, Math.floor(budget * .96)) : budget;
      return { id: item.id, name: item.name, ask, budget, amount: Math.min(set ? Math.round(ask * 1.25) : ask, openingBudget) };
    });
    const offer = { id: ++shop.visitId, customer, lines, amount: lines.reduce((sum, line) => sum + line.amount, 0),
      maxPatience: customer.maxPatience, patience: customer.maxPatience, expiresAt: now + INTERVAL, state: lines.length ? 'open' : 'browsing' };
    if (set) offer.bundle = set.name;
    shop.customerIndex = next;
    shop.nextAt = offer.expiresAt;
    shop.offer = offer;
    log(shop, offer, offer.state);
    return offer;
  }

  function advance(run, shop, now) {
    return now >= shop.nextAt && Boolean(visit(run, shop, now));
  }

  function advanceBorrower(run, shop, rng = () => random(shop.borrowers)) {
    const desk = shop.borrowers;
    const market = seasons.at(run);
    const interval = (market.borrowerInterval ?? 2) * (loans.reputationRounds(run) > 0 ? 2 : 1);
    const completed = loans.state(run).completed;
    if (desk.offer?.state === 'open' || (desk.resolvedAt !== null && completed - desk.resolvedAt < interval)) return null;
    const offer = loans.propose(++desk.visitId, rng, market);
    desk.offer = offer;
    log(desk, offer, 'pledge');
    return offer;
  }

  function closeOffer(shop, offer, state, now) {
    if (held(offer)) {
      offer.expiresAt = now + INTERVAL;
      shop.nextAt = offer.expiresAt;
    }
    offer.state = state;
    log(shop, offer, state);
  }

  function invalidate(shop, itemId, now = performance.now()) {
    const offer = shop.offer;
    if (offer?.state !== 'open' || !offer.lines.some(({ id }) => id === itemId)) return;
    closeOffer(shop, offer, 'changed', now);
  }

  function setListing(run, shop, itemId, price, now) {
    const item = run.inventory.find(({ id }) => id === itemId);
    if (!item || item.forged || item.id === run.repair?.itemId || !Number.isSafeInteger(price) || price < 1 || price > MAX_PRICE) return false;
    if (item.listing?.price === price) return true;
    const used = new Set(run.inventory.flatMap(({ listing }) => listing ? [listing.slot] : []));
    const slot = item.listing?.slot ?? Array.from({ length: capacity(run) }, (_, index) => index).find((index) => !used.has(index));
    if (slot === undefined) return false;
    const offer = activeOffer(shop, shop.offer?.id, now);
    const negotiation = (offer?.inspected || offer?.counter === 'bargaining')
      && offer.lines.some((line) => line.id === itemId) && itemsForOffer(run, offer).every(Boolean);
    if (!negotiation) invalidate(shop, itemId, now);
    item.listing = { slot, price };
    if (negotiation) priceOffer(run, offer);
    if (!shop.welcomedFirstListing && used.size === 0) {
      shop.welcomedFirstListing = true;
      visit(run, shop, now);
    }
    return true;
  }

  function unlist(run, shop, itemId, now) {
    const item = run.inventory.find(({ id }) => id === itemId);
    if (!item?.listing || item.id === run.repair?.itemId) return false;
    invalidate(shop, itemId, now);
    item.listing = null;
    return true;
  }

  function openOffer(shop, id, now) {
    const offer = shop.offer;
    return offer && offer.id === id && offer.state === 'open' && (held(offer) || now < offer.expiresAt) ? offer : null;
  }

  function activeOffer(shop, id, now) {
    const offer = openOffer(shop, id, now);
    return offer?.kind === 'pledge' ? null : offer;
  }

  function actOnPledge(run, shop, id, action, reserved = 0, detail) {
    const desk = shop.borrowers;
    const offer = desk.offer;
    if (!offer || offer.id !== id || offer.state !== 'open') return false;
    let state;
    if (action === 'inspect') {
      if (!offer.inspected) {
        offer.inspected = true;
        return true;
      }
      if (--offer.patience > 0) return true;
      state = 'walked';
    }
    if (action === 'issue' && loans.issue(run, offer, reserved)) state = 'pawned';
    if (action === 'expose') state = loans.accuse(run, offer);
    if (action === 'cite') state = loans.cite(run, offer, detail);
    if (action === 'buyout') state = loans.buyout(run, offer, reserved);
    if (action === 'scan') {
      const result = loans.scan(offer, detail?.x, detail?.grazing);
      if (!result || !result.walked) return Boolean(result);
      state = 'walked';
    }
    if (action === 'salvage') state = loans.buyScrap(run, offer, reserved);
    if (action === 'decline') state = 'declined';
    if (!state) return false;
    offer.state = state;
    desk.resolvedAt = loans.state(run).completed;
    log(desk, offer, state);
    return true;
  }

  function itemsForOffer(run, offer) {
    return offer.lines.map((line) => run.inventory.find((item) => item.id === line.id && !item.forged
      && item.id !== run.repair?.itemId && item.listing?.price === line.ask));
  }

  function priceOffer(run, offer) {
    delete offer.counterPrices;
    if (offer.counter === 'agreed') offer.counter = 'bargaining';
    for (const line of offer.lines) {
      line.ask = run.inventory.find((item) => item.id === line.id).listing.price;
      line.amount = Math.min(offer.bundle ? Math.round(line.ask * 1.25) : line.ask, line.budget);
    }
    offer.amount = offer.lines.reduce((sum, line) => sum + line.amount, 0);
  }

  function inspect(run, shop, id, now) {
    const offer = activeOffer(shop, id, now);
    if (!offer || offer.inspected || itemsForOffer(run, offer).some((item) => !item)) return false;
    offer.inspected = true;
    return true;
  }

  function matchLimits(run, shop, id, now) {
    const offer = activeOffer(shop, id, now);
    if (!offer?.inspected) return false;
    const items = itemsForOffer(run, offer);
    if (items.some((item) => !item)) return false;
    if (offer.lines.every((line) => line.ask === line.budget)) return false;
    items.forEach((item, index) => { item.listing.price = Math.min(MAX_PRICE, offer.lines[index].budget); });
    priceOffer(run, offer);
    log(shop, offer, 'negotiated');
    return true;
  }

  function counter(run, shop, id, strategy, now) {
    const offer = activeOffer(shop, id, now);
    if (!offer || offer.counter === 'agreed' || !['discount', 'firm'].includes(strategy)
      || !offer.lines.some((line) => line.amount < line.ask)
      || itemsForOffer(run, offer).some((item) => !item)) return null;
    const firm = strategy === 'firm';
    const amounts = offer.lines.map((line, index) => {
      const ask = offer.counterPrices?.[index] ?? line.ask;
      return firm ? ask : Math.max(line.amount, Math.ceil(ask * .9));
    });
    offer.counterPrices = amounts;
    const overBudget = offer.lines.some((line, index) => amounts[index] > line.budget);
    if (!overBudget) {
      amounts.forEach((amount, index) => { offer.lines[index].amount = amount; });
      offer.amount = amounts.reduce((total, amount) => total + amount, 0);
      offer.counter = 'agreed';
      log(shop, offer, 'agreed');
      return offer.counter;
    }

    // An inflexible ask far outside the budget exhausts the visit. A discount always gives one more chance if patience remains.
    const excessive = firm && offer.lines.some((line, index) => amounts[index] * 100 > line.budget * 115);
    const cost = excessive ? offer.patience : firm ? 2 : 1;
    offer.patience = Math.max(0, offer.patience - cost);
    if (offer.patience === 0) {
      closeOffer(shop, offer, 'walked', now);
      shop.nextAt = offer.expiresAt = now + INTERVAL;
      offer.counter = 'walked';
    } else {
      for (const line of offer.lines) {
        line.amount = Math.min(line.ask, line.amount + Math.ceil((line.budget - line.amount) / 2));
      }
      offer.amount = offer.lines.reduce((total, line) => total + line.amount, 0);
      offer.counter = 'bargaining';
      log(shop, offer, 'bargaining');
    }
    return offer.counter;
  }

  function decline(shop, id, now) {
    const offer = openOffer(shop, id, now);
    if (!offer) return false;
    closeOffer(shop, offer, 'declined', now);
    return true;
  }

  function sell(run, sales, label) {
    const items = sales.map(({ item }) => item);
    const amount = sales.reduce((sum, sale) => sum + sale.amount, 0);
    const sold = new Set(items.map(({ id }) => id));
    const profit = amount - items.reduce((sum, item) => sum + economy.invested(item), 0);
    const source = items.length === 1 ? { lot: items[0].lot, venue: items[0].venue } : { lot: 0, venue: '典当行' };
    run.inventory = run.inventory.filter(({ id }) => !sold.has(id));
    economy.post(run, source, label, amount, profit);
    empire.recordSales(run, sales);
    return { count: items.length, amount, profit };
  }

  function accept(run, shop, id, now) {
    const offer = activeOffer(shop, id, now);
    if (!offer) return null;
    const items = itemsForOffer(run, offer);
    if (items.some((item) => !item)) return null;
    closeOffer(shop, offer, 'accepted', now);
    const label = offer.bundle ? `套组成交 · ${offer.bundle}` : items.length === 1 ? `顾客卖出 · ${items[0].name}` : `废旧打包 · ${items.length} 件`;
    return sell(run, items.map((item, index) => ({ item, amount: offer.lines[index].amount })), label);
  }

  function bankQuote(run) {
    if (economy.canBook(run, 0) || run.repair) return null;
    const items = run.inventory.filter((item) => !item.forged);
    if (!items.length) return null;
    return { count: items.length, amount: Math.floor(items.reduce((total, item) => total + item.value, 0) * BANK_PERCENT / 100) };
  }

  function scrapQuote(run, round, itemId) {
    if (round.leader !== economy.YOU || !['reveal', 'done'].includes(round.phase) || round.number !== run.lotNumber) return null;
    const item = run.inventory.find(({ id }) => id === itemId);
    if (!item || item.grade.key !== 'scrap' || item.forged || item.listing || run.repair?.itemId === itemId || item.lot !== round.number) return null;
    const revealed = [...round.revealed].some((index) => itemId === String(round.number) + '-' + (index + 1)
      && !round.items[index]?.contraband && round.items[index]?.grade.key === 'scrap');
    return revealed ? { item, amount: Math.floor(item.value * 75 / 100) } : null;
  }

  function salvageScrap(run, shop, itemId, round, now) {
    const quote = scrapQuote(run, round, itemId);
    if (!quote) return null;
    invalidate(shop, itemId, now);
    return sell(run, [quote], '现场废品回收');
  }

  function bankSale(run, shop, now) {
    const quote = bankQuote(run);
    if (!quote) return null;
    const items = run.inventory.filter((item) => !item.forged);
    for (const item of items) invalidate(shop, item.id, now);
    log(shop, { customer: { name: '银行急售' }, lines: items, amount: quote.amount }, 'accepted');
    let carry = 0;
    const sales = items.map((item) => {
      const total = item.value * BANK_PERCENT + carry;
      carry = total % 100;
      return { item, amount: Math.floor(total / 100) };
    });
    return sell(run, sales, `银行急售 · ${quote.count} 件`);
  }

  return { MAX_PRICE, create, restore, capacity, worth, visit, advance, advanceBorrower, isPaused, setListing, unlist, decline, accept, actOnPledge,
    bankQuote, bankSale, scrapQuote, salvageScrap, invalidate, inspect, matchLimits, counter };
})(typeof module !== 'undefined' && module.exports ? require('./auction.js') : Auction,
  typeof module !== 'undefined' && module.exports ? require('./empire.js') : Empire,
  typeof module !== 'undefined' && module.exports ? require('./pawn-loans.js') : PawnLoans,
  typeof module !== 'undefined' && module.exports ? require('./market-seasons.js') : MarketSeasons,
  typeof module !== 'undefined' && module.exports ? require('./museum.js') : Museum);

if (typeof module !== 'undefined' && module.exports) module.exports = PawnShop;
