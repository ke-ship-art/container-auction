'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');
const Auction = require('./auction.js');
const AuctionCatalog = require('./auction-catalog.js');
const BlackConsignment = require('./black-consignment.js');
const MarketSeasons = require('./market-seasons.js');
const MarineCargo = require('./marine-cargo.js');
const Empire = require('./empire.js');
const Museum = require('./museum.js');
const PawnLoans = require('./pawn-loans.js');
const PawnShop = require('./pawn-shop.js');
const ProTools = require('./pro-tools.js');
const Workshop = require('./workshop.js');
const CollectibleArt = require('./collectible-art.js');
const CargoWorkbench = require('./cargo-workbench.js');

const copy = (value) => JSON.parse(JSON.stringify(value));
const middle = () => .5;
const complete = (run, number) => PawnLoans.settleRound(run, { number, phase: 'done' });

function liveAuction(run = Auction.createRun('rival-regression')) {
  const round = Auction.createRound(run, 0, middle);
  assert.equal(Auction.enter(run, round, 0, middle), true);
  for (const rival of round.ai) rival.ceiling = 600;
  return { run, round };
}

test('real rival bids, price exits and tell changes follow the auction state', () => {
  const { run, round } = liveAuction();
  const [shen, fang, xu] = round.ai;
  assert.equal(Auction.rivalMood(round, xu, 2000), 'lurking');
  shen.ceiling = round.price - 1;
  fang.nextAt = 3000;
  assert.equal(Auction.advance(run, round, 3000, () => 0), true);
  const [exit, bid] = round.events.slice(-2);
  assert.deepEqual(exit, { type: 'pass', actor: 'shen', cue: 'price-pass', time: 3000 });
  assert.equal(bid.actor, 'fang');
  assert.equal(bid.cue, 'aggressive');
  assert.equal(bid.amount, round.startPrice + round.venue.step);
  assert.equal(Auction.rivalMood(round, fang, 3000), 'bluffing');
  assert.equal(Auction.rivalMood(round, shen, 3000), 'passed');
  fang.ceiling = round.price + 1;
  assert.equal(Auction.rivalMood(round, fang, 3100), 'hesitating');
});

test('Xu waits for the closing window and valid extensions report the real added time and cap', () => {
  const { run, round } = liveAuction();
  for (const rival of round.ai.slice(0, 2)) rival.passed = true;
  const xu = round.ai[2];
  assert.equal(Auction.advance(run, round, 19_001, middle), false);
  assert.equal(Auction.advance(run, round, 19_600, middle), true);
  const bid = round.events.at(-1);
  assert.equal(bid.actor, xu.id);
  assert.equal(bid.cue, 'snipe');
  assert.equal(bid.late, true);
  assert.deepEqual(bid.extension, { added: 600, remaining: 5000 });
  round.deadline = 35_900;
  assert.equal(Auction.playerBid(run, round, false, 35_800), true);
  assert.equal(round.deadline, 36_000);
  assert.deepEqual(round.events.at(-1).extension, { added: 100, remaining: 200 });
});

test('tactical reactions preserve the bid record and remember only successful intimidation', () => {
  const { run, round } = liveAuction();
  assert.equal(Auction.tacticalBid(run, round, 1000, () => 0), true);
  const [bid, shen, fang] = round.events.slice(-3);
  assert.deepEqual(bid.tactic, { success: true, shenPassed: true, fangSlowed: true });
  assert.equal(shen.cue, 'intimidated');
  assert.equal(fang.cue, 'slowed');
  assert.equal(Auction.rivalMood(round, round.ai[0], 1010), 'shaken');
  assert.equal(Auction.rivalMood(round, round.ai[0], 3300), 'passed');
  assert.equal(Auction.rivalMood(round, round.ai[1], 3300), 'hesitating');
  assert.equal(run.rivalry.opponents.shen.intimidated, 1);
  assert.equal(run.rivalry.opponents.fang.intimidated, 1);
  const next = liveAuction(run).round;
  assert.equal(next.events.at(-1).cue, 'wary');
  assert.equal(Auction.tacticalBid(run, next, 1000, () => .8), true);
  assert.equal(next.events.at(-1).tactic.success, false);
  assert.equal(run.rivalry.opponents.shen.intimidated, 1);
});

function bidStage() {
  class Element {
    children = [];
    className = '';
    textContent = '';
    classList = {
      add: (name) => { this.className += ` ${name}`; },
      remove: (name) => { this.className = this.className.split(' ').filter((entry) => entry !== name).join(' '); },
    };
    append(node) {
      node.parentElement = this;
      this.children.push(node);
    }
    remove() {
      if (!this.parentElement) return;
      this.parentElement.children.splice(this.parentElement.children.indexOf(this), 1);
      this.parentElement = null;
    }
    setAttribute() {}
    querySelectorAll(selector) {
      const name = selector.slice(1);
      return this.children.flatMap((node) => [
        ...(node.className.split(' ').includes(name) ? [node] : []), ...node.querySelectorAll(selector),
      ]);
    }
    querySelector(selector) { return this.querySelectorAll(selector)[0]; }
  }
  const buyers = new Element();
  const seats = Object.fromEntries(['you', 'shen', 'fang', 'xu'].map((actor) => [actor, new Element()]));
  Object.values(seats).forEach((seat) => buyers.append(seat));
  const canvas = { getContext: () => null };
  const pending = new Map();
  let time = 0;
  let sequence = 0;
  const context = vm.createContext({
    window: {}, matchMedia: () => ({ matches: false }), cancelAnimationFrame() {},
    setTimeout(callback, wait) {
      pending.set(++sequence, { callback, at: time + wait });
      return sequence;
    },
    clearTimeout: (id) => pending.delete(id),
    document: {
      body: new Element(), createElement: () => new Element(),
      getElementById: (id) => id === 'buyers' ? buyers : id === 'party-particles' ? canvas : new Element(),
    },
  });
  vm.runInContext(readFileSync(path.join(__dirname, 'effects.js'), 'utf8') + '\nthis.effects = AuctionEffects;', context);
  return {
    buyers, seats, effects: context.effects,
    show(events) {
      context.effects.bidEvents(events, { seats, lineOf: ({ cue }) => cue, money: (n) => `¥${n}` });
    },
    tick(at) {
      time = at;
      for (const [id, timer] of pending) {
        if (timer.at <= at) {
          pending.delete(id);
          timer.callback();
        }
      }
    },
  };
}

test('one tactical bid renders both rival reactions together and they expire after the same delay', () => {
  const { run, round } = liveAuction();
  const stage = bidStage();
  assert.equal(Auction.tacticalBid(run, round, 1000, () => 0), true);
  stage.show(round.events.slice(-3));
  assert.equal(stage.buyers.querySelectorAll('.reaction-bubble').length, 2);
  assert.equal(stage.seats.shen.querySelector('.rival-speech').textContent, '「intimidated」');
  assert.equal(stage.seats.fang.querySelector('.rival-speech').textContent, '「slowed」');
  stage.tick(1899);
  assert.equal(stage.buyers.querySelectorAll('.reaction-bubble').length, 2);
  stage.tick(1900);
  assert.equal(stage.buyers.querySelectorAll('.bid-bubble').length, 0);
});

test('an ordinary bid replaces reaction bubbles and a reset cancels all pending bubble cleanup', () => {
  const stage = bidStage();
  stage.show([{ type: 'reaction', actor: 'shen', cue: 'intimidated' }, { type: 'reaction', actor: 'fang', cue: 'slowed' }]);
  stage.tick(1500);
  stage.show([{ type: 'bid', actor: 'xu', amount: 400, cue: 'snipe' }]);
  stage.tick(1900);
  assert.equal(stage.buyers.querySelectorAll('.reaction-bubble').length, 0);
  assert.equal(stage.buyers.querySelectorAll('.bid-bubble').length, 1);
  assert.equal(stage.seats.xu.querySelector('.rival-bid-amount').textContent, '¥400');
  stage.effects.reset();
  stage.tick(5000);
  assert.equal(stage.buyers.querySelectorAll('.bid-bubble').length, 0);
});

test('settlement and pawn guidance uses current item condition and the actual consignment risk', () => {
  const context = vm.createContext({ Workshop, BlackConsignment });
  vm.runInContext(readFileSync(path.join(__dirname, 'pawn-view.js'), 'utf8'), context);
  const run = Auction.createRun('advice');
  const item = {
    name: '怀表', grade: { key: 'fine' }, baseValue: 400,
    condition: Auction.itemConditions.worn, value: 240,
  };
  assert.match(context.stockAdvice(run, item), /建议整修/);
  assert.match(context.stockAdvice(run, { ...item, condition: Auction.itemConditions.good }), /建议直卖/);
  assert.equal(context.stockAdvice(run, { ...item, listing: { price: 400 } }), '');
  const forged = { ...item, forged: { estimate: 1000 } };
  assert.match(context.stockAdvice(run, forged), /缉查风险 15%/);
  run.marketCalendar = { seed: 0, first: 1 };
  assert.match(context.stockAdvice(run, forged), /缉查风险 0%/);
});

test('winning late counterbids record snatches once and produce a rivalry greeting on the next lot', () => {
  const run = Auction.createRun('snatch');
  for (let n = 1; n <= 2; n++) {
    run.lotNumber = n;
    const { round } = liveAuction(run);
    round.ai[0].passed = round.ai[2].passed = true;
    assert.equal(Auction.playerBid(run, round, false, 50), true);
    assert.equal(Auction.advance(run, round, 3000, middle), true);
    assert.equal(round.leader, 'fang');
    assert.equal(Auction.playerBid(run, round, false, 22_000), true);
    assert.equal(Auction.advance(run, round, round.deadline), true);
    assert.equal(round.events.at(-1).snatched, 'fang');
    assert.equal(Auction.advance(run, round, round.deadline + 1), false);
  }
  assert.deepEqual(run.rivalry.opponents.fang, { snatched: 2, intimidated: 0, heat: 2 });
  assert.equal(run.rivalry.streak, 2);
  assert.equal(Auction.rivalRelation(run, 'fang'), 'feud');
  run.lotNumber += 1;
  const { round } = liveAuction(run);
  assert.equal(round.events.at(-1).cue, 'feud');
  Auction.advance(run, round, round.deadline);
  assert.equal(run.rivalry.streak, 0);
});

test('v1 preserves rivalry and live cue timestamps, and hydrates old runs without affecting round economics', () => {
  const { run, round } = liveAuction();
  Auction.tacticalBid(run, round, 1000, () => 0);
  const context = vm.createContext({ Auction, MarketSeasons, Empire, PawnLoans, PawnShop, localStorage: {
    value: null, getItem() { return this.value; }, setItem(key, value) { this.value = value; },
  } });
  vm.runInContext(readFileSync(path.join(__dirname, 'save-game.js'), 'utf8') + '\nthis.save = SaveGame;', context);
  assert.equal(context.save.write(run, round, 1300, PawnShop.create(1300)), 'saved');
  const restored = context.save.load(6300);
  assert.deepEqual(copy(restored.run.rivalry), run.rivalry);
  assert.deepEqual(copy(restored.round.events), round.events);
  assert.equal(Auction.rivalMood(restored.round, restored.round.ai[1], 6300), 'shaken');
  const snapshot = JSON.parse(context.localStorage.value);
  delete snapshot.run.rivalry;
  context.localStorage.value = JSON.stringify(snapshot);
  const legacy = context.save.load(6300);
  assert.deepEqual(copy(legacy.run.rivalry), { streak: 0, opponents: {} });
  const before = Auction.createRound(restored.run, 0, middle);
  const after = Auction.createRound(legacy.run, 0, middle);
  assert.deepEqual(before.ai, after.ai);
  assert.deepEqual(before.items, after.items);
});

function counterFixture(ask) {
  const run = Auction.createRun('front-counter');
  const shop = PawnShop.create(0);
  run.inventory.push({ id: 'lamp', name: '老式台灯', icon: 'chair', value: 100, baseValue: 100, cost: 30,
    condition: Auction.itemConditions.good, grade: { key: 'common' }, listing: { slot: 0, price: ask } });
  const offer = PawnShop.visit(run, shop, 100, middle);
  return { run, shop, offer };
}

test('one retail counter at a viable discount keeps the agreed price through a reload and books once', () => {
  const { run, shop, offer } = counterFixture(110);
  assert.equal(offer.amount, 98);
  assert.equal(PawnShop.counter(run, shop, offer.id, 'discount', 101), 'agreed');
  const restored = PawnShop.restore(copy(shop), 300);
  assert.equal(PawnShop.isPaused(restored), true);
  assert.equal(PawnShop.counter(run, restored, offer.id, 'firm', 10000), null);
  const amount = restored.offer.amount;
  assert.equal(amount, 99);
  assert.equal(run.inventory[0].listing.price, 110);
  assert.equal(PawnShop.accept(run, restored, offer.id, 10000).amount, amount);
  assert.equal(PawnShop.accept(run, restored, offer.id, 10001), null);
});

test('holding the listed price can win when a buyer opens below their available budget', () => {
  const { run, shop, offer } = counterFixture(102);
  assert.equal(offer.amount, 98);
  assert.equal(PawnShop.counter(run, shop, offer.id, 'firm', 101), 'agreed');
  assert.equal(PawnShop.accept(run, shop, offer.id, 102).amount, 102);
});

test('a counter beyond the buyer budget ends the visit while preserving stock, cash and the borrower', () => {
  const { run, shop, offer } = counterFixture(220);
  const borrower = PawnShop.advanceBorrower(run, shop, middle);
  const cash = run.cash;
  assert.equal(PawnShop.counter(run, shop, offer.id, 'firm', 120), 'walked');
  assert.equal(PawnShop.accept(run, shop, offer.id, 121), null);
  assert.equal(PawnShop.restore(copy(shop), 1).offer.state, 'walked');
  assert.equal(run.cash, cash);
  assert.equal(run.inventory[0].listing.price, 220);
  assert.equal(shop.borrowers.offer, borrower);
  assert.equal(PawnShop.advance(run, shop, 121), false);
});

test('retail patience survives reloads, supports successive concessions and closes only after exhaustion', () => {
  const { run, shop, offer } = counterFixture(220);
  const legacy = copy(shop);
  delete legacy.offer.patience;
  delete legacy.offer.maxPatience;
  assert.equal(PawnShop.restore(legacy, 0).offer.patience, 4);
  assert.equal(PawnShop.counter(run, shop, offer.id, 'discount', 101), 'bargaining');
  assert.equal(offer.patience, 3);
  assert.equal(offer.state, 'open');
  assert.equal(offer.amount, 101);
  const restored = PawnShop.restore(copy(shop), 20_000);
  assert.equal(restored.offer.patience, 3);
  assert.deepEqual(restored.offer.counterPrices, [198]);
  assert.equal(PawnShop.advance(run, restored, 80_000), false);
  assert.equal(PawnShop.restore({ ...restored, offer: { ...restored.offer, patience: 9 } }, 0), null);
  assert.equal(PawnShop.restore({ ...restored, offer: { ...restored.offer, maxPatience: 5 } }, 0), null);
  for (const remaining of [2, 1, 0]) {
    assert.equal(PawnShop.counter(run, restored, offer.id, 'discount', 80_001), remaining ? 'bargaining' : 'walked');
    assert.equal(restored.offer.patience, remaining);
    assert.equal(restored.offer.state, remaining ? 'open' : 'walked');
  }
  assert.equal(PawnShop.restore(copy(restored), 1).offer.patience, 0);
});

test('retail negotiation deducts two marks for holding a near-budget price and can agree on a second discount', () => {
  const close = counterFixture(112);
  assert.equal(PawnShop.counter(close.run, close.shop, close.offer.id, 'firm', 101), 'bargaining');
  assert.equal(close.offer.patience, 2);
  assert.equal(PawnShop.setListing(close.run, close.shop, 'lamp', 102, 50_000), true);
  assert.equal(PawnShop.accept(close.run, close.shop, close.offer.id, 50_001).amount, 102);
  const discount = counterFixture(125);
  assert.equal(PawnShop.counter(discount.run, discount.shop, discount.offer.id, 'discount', 101), 'bargaining');
  assert.equal(PawnShop.counter(discount.run, discount.shop, discount.offer.id, 'discount', 102), 'agreed');
  assert.equal(PawnShop.accept(discount.run, discount.shop, discount.offer.id, 103).amount, 102);
});

test('the first listing welcomes a retail visitor without consuming an independently waiting borrower', () => {
  const { run, shop } = counterFixture(100);
  run.inventory[0].listing = null;
  const borrower = PawnShop.advanceBorrower(run, shop, middle);
  assert.equal(PawnShop.setListing(run, shop, 'lamp', 100, 1000), true);
  assert.equal(shop.offer.id, 2);
  assert.equal(shop.offer.lines[0].id, 'lamp');
  assert.equal(shop.borrowers.offer, borrower);
  assert.equal(PawnShop.unlist(run, shop, 'lamp', 1010), true);
  assert.equal(PawnShop.setListing(run, shop, 'lamp', 100, 1020), true);
  assert.equal(shop.offer.id, 2);
});

test('manual polishing records unique valid cells and waits for the same five-second repair deadline', () => {
  const { run } = counterFixture(100);
  const item = run.inventory[0];
  item.condition = Auction.itemConditions.stained;
  const job = Workshop.start(run, item.id, 'rust', 300, 0, true);
  assert.equal(job.ends - job.began, 5000);
  assert.equal(Workshop.polish(job, [0, 0, 5, 9, -2, 24, 6.4]), 3);
  run.repair = copy(job);
  assert.equal(Workshop.polish(run.repair, [9, 23]), 1);
  assert.deepEqual(run.repair.polished, [0, 5, 9, 23]);
  assert.equal(Workshop.finish(run, job.ends - 1, () => .15), null);
  assert.equal(Workshop.finish(run, job.ends, () => .15).discovered, false);
  assert.equal(Workshop.finish(run, job.ends, () => 0), null);
});

test('unattended repairs complete on timeout and retain the 15% discovery path', () => {
  const { run } = counterFixture(100);
  const item = run.inventory[0];
  item.condition = Auction.itemConditions.stained;
  const job = Workshop.start(run, item.id, 'rust', 300, 0, true);
  assert.deepEqual(job.polished, []);
  const rolls = [.149, .99, .3, .5];
  const result = Workshop.finish(run, job.ends, () => rolls.shift() ?? .5);
  assert.equal(result.discovered, true);
  assert.equal(result.item.grade.key, 'legend');
  assert.match(result.item.name, /馆藏印记/);
});

test('a completed workshop receipt resolves the current inventory item after a v1 reload', () => {
  const { run, shop } = counterFixture(100);
  const item = run.inventory[0];
  item.condition = Auction.itemConditions.stained;
  const repair = Workshop.start(run, item.id, 'rust', 300, 0, true);
  const result = Workshop.finish(run, repair.ends, () => .9);
  const round = AuctionCatalog.open(run, 0);
  run.workshopItemId = item.id;
  const context = vm.createContext({ Auction, MarketSeasons, Empire, PawnLoans, PawnShop, localStorage: {
    value: null, getItem() { return this.value; }, setItem(key, value) { this.value = value; },
  } });
  vm.runInContext(readFileSync(path.join(__dirname, 'save-game.js'), 'utf8') + '\nthis.save = SaveGame;', context);
  assert.equal(context.save.write(run, round, repair.ends, shop), 'saved');
  const { run: restored } = context.save.load(0);
  assert.equal(restored.workshopItemId, item.id);
  const receipt = Workshop.latestResult(restored);
  assert.equal(receipt.item, restored.inventory[0]);
  assert.equal(receipt.before, result.before);
  assert.deepEqual(Workshop.options(receipt.item), []);
  restored.inventory = [];
  assert.equal(Workshop.latestResult(restored), null);
});

test('workshop discovery feedback plays both cues and bursts gold only while the workshop is visible', () => {
  const context = vm.createContext({ matchMedia: () => ({ matches: false }), document: { getElementById: () => null }, window: {} });
  vm.runInContext(readFileSync(path.join(__dirname, 'effects.js'), 'utf8'), context);
  const events = [];
  const effects = { playInteraction: (cue) => events.push(cue), burst: (gold) => events.push(gold) };
  context.playRepairFeedback({ discovered: true }, false, effects);
  context.playRepairFeedback({ discovered: false }, true, effects);
  assert.deepEqual(events, []);
  context.playRepairFeedback({ discovered: true }, true, effects);
  assert.deepEqual(events, ['repair-discovery', 'coins', true]);
});

test('the first lot lends one instrument without purchasing equipment or spending cash', () => {
  const run = Auction.createRun('trial');
  const round = AuctionCatalog.open(run, 0);
  assert.equal(ProTools.survey(run, round, 'scope'), false);
  run.onboarding = { step: 1 };
  assert.equal(ProTools.trialAvailable(run, round, 'detector'), true);
  assert.equal(ProTools.trialAvailable(run, round, 'scope'), true);
  assert.equal(ProTools.trialAvailable(run, round, 'thermal'), false);
  const initialCash = run.cash;
  assert.equal(ProTools.survey(run, round, 'scope'), true);
  assert.deepEqual(run.equipment, {});
  assert.equal(run.cash, initialCash);
  assert.equal(run.onboarding.trial, 'scope');
  assert.equal(ProTools.survey(run, round, 'scope'), false);
  assert.equal(ProTools.survey(run, round, 'detector'), false);
  assert.equal(ProTools.supply(run, 'scope'), true);
  assert.equal(ProTools.survey(run, round, 'scope'), false);
  assert.equal(ProTools.charges(run, 'scope'), 3);
  run.lotNumber++;
  assert.equal(ProTools.trialAvailable({ ...run, onboarding: { step: 3 } }, AuctionCatalog.open(run, 0), 'detector'), false);
});

test('instrument projections survive a venue switch and SaveGame v1 with unchanged report strings', () => {
  const run = Auction.createRun('projection');
  run.cash = 60_000;
  run.onboarding = { step: 2 };
  const black = AuctionCatalog.open(run, Auction.BLACK_MARKET);
  black.items[0] = { name: '封存违禁品', icon: 'lock', grade: { name: '违禁', key: 'contraband' }, contraband: true };
  black.scopeTarget = 0;
  assert.equal(ProTools.survey(run, black, 'scope'), true);
  assert.equal(black.surveys.scope, '发现【封存违禁品】· 违禁');
  assert.equal(black.surveyMeta.scope.item.contraband, true);
  assert.equal(AuctionCatalog.open(run, 0).surveys.scope, undefined);
  AuctionCatalog.remember(run, black);
  const sea = AuctionCatalog.open(run, Auction.OCEAN_PORT);
  for (const id of ['manifest', 'thermal']) {
    assert.equal(ProTools.supply(run, id), true);
    assert.equal(ProTools.survey(run, sea, id), true);
    assert.deepEqual(sea.surveyMeta[id].pallets.map(({ id }) => id), ['A', 'B']);
  }
  assert.equal(sea.surveys.manifest, MarineCargo.manifest(sea));
  assert.equal(sea.surveys.thermal, MarineCargo.temperature(sea));
  AuctionCatalog.remember(run, sea);
  const context = vm.createContext({ Auction, MarketSeasons, Empire, PawnLoans, PawnShop, localStorage: {
    value: null, getItem() { return this.value; }, setItem(key, value) { this.value = value; },
  } });
  vm.runInContext(readFileSync(path.join(__dirname, 'save-game.js'), 'utf8') + '\nthis.save = SaveGame;', context);
  assert.equal(context.save.write(run, sea, 200, PawnShop.create(200)), 'saved');
  const restored = context.save.load(500);
  assert.deepEqual(copy(restored.round.surveyMeta), sea.surveyMeta);
  assert.equal(restored.run.onboarding.trial, 'scope');
  const revisited = AuctionCatalog.open(restored.run, Auction.BLACK_MARKET);
  assert.deepEqual(copy(revisited.surveyMeta.scope), black.surveyMeta.scope);
  assert.equal(revisited.surveys.scope, black.surveys.scope);
  const legacy = { ...restored.round, surveyMeta: undefined };
  assert.equal(ProTools.surveyDetails(legacy, 'thermal').summary, sea.surveys.thermal);
});

test('collectible artwork selects each of the six sprite cells and framed fallback emblems', () => {
  const render = (name, symbol, contraband) => CollectibleArt.markup({ name, icon: symbol, grade: { key: 'legend' }, contraband }, (id) => id);
  for (const cell of ['vase', 'picture', 'watch', 'book', 'camera']) assert.match(render('', cell), new RegExp(`art-${cell}`));
  assert.match(render('极品翡翠', 'watch'), /art-gold/);
  assert.match(render('绝版法老黄金', 'watch', true), /collectible-emblem">lock/);
  for (const icon of ['box', 'chair', 'radio']) assert.match(render('', icon), new RegExp(`collectible-emblem">${icon}`));
});

test('a v1 save resumes a partially revealed lot without duplicating inventory', () => {
  const run = Auction.createRun('resume-reveal');
  const round = AuctionCatalog.open(run, 0);
  assert.equal(Auction.enter(run, round, 1, middle), true);
  assert.equal(Auction.playerBid(run, round, false, 1), true);
  assert.equal(Auction.advance(run, round, round.deadline), true);
  assert.equal(Auction.reveal(run, round, 0), true);
  const context = vm.createContext({ Auction, MarketSeasons, Empire, PawnLoans, PawnShop, localStorage: {
    value: null, getItem() { return this.value; }, setItem(key, value) { this.value = value; },
  } });
  vm.runInContext(readFileSync(path.join(__dirname, 'save-game.js'), 'utf8') + '\nthis.save = SaveGame;', context);
  assert.equal(context.save.write(run, round, 25_000, PawnShop.create(25_000)), 'saved');
  const restored = context.save.load(100);
  assert.equal(restored.round.sealOpened, undefined);
  assert.equal(restored.round.revealed.has(0), true);
  for (const index of restored.round.items.keys()) {
    assert.equal(Auction.reveal(restored.run, restored.round, index), index !== 0);
  }
  assert.equal(restored.round.phase, 'done');
  assert.equal(new Set(restored.run.inventory.map(({ id }) => id)).size, round.items.length);
  assert.equal(restored.run.inventory.length, round.items.length);
});

function pledge({ fake = false, redeems = true, relic = 0 } = {}) {
  const run = Auction.createRun('regression');
  run.cash = 4000;
  const shop = PawnShop.create(1000);
  const rolls = [.5, relic, .5, .5, .5, fake ? .05 : .9, redeems ? .1 : .99];
  const offer = PawnShop.advanceBorrower(run, shop, () => rolls.shift());
  return { run, shop, offer };
}

test('borrower patience responds only to repeat inspections and never introduces a timer', () => {
  const run = Auction.createRun('borrower-patience');
  const shop = PawnShop.create(0);
  const rolls = [.9, .1, .5, .5, .5, .9, .5];
  const offer = PawnShop.advanceBorrower(run, shop, () => rolls.shift());
  assert.equal(offer.customer.rank, 'C');
  assert.equal(offer.maxPatience, 2);
  assert.equal(PawnShop.actOnPledge(run, shop, offer.id, 'inspect'), true);
  assert.equal(offer.patience, 2);
  const legacy = copy(shop);
  delete legacy.borrowers.offer.maxPatience;
  delete legacy.borrowers.offer.patience;
  assert.equal(PawnShop.restore(legacy, 23_000).borrowers.offer.patience, 2);
  assert.equal(PawnShop.actOnPledge(run, shop, offer.id, 'inspect'), true);
  const restored = PawnShop.restore(copy(shop), 23_000);
  assert.equal(restored.borrowers.offer.patience, 1);
  assert.equal(restored.borrowers.offer.expiresAt, undefined);
  assert.equal(PawnLoans.restore({ ...restored.borrowers.offer, patience: .5 }), null);
  for (let number = 1; number <= 5; number++) {
    complete(run, number);
    assert.equal(PawnShop.advanceBorrower(run, restored), null);
  }
  assert.equal(restored.borrowers.offer.state, 'open');
  assert.equal(PawnShop.actOnPledge(run, restored, offer.id, 'inspect'), true);
  assert.equal(restored.borrowers.offer.state, 'walked');
  assert.equal(restored.borrowers.offer.patience, 0);
  assert.equal(restored.borrowers.resolvedAt, 5);
  assert.equal(PawnShop.restore(copy(restored), 100).borrowers.offer.expiresAt, undefined);
});

test('an open pledge survives reload and auction rounds while the retail counter sells independently', () => {
  const { run, shop, offer } = pledge();
  const now = 80_000;
  assert.equal(PawnShop.isPaused(shop), false);
  run.inventory.push({ id: 'lamp', name: '台灯', value: 100, grade: { key: 'fine' }, condition: Auction.itemConditions.good, cost: 30, listing: { slot: 0, price: 80 } });
  assert.equal(PawnShop.advance(run, shop, now), true);
  assert.equal(PawnShop.accept(run, shop, shop.offer.id, now).amount, 80);
  assert.equal(PawnShop.actOnPledge(run, shop, offer.id, 'inspect'), true);
  complete(run, 5);
  assert.equal(PawnShop.advanceBorrower(run, shop), null);
  const restored = PawnShop.restore(copy(shop), 23_000);
  assert.equal(restored.borrowers.offer.inspected, true);
  assert.equal(restored.borrowers.offer.loan.clue, offer.loan.clue);
  assert.equal(restored.offer.state, 'accepted');
  assert.equal(PawnShop.isPaused(restored), false);
  assert.equal(PawnShop.actOnPledge(run, restored, offer.id, 'decline'), true);
  assert.equal(restored.borrowers.offer.expiresAt, undefined);
  assert.equal(PawnShop.advance(run, restored, 150_000), true);
  assert.equal(PawnShop.advanceBorrower(run, restored), null);
  complete(run, 6);
  assert.equal(PawnShop.advanceBorrower(run, restored), null);
  complete(run, 7);
  assert.equal(PawnShop.advanceBorrower(run, restored).id, offer.id + 1);
});

test('a mistaken accusation slows only new borrowers for three completed rounds', () => {
  const { run, shop, offer } = pledge();
  assert.equal(PawnShop.actOnPledge(run, shop, offer.id, 'expose'), true);
  assert.equal(shop.borrowers.offer.state, 'insulted');
  assert.equal(run.cash, 4000);
  assert.equal(PawnLoans.reputationRounds(run), 3);
  assert.equal(PawnShop.restore(copy(shop), 0).borrowers.offer.state, 'insulted');
  assert.equal(PawnLoans.reputationRounds(copy(run)), 3);
  for (let i = 4; i <= 8; i++) assert.equal(PawnShop.visit(run, shop, i * 10_000, middle).kind, undefined);
  assert.equal(PawnLoans.settleRound(run, { number: 1, phase: 'reveal' }), null);
  assert.equal(PawnLoans.reputationRounds(run), 3);
  complete(run, 2);
  assert.equal(PawnShop.advanceBorrower(run, shop), null);
  complete(run, 3);
  assert.equal(PawnLoans.reputationRounds(run), 0);
  assert.equal(PawnShop.advanceBorrower(run, shop, middle).kind, 'pledge');
});

test('each conclusion is playable and the same scrap bid applies to either specimen', () => {
  for (const fake of [false, true]) {
    const { run, shop, offer } = pledge({ fake });
    assert.equal(PawnShop.actOnPledge(run, shop, offer.id, 'inspect'), true);
    assert.equal(PawnShop.actOnPledge(run, shop, offer.id, 'salvage'), true);
    assert.equal(shop.borrowers.offer.state, fake ? 'salvaged' : 'salvage-refused');
    assert.equal(run.cash, 4000 - (fake ? PawnLoans.SCRAP_OFFER : 0));
    assert.equal(run.inventory[0]?.grade.key, fake ? 'scrap' : undefined);
    assert.equal(PawnLoans.reputationRounds(run), 0);
  }
  const { run, shop, offer } = pledge({ fake: true });
  assert.equal(PawnShop.actOnPledge(run, shop, offer.id, 'expose'), true);
  assert.equal(shop.borrowers.offer.state, 'exposed');
  assert.equal(PawnLoans.reputationRounds(run), 0);
});

test('Auction settles redeemed, forfeited and counterfeit tickets once after completed rounds', () => {
  for (const scenario of [
    { expected: 'redeemed' }, { redeems: false, expected: 'forfeited' }, { fake: true, expected: 'fake' },
  ]) {
    const { run, shop, offer } = pledge(scenario);
    assert.equal(PawnShop.accept(run, shop, offer.id, 2000), null);
    assert.equal(PawnShop.actOnPledge(run, shop, offer.id, 'inspect'), true);
    assert.equal(PawnShop.actOnPledge(run, shop, offer.id, 'issue', 3999), false);
    assert.equal(PawnShop.actOnPledge(run, shop, offer.id, 'issue'), true);
    assert.equal(PawnShop.actOnPledge(run, shop, offer.id, 'issue'), false);
    assert.equal(PawnShop.advanceBorrower(run, shop), null);
    assert.equal(run.cash, 4000 - offer.amount);
    assert.equal(Auction.pledgedWorth(run), Math.floor(offer.loan.item.value / 2));
    assert.equal(run.inventory.length, 0);
    assert.equal(Museum.collect(run, 'pledge-1'), null);
    for (let num = 1; num <= 3; num++) {
      run.lotNumber = num;
      const round = Auction.createRound(run, 0, middle);
      assert.equal(Auction.enter(run, round, 1000, middle), true);
      if (num === 3) {
        assert.equal(Auction.playerBid(run, round, false, 1000), true);
        Auction.advance(run, round, round.deadline, middle);
        assert.equal(round.phase, 'reveal');
        assert.equal(PawnLoans.settleRound(run, round), null);
        round.items.forEach((_, index) => Auction.reveal(run, round, index));
      } else {
        Auction.fold(round, 1001);
        Auction.skip(run, round, 1001, middle);
      }
      assert.equal(round.phase, 'done');
      PawnLoans.settleRound(run, round);
      assert.equal(PawnLoans.settleRound(run, round), null);
    }
    assert.equal(run.pledges.tickets.length, 0);
    assert.equal(run.pledges.log[0].state, scenario.expected);
    assert.equal(run.pledges.log[0].settledAt, 3);
    const owned = run.inventory.find(({ id }) => id === 'pledge-1');
    assert.equal(owned?.grade.key, scenario.fake ? 'scrap' : scenario.redeems === false ? 'rare' : undefined);
    assert.equal(run.realized, scenario.fake ? -offer.amount : scenario.redeems === false ? 0 : offer.loan.interest);
    if (scenario.redeems === false) {
      assert.equal(owned.cost, offer.amount);
      assert.equal(PawnShop.setListing(run, shop, owned.id, owned.value, 80000), true);
      assert.equal(Museum.collect(run, owned.id), owned);
    }
  }
});

test('repairs, inspected retail negotiations and payout still use the normal entry points', () => {
  const run = Auction.createRun('retail');
  const shop = PawnShop.create(0);
  const item = { id: 'lamp', name: '台灯', baseValue: 160, condition: Auction.itemConditions.worn,
    value: 96, grade: { key: 'common', name: '普通' }, cost: 70, repairCost: 0, listing: null, lot: 1 };
  run.inventory.push(item);
  const method = Workshop.options(item)[0];
  const job = Workshop.start(run, item.id, method.id, 100);
  assert.equal(Workshop.finish(run, job.ends - 1), null);
  assert.ok(Workshop.finish(run, job.ends, middle).item.value > 96);
  assert.equal(PawnShop.setListing(run, shop, item.id, 75, 8000), true);
  const offer = PawnShop.visit(run, shop, 8000, middle);
  assert.equal(ProTools.supply(run, 'loupe'), true);
  assert.equal(ProTools.inspect(run, shop, offer.id, 8001), true);
  assert.equal(PawnShop.advance(run, shop, 30000), false);
  assert.equal(PawnShop.visit(run, shop, 30000), null);
  assert.equal(PawnShop.matchLimits(run, shop, offer.id, 30000), true);
  assert.equal(PawnShop.accept(run, shop, offer.id, 30000).amount, offer.lines[0].budget);
  assert.equal(run.inventory.length, 0);
  assert.equal(PawnShop.isPaused(shop), false);
  assert.equal(PawnShop.advance(run, shop, 38000), true);
});

test('black-market tools, confiscation, museum payouts and low-cash aid still settle', () => {
  const run = Auction.createRun('black-market');
  run.cash = 18000;
  assert.equal(ProTools.supply(run, 'scope'), true);
  assert.equal(ProTools.supply(run, 'detector'), true);
  assert.equal(ProTools.supply(run, 'tactic'), true);
  const priorProfit = run.realized;
  const round = Auction.createRound(run, 3, () => .1);
  assert.equal(ProTools.survey(run, round, 'scope'), true);
  assert.match(round.surveys.scope, /封存违禁品/);
  assert.equal(ProTools.survey(run, round, 'detector'), true);
  assert.match(round.surveys.detector, /信号异常/);
  assert.equal(Auction.enter(run, round, 1, middle), true);
  assert.equal(ProTools.intimidate(run, round, 1, () => .1), true);
  Auction.advance(run, round, round.deadline, middle);
  round.items.forEach((_, index) => Auction.reveal(run, round, index));
  assert.equal(round.phase, 'done');
  assert.equal(run.realized - priorProfit, -round.venue.fee - round.seizure.fine);
  const collectible = run.inventory.find((item) => Museum.eligible(run, item));
  assert.equal(Museum.collect(run, collectible.id), collectible);
  assert.ok(Museum.settleRound(run, round) > 0);
  assert.equal(Museum.settleRound(run, round), 0);

  const aidRun = Auction.createRun('aid');
  aidRun.cash = 120;
  assert.equal(Empire.fund(aidRun, { phase: 'ready' }), true);
  assert.equal(aidRun.cash, 920);
  Auction.post(aidRun, { lot: 1 }, '拍品成交', -200);
  Empire.recordSales(aidRun, [{ item: { ...collectible, lot: 1, cost: 200 }, amount: 400 }]);
  assert.equal(Empire.repay(aidRun, { number: 1, phase: 'done' }), 30);
  assert.equal(Empire.repay(aidRun, { number: 1, phase: 'done' }), 0);
});

test('ocean port uses cash and museum value, then generates two pallets per route', () => {
  const run = Auction.createRun('ocean');
  run.cash = 12000;
  run.inventory.push({ value: 50000 });
  assert.equal(Auction.unlocked(run, Auction.OCEAN_PORT), false);
  run.museum.items.push({ value: 22999 });
  assert.equal(Auction.unlocked(run, Auction.OCEAN_PORT), false);
  run.museum.items[0].value++;
  Auction.trackWorth(run);
  assert.equal(Auction.canBook(run, Auction.OCEAN_PORT), true);
  for (const [index, name] of ['东京航线', '鹿特丹航线', '迪拜航线'].entries()) {
    for (const size of [5, 6, 7, 8]) {
      const rolls = [.5, (index + .5) / 3, (size - 4.5) / 4];
      const round = Auction.createRound(run, Auction.OCEAN_PORT, () => rolls.shift() ?? .5);
      assert.equal(round.cargo.route, name);
      assert.deepEqual(round.cargo.pallets.map((pallet) => pallet.id), ['A', 'B']);
      assert.deepEqual(round.cargo.pallets.flatMap((pallet) => pallet.slots), Array.from({ length: size }, (_, slot) => slot));
      assert.equal(new Set(round.items.map(({ name }) => name)).size, size);
      assert.ok(new Set(round.items.map(({ condition }) => condition.key)).size >= 2);
      assert.ok(round.startPrice >= 8000 && round.startPrice <= 12000);
    }
  }
  run.cash = 7999;
  assert.equal(Auction.unlocked(run, Auction.OCEAN_PORT), true);
  assert.equal(Auction.canBook(run, Auction.OCEAN_PORT), false);
});

test('ocean surveys are exclusive and cargo keeps both pallet tags and exact total cost', () => {
  const run = Auction.createRun('pallet-opening');
  run.cash = 39500;
  for (const id of ['manifest', 'thermal']) assert.equal(ProTools.supply(run, id), true);
  const garage = Auction.createRound(run, 0, middle);
  assert.equal(ProTools.survey(run, garage, 'manifest'), false);
  assert.equal(ProTools.survey(run, garage, 'thermal'), false);
  const round = Auction.createRound(run, Auction.OCEAN_PORT, middle);
  assert.equal(ProTools.survey(run, round, 'manifest'), true);
  assert.equal(ProTools.survey(run, round, 'thermal'), true);
  assert.match(round.surveys.manifest, /A 托.*B 托/);
  assert.match(round.surveys.thermal, /A 托.*°C.*B 托.*°C/);
  assert.equal(ProTools.survey(run, round, 'thermal'), false);
  assert.equal(ProTools.charges(run, 'manifest'), 2);
  assert.equal(Auction.enter(run, round, 1000, middle), true);
  assert.equal(Auction.playerBid(run, round, false, 1000), true);
  Auction.advance(run, round, round.deadline, middle);
  for (const { id, slots } of round.cargo.pallets) {
    slots.forEach((slot) => { assert.equal(Auction.reveal(run, round, slot), true); });
    assert.equal(run.inventory.filter(({ pallet }) => pallet === id).length, slots.length);
    const pallet = round.cargo.pallets.find((entry) => entry.id === id);
    assert.match(MarineCargo.palletManifest(round, pallet), new RegExp(`^${slots.length} 件`));
    const counts = [...MarineCargo.palletCondition(round, pallet).matchAll(/(\d+) 件/g)];
    assert.equal(counts.reduce((total, match) => total + Number(match[1]), 0), slots.length);
  }
  assert.equal(round.phase, 'done');
  assert.equal(run.inventory.reduce((sum, item) => sum + item.cost, 0), round.price);
  assert.ok(run.inventory.every(({ route }) => route === round.cargo.route));
  assert.equal(Auction.reveal(run, round, 0), false);
});

function prepareConsignment() {
  const { run, shop, offer } = pledge({ fake: true });
  run.cash = 24000;
  assert.equal(PawnShop.actOnPledge(run, shop, offer.id, 'salvage'), true);
  const item = run.inventory[0];
  const job = Workshop.start(run, item.id, 'forge', 1400);
  assert.ok(job);
  assert.equal(Workshop.finish(run, job.ends - 1), null);
  assert.equal(Workshop.finish(run, job.ends, middle).forged, true);
  assert.equal(item.condition.key, 'good');
  assert.equal(Auction.invested(item), PawnLoans.SCRAP_OFFER + job.method.fee);
  assert.equal(PawnShop.setListing(run, shop, item.id, 5000, job.ends), false);
  assert.equal(Museum.collect(run, item.id), null);
  assert.equal(Workshop.start(run, item.id, 'forge', job.ends), null);
  return { run, shop, item, job, round: Auction.createRound(run, 0, middle) };
}

test('legacy counterfeit stock can be forged, while completed pieces cannot be bank-sold', () => {
  const { run, shop, item } = prepareConsignment();
  const legacy = { ...item, id: 'legacy-fake' };
  for (const key of ['forged', 'counterfeit', 'declaredValue']) delete legacy[key];
  assert.equal(Workshop.options(legacy)[0].id, 'forge');
  run.cash = 80;
  assert.equal(PawnShop.bankQuote(run), null);
  assert.equal(Empire.needsAid(run, { phase: 'ready' }), true);
  run.inventory.push({ ...legacy, id: 'scrap', value: 20, lot: 0 });
  assert.equal(PawnShop.bankSale(run, shop, 10000).amount, 14);
  assert.deepEqual(run.inventory.map(({ id }) => id), [item.id]);
});

test('black market consignment books sale, unsold return, and confiscation as distinct outcomes', () => {
  for (const expected of ['sold', 'unsold', 'seized']) {
    const { run, item, round } = prepareConsignment();
    const startCash = run.cash;
    const rng = () => expected === 'sold' ? .2 : expected === 'seized' ? .149 : .99;
    const lot = BlackConsignment.start(run, round, item.id, BlackConsignment.suggested(item), 10000, rng);
    assert.ok(lot);
    assert.equal(BlackConsignment.start(run, round, item.id, 1, 10001, rng), null);
    assert.equal(Auction.enter(run, round, 10001, middle), false);
    BlackConsignment.advance(run, lot.deadline - 1);
    assert.equal(lot.phase, 'live');
    assert.equal(run.cash, startCash);
    assert.equal(BlackConsignment.advance(run, lot.deadline).phase, expected);
    assert.equal(BlackConsignment.advance(run, lot.deadline + 1), null);
    assert.equal(run.inventory.includes(item), expected === 'unsold');
    if (expected === 'sold') {
      assert.ok(lot.bids.length > 1 && lot.leader !== Auction.YOU);
      assert.equal(run.cash, startCash + lot.price);
      assert.equal(run.realized, lot.price - Auction.invested(item));
      assert.equal(run.empire.bestSale.amount, lot.price);
    } else if (expected === 'seized') {
      assert.equal(run.cash, startCash - lot.fine);
      assert.equal(run.realized, -lot.fine - Auction.invested(item));
      assert.equal(Auction.blackBanRounds(run), 3);
      assert.equal(Auction.canBook(run, Auction.BLACK_MARKET), false);
      assert.match(BlackConsignment.unavailable(run, round), /还需完成 3 轮/);
      for (let number = 1; number <= 3; number++) {
        Museum.settleRound(run, { phase: 'done', number });
        assert.equal(Auction.blackBanRounds(run), 3 - number);
        assert.equal(Auction.canBook(run, Auction.BLACK_MARKET), number === 3);
      }
    } else assert.equal(run.cash, startCash);
  }
});

test('black-market raid seizes every certified consignment item and books the full loss once', () => {
  const { run, item, round } = prepareConsignment();
  const extra = { ...item, id: 'second', name: '赝品 · 座钟', cost: 10, repairCost: 110 };
  const raw = { ...item, id: 'unprocessed', forged: undefined };
  const genuine = { id: 'genuine', value: 500, cost: 100 };
  run.inventory.push(extra, raw, genuine);
  const startCash = run.cash;
  const lot = BlackConsignment.start(run, round, item.id, 500, 10000, () => .1);
  assert.equal(BlackConsignment.advance(run, lot.deadline).phase, 'seized');
  assert.deepEqual(lot.confiscated, [item.name, extra.name]);
  assert.deepEqual(run.inventory, [raw, genuine]);
  assert.equal(run.cash, startCash - lot.fine);
  assert.equal(run.realized, -lot.fine - Auction.invested(item) - Auction.invested(extra));
  assert.equal(BlackConsignment.advance(run, lot.deadline + 1500), null);
  assert.equal(run.entries.filter(({ label }) => label.includes('黑市暗哨缉查')).length, 1);
});

test('one selected museum crown increases its own dividends and survives a v1 load', () => {
  const run = Auction.createRun('crown');
  run.lotNumber = 7;
  const artifact = (id, grade, condition, value) => ({ id, grade: { key: grade }, condition: Auction.itemConditions[condition], value, cost: 400 });
  run.inventory.push(artifact('legend', 'legend', 'perfect', 2000), artifact('pristine', 'rare', 'pristine', 1000),
    artifact('worn', 'legend', 'worn', 500), artifact('rare', 'rare', 'perfect', 500));
  for (const id of ['legend', 'pristine', 'worn', 'rare']) assert.equal(Museum.collect(run, id).admittedRound, 7);
  assert.deepEqual(Museum.estimate(run), { tickets: 160, sponsors: 168 });
  assert.equal(Museum.setCrown(run, 'worn', ''), false);
  assert.equal(Museum.setCrown(run, 'rare', ''), false);
  assert.equal(Museum.setCrown(run, 'legend', '  灯下自有旧时光  '), true);
  assert.deepEqual(Museum.estimate(run), { tickets: 200, sponsors: 198 });
  assert.equal(Museum.setCrown(run, 'pristine', '故物新光'), true);
  assert.deepEqual(Museum.estimate(run), { tickets: 180, sponsors: 180 });
  assert.equal(Museum.setCrown(run, 'legend', '  灯下自有旧时光  '), true);
  const round = Auction.createRound(run, 0, middle);
  const storageKey = 'container-auction.run.v1';
  const memory = new Map([[storageKey, JSON.stringify({ version: 1, clock: 1, run, round: { ...round, revealed: [] } })]]);
  const localStorage = { getItem: (key) => memory.get(key), setItem: (key, value) => memory.set(key, value) };
  const save = vm.runInNewContext(`${readFileSync(path.join(__dirname, 'save-game.js'), 'utf8')}\nSaveGame`, { Auction, Empire, PawnShop, PawnLoans, MarketSeasons, localStorage });
  const restored = save.load(1000);
  assert.equal(Museum.crown(restored.run).id, 'legend');
  assert.equal(Museum.crown(restored.run).admittedRound, 7);
  assert.equal(restored.run.museum.crown.motto, '灯下自有旧时光');
  const completed = { phase: 'done', number: 7 };
  assert.equal(Museum.settleRound(restored.run, completed), 398);
  assert.equal(Museum.settleRound(restored.run, completed), 0);
  assert.equal(restored.run.museum.earned, 398);
});

test('SaveGame v1 restores open pallets, consignment bids, raid roll and remaining time', () => {
  const { run, shop, item } = prepareConsignment();
  run.cash = 41000;
  const round = Auction.createRound(run, Auction.OCEAN_PORT, middle);
  const lot = BlackConsignment.start(run, round, item.id, 800, 10000, () => .149);
  BlackConsignment.advance(run, 13000);
  const storageKey = 'container-auction.run.v1';
  const data = { version: 1, clock: 13000, run, market: shop, round: { ...round, revealed: [] } };
  const memory = new Map([[storageKey, JSON.stringify(data)]]);
  const localStorage = { getItem: (key) => memory.get(key), setItem: (key, value) => memory.set(key, value) };
  const save = vm.runInNewContext(`${readFileSync(path.join(__dirname, 'save-game.js'), 'utf8')}\nSaveGame`, { Auction, Empire, PawnShop, PawnLoans, MarketSeasons, localStorage });
  const restored = save.load(2000);
  assert.deepEqual(copy(restored.round.cargo), round.cargo);
  assert.deepEqual(copy(restored.run.consignment.bids), lot.bids);
  assert.equal(restored.run.consignment.raid, true);
  assert.equal(restored.run.consignment.deadline, 8000);
  assert.equal(restored.run.consignment.nextAt, lot.nextAt - 11000);
  assert.equal(BlackConsignment.advance(restored.run, 8000).phase, 'seized');

  delete run.consignment;
  Auction.enter(run, round, 13000, middle);
  Auction.playerBid(run, round, false, 13000);
  Auction.advance(run, round, round.deadline, middle);
  round.cargo.pallets[0].slots.forEach((slot) => Auction.reveal(run, round, slot));
  assert.equal(save.write(run, round, 40000, shop), 'saved');
  const opened = save.load(50);
  assert.equal(opened.round.phase, 'reveal');
  assert.deepEqual([...opened.round.revealed], round.cargo.pallets[0].slots);
  assert.equal(opened.run.inventory.filter(({ pallet }) => pallet === 'A').length, round.cargo.pallets[0].slots.length);
});

test('SaveGame v1 restores an old stalled valuation and keeps outcomes and reputation intact', () => {
  const { run, shop, offer } = pledge({ fake: true });
  const key = 'container-auction.run.v1';
  const round = Auction.createRound(run, 0, middle);
  offer.inspected = true;
  delete offer.loan.area;
  offer.loan.clue = '旧版线索';
  offer.expiresAt = 15000;
  shop.nextAt = 15000;
  shop.offer = offer;
  shop.visitId = offer.id;
  shop.log = shop.borrowers.log;
  delete shop.borrowers;
  const memory = new Map([[key, JSON.stringify({ version: 1, clock: 1000, run, market: shop, round: { ...round, revealed: [] } })]]);
  const localStorage = { getItem: (name) => memory.get(name), setItem: (name, value) => memory.set(name, value) };
  const filename = path.join(__dirname, 'save-game.js');
  const save = vm.runInNewContext(`${readFileSync(filename, 'utf8')}\nSaveGame`, { Auction, Empire, PawnShop, PawnLoans, MarketSeasons, localStorage });
  const restored = save.load(60000);
  assert.equal(restored.run.pledges.completed, 0);
  assert.equal(restored.market.borrowers.offer.inspected, true);
  assert.match(restored.market.borrowers.offer.loan.clue, /平行细槽/);
  assert.equal(restored.market.offer, null);
  assert.equal(restored.market.log.length, 0);
  assert.equal(PawnShop.isPaused(restored.market), false);
  assert.equal(PawnShop.actOnPledge(restored.run, restored.market, offer.id, 'issue'), true);
  restored.run.pledges.reputationUntil = 3;
  assert.equal(save.write(restored.run, restored.round, 155000, restored.market), 'saved');
  const latest = save.load(500);
  assert.equal(latest.run.pledges.tickets[0].fake, true);
  assert.equal(latest.run.pledges.tickets[0].due, 3);
  assert.equal(PawnLoans.reputationRounds(latest.run), 3);
  assert.equal(PawnShop.isPaused(latest.market), false);
  assert.equal(latest.market.borrowers.offer.state, 'pawned');
  assert.equal(latest.market.borrowers.offer.expiresAt, undefined);
  assert.equal(latest.market.borrowers.resolvedAt, 0);
});

test('catalog browsing is free and fixed, and paid intel matches the actual arriving lots', () => {
  const run = Auction.createRun('catalog-book');
  run.cash = 43000;
  const index = Auction.OCEAN_PORT;
  const current = AuctionCatalog.open(run, index);
  assert.ok(AuctionCatalog.canEnter(run, index));
  const before = copy(run);
  const book = AuctionCatalog.program(run, current);
  assert.deepEqual(run, before);
  assert.deepEqual(AuctionCatalog.program(copy(run), current), book);
  assert.ok([3, 4].includes(book.listings.length));
  assert.equal(new Set(book.listings.map(({ title }) => title)).size, book.listings.length);
  assert.equal(book.listings[0].price, current.startPrice);
  assert.equal(book.listings[1].price, null);
  assert.equal(AuctionCatalog.buyIntel(run, current, book.listings[0].id, 'price'), false);
  assert.equal(AuctionCatalog.buyIntel(run, current, book.listings[1].id, 'price', run.cash), false);
  assert.equal(AuctionCatalog.buyIntel(run, current, book.listings[1].id, 'price'), true);
  assert.equal(AuctionCatalog.buyIntel(run, current, book.listings[1].id, 'condition'), false);
  assert.equal(AuctionCatalog.buyIntel(run, current, book.listings[2].id, 'condition'), true);
  assert.equal(run.cash, before.cash - book.listings[1].fee - book.listings[2].fee);
  assert.ok(book.listings.every(({ fee }) => fee >= 100 && fee <= 300));

  current.surveys.manifest = '留档';
  AuctionCatalog.remember(run, current);
  AuctionCatalog.open(run, 1);
  assert.equal(AuctionCatalog.open(run, index).surveys.manifest, '留档');
  assert.deepEqual(AuctionCatalog.open(run, index).items, current.items);
  const restored = copy(run);
  const intel = AuctionCatalog.program(restored, current).listings;
  restored.lotNumber = intel[1].number;
  assert.equal(AuctionCatalog.open(restored, index).startPrice, intel[1].intel.price);
  restored.lotNumber = intel[2].number;
  const arrivals = AuctionCatalog.open(restored, index).items.map(({ condition }) => condition).sort((a, b) => a.percent - b.percent);
  assert.equal(arrivals[0].name, intel[2].intel.low);
  assert.equal(arrivals.at(-1).name, intel[2].intel.high);
  restored.lotNumber = book.last + 1;
  assert.equal(AuctionCatalog.program(restored, AuctionCatalog.open(restored, index)).listings.some(({ intel }) => intel), false);
  run.cash = 105;
  assert.equal(AuctionCatalog.canEnter(run, 0), true);
  assert.equal(AuctionCatalog.open(run, 0).startPrice, 100);
});

test('market seasons rotate every four to six lots and survive a v1 save', () => {
  const run = Auction.createRun('catalog-calendar');
  run.cash = 39000;
  MarketSeasons.hydrate(run);
  const quarter = [];
  for (let number = 1; number <= 60;) {
    const current = MarketSeasons.at(run, number);
    assert.equal(current.first, number);
    assert.ok(current.last - number >= 3 && current.last - number <= 5);
    if (quarter.length) assert.notEqual(current.key, quarter.at(-1));
    quarter.push(current.key);
    for (let lot = number; lot <= current.last; lot++) assert.equal(MarketSeasons.at(run, lot).key, current.key);
    number = current.last + 1;
  }
  assert.equal(new Set(quarter).size, 4);
  for (let number = 1; number <= 22;) {
    const window = AuctionCatalog.session(run, number);
    assert.equal(window.first, number);
    assert.ok([3, 4].includes(window.last - number + 1));
    number = window.last + 1;
  }
  const round = AuctionCatalog.open(run, 3);
  const upcoming = AuctionCatalog.program(run, round).listings[1];
  assert.equal(AuctionCatalog.buyIntel(run, round, upcoming.id, 'price'), true);
  const key = 'container-auction.run.v1';
  const stored = JSON.stringify({ version: 1, clock: 1000, run, round: { ...round, revealed: [] } });
  const localStorage = { getItem: (name) => name === key ? stored : null };
  const save = vm.runInNewContext(`${readFileSync(path.join(__dirname, 'save-game.js'), 'utf8')}\nSaveGame`, { Auction, Empire, PawnShop, PawnLoans, MarketSeasons, localStorage });
  const loaded = save.load(400);
  assert.deepEqual(copy(loaded.run.marketCalendar), run.marketCalendar);
  assert.deepEqual(copy(AuctionCatalog.program(loaded.run, loaded.round)), AuctionCatalog.program(run, round));
});

test('rain raises dock and ocean damage, suspends consignment raids, and leaves garage odds alone', () => {
  const dry = Auction.createRun('dry');
  dry.cash = dry.peak = 45000;
  const rain = { ...copy(dry), marketCalendar: { seed: 0, first: 1 } };
  assert.equal(MarketSeasons.at(rain).key, 'rain');
  for (const index of [1, Auction.OCEAN_PORT]) {
    const baseline = Auction.createRound(dry, index, () => .60);
    const wet = Auction.createRound(rain, index, () => .60);
    assert.equal(baseline.items[0].condition.damaged, undefined);
    assert.equal(wet.items[0].condition.damaged, true);
  }
  assert.deepEqual(Auction.createRound(rain, 0, () => .6).items, Auction.createRound(dry, 0, () => .6).items);
  const { run, item, round } = prepareConsignment();
  run.marketCalendar = rain.marketCalendar;
  assert.equal(BlackConsignment.raidChance(run), 0);
  const deal = BlackConsignment.start(run, round, item.id, 500, 9000, () => 0);
  assert.equal(deal.raid, false);
  run.marketCalendar = { seed: 3, first: 1 };
  assert.equal(BlackConsignment.raidChance(run), .15);
  assert.equal(BlackConsignment.advance(run, deal.deadline).phase, 'sold');
});

test('culture heat raises suitable retail and new pawn rates while tight credit weakens auction rivals', () => {
  const normal = Auction.createRun('normal');
  const culture = { ...copy(normal), marketCalendar: { seed: 1, first: 1 } };
  const tight = { ...copy(normal), marketCalendar: { seed: 2, first: 1 } };
  const placeRetail = (run, name, icon) => {
    run.inventory = [{ id: 'sample', name, icon, value: 100, grade: { key: 'fine' }, condition: Auction.itemConditions.good, listing: { price: 300 } }];
    return PawnShop.visit(run, PawnShop.create(0), 10, middle).lines[0].budget;
  };
  assert.equal(placeRetail(culture, '青花瓷', 'vase'), Math.round(placeRetail(normal, '青花瓷', 'vase') * 1.4));
  assert.equal(placeRetail(culture, '旧唱片集', 'book'), placeRetail(normal, '旧唱片集', 'book'));
  assert.equal(placeRetail(culture, '青铜雕塑', 'vase'), placeRetail(normal, '青铜雕塑', 'vase'));
  const normalShop = PawnShop.create(0);
  const tightShop = PawnShop.create(0);
  const ordinaryLoan = PawnShop.advanceBorrower(normal, normalShop, middle);
  assert.equal(PawnShop.advanceBorrower(culture, PawnShop.create(0), middle).loan.rate - ordinaryLoan.loan.rate, 8);
  const loan = PawnShop.advanceBorrower(tight, tightShop, middle);
  assert.equal(loan.kind, 'pledge');
  assert.ok(loan.amount / loan.loan.item.value < .4);
  tight.lotNumber += 5;
  assert.equal(PawnShop.restore(tightShop, 200).borrowers.offer.amount, loan.amount);
  tight.lotNumber = 1;
  assert.equal(PawnShop.actOnPledge(normal, normalShop, ordinaryLoan.id, 'decline'), true);
  assert.equal(PawnShop.actOnPledge(tight, tightShop, loan.id, 'decline'), true);
  complete(normal, 1);
  complete(tight, 1);
  assert.equal(PawnShop.advanceBorrower(normal, normalShop, middle), null);
  assert.equal(PawnShop.advanceBorrower(tight, tightShop, middle).id, loan.id + 1);
  const baseline = Auction.createRound(normal, 0, middle);
  const conservative = Auction.createRound(tight, 0, middle);
  assert.ok(conservative.ai.every((buyer, index) => Math.abs(buyer.ceiling - baseline.ai[index].ceiling * .55) <= 1));
});

test('opponent unpacking reads the best find and virtual fine without touching the player or the lot', () => {
  const run = Auction.createRun('spectator');
  const round = Auction.createRound(run, 0, middle);
  round.items = [
    { name: '旧线缆', icon: 'box', value: 12, grade: { key: 'scrap' } },
    { name: '青花缠枝纹瓷瓶', icon: 'vase', value: 880, grade: { key: 'rare', name: '稀有' } },
    { name: '封存违禁品', icon: 'lock', value: 0, contraband: true, grade: { key: 'contraband' } },
  ];
  round.phase = 'done';
  round.leader = 'xu';
  round.price = 260;
  const cash = run.cash;
  const inventory = copy(run.inventory);
  const entries = copy(run.entries);
  const lot = copy(round);
  const report = CargoWorkbench.lookBack(round);
  assert.equal(report.best.name, '青花缠枝纹瓷瓶');
  assert.deepEqual([report.market, report.seized, report.fine, report.net], [892, true, 78, 554]);
  report.best.grade.key = 'scrap';
  assert.deepEqual(copy(round), lot);
  assert.equal(round.revealed.size, 0);
  assert.equal(run.cash, cash);
  assert.deepEqual(run.inventory, inventory);
  assert.deepEqual(run.entries, entries);
  round.leader = Auction.YOU;
  assert.equal(CargoWorkbench.lookBack(round), null);
});

test('field salvage accepts only opened, unlisted scrap from this lot and books a single exact sale', () => {
  const run = Auction.createRun('yard-salvage');
  const shop = PawnShop.create(0);
  const round = Auction.createRound(run, 0, middle);
  assert.equal(Auction.enter(run, round, 0, middle), true);
  assert.equal(Auction.playerBid(run, round, false, 1000), true);
  Auction.advance(run, round, round.deadline);
  Object.assign(round.items[0], { grade: { key: 'scrap', name: '废旧' }, value: 19 });
  assert.equal(PawnShop.salvageScrap(run, shop, '1-1', round, 1), null);
  assert.equal(Auction.reveal(run, round, 0), true);
  const item = run.inventory[0];
  const before = run.cash;
  const entryCount = run.entries.length;
  item.listing = { slot: 0, price: 20 };
  assert.equal(PawnShop.salvageScrap(run, shop, item.id, round, 2), null);
  item.listing = null;
  run.repair = { itemId: item.id };
  assert.equal(PawnShop.salvageScrap(run, shop, item.id, round, 3), null);
  run.repair = null;
  item.forged = { estimate: 800 };
  assert.equal(PawnShop.salvageScrap(run, shop, item.id, round, 4), null);
  delete item.forged;
  item.grade.key = 'common';
  assert.equal(PawnShop.salvageScrap(run, shop, item.id, round, 5), null);
  item.grade.key = 'scrap';
  assert.equal(run.cash, before);
  assert.equal(run.entries.length, entryCount);
  const expected = { count: 1, amount: 14, profit: 14 - Auction.invested(item) };
  assert.deepEqual(PawnShop.salvageScrap(run, shop, item.id, round, 6), expected);
  assert.deepEqual(run.inventory, []);
  assert.equal(run.cash, before + expected.amount);
  assert.equal(run.entries.at(-1).label, '现场废品回收');
  assert.equal(run.entries.at(-1).profit, expected.profit);
  assert.equal(PawnShop.salvageScrap(run, shop, item.id, round, 7), null);
  assert.equal(run.entries.length, entryCount + 1);
});

test('SaveGame v1 persists torn cargo film and moved covers independently of opened loot', () => {
  let stored = null;
  const localStorage = { getItem: () => stored, setItem: (_, snapshot) => { stored = snapshot; } };
  const save = vm.runInNewContext(readFileSync(path.join(__dirname, 'save-game.js'), 'utf8') + '\nSaveGame',
    { Auction, Empire, PawnShop, PawnLoans, MarketSeasons, localStorage });
  assert.equal(save.load(0), null);
  const run = Auction.createRun('cargo-workbench');
  run.cash = 90_000;
  const round = Auction.createRound(run, Auction.OCEAN_PORT, middle);
  const [a, b] = round.cargo.pallets;
  assert.equal(Auction.enter(run, round, 0, middle), true);
  assert.equal(Auction.playerBid(run, round, false, 1000), true);
  Auction.advance(run, round, round.deadline);
  assert.equal(CargoWorkbench.openPallet(round, a), true);
  assert.equal(CargoWorkbench.clearCover(round, a.slots[1]), true);
  assert.equal(Auction.reveal(run, round, a.slots[0]), true);
  const layout = CargoWorkbench.layout(round);
  assert.ok(layout.every(({ id, x }) => id === 'A' ? x < 50 : x > 50));
  assert.equal(save.write(run, round, 25000, PawnShop.create(0)), 'saved');
  const restored = save.load(80_000);
  assert.equal(JSON.parse(stored).version, 1);
  assert.deepEqual(copy(CargoWorkbench.layout(restored.round)), layout);
  assert.equal(CargoWorkbench.palletOpen(restored.round, restored.round.cargo.pallets[0]), true);
  assert.equal(CargoWorkbench.palletOpen(restored.round, restored.round.cargo.pallets[1]), false);
  assert.equal(CargoWorkbench.coverCleared(restored.round, a.slots[1]), true);
  assert.equal(restored.round.revealed.has(a.slots[0]), true);
  assert.equal(restored.round.revealed.has(a.slots[1]), false);
  assert.equal(CargoWorkbench.coverCleared(restored.round, b.slots[0]), false);
  assert.equal(Auction.reveal(restored.run, restored.round, a.slots[0]), false);
  assert.equal(restored.run.inventory.length, 1);
  delete restored.round.search;
  assert.equal(CargoWorkbench.palletOpen(restored.round, restored.round.cargo.pallets[0]), true);
  assert.equal(CargoWorkbench.coverCleared(restored.round, a.slots[0]), true);
});

test('manual scanning uses authentic signal strengths and seals each committed report once', () => {
  const run = Auction.createRun('inspection-console');
  run.equipment = { scope: { charges: 2 }, detector: { charges: 2 } };
  const round = Auction.createRound(run, 0, middle);
  const item = round.items[0];
  Object.assign(item, { name: '机械怀表', icon: 'watch', grade: { key: 'rare', name: '稀有' } });
  round.scopeTarget = 0;
  assert.equal(ProTools.signalFor(item), 2);
  assert.equal(ProTools.surveyDetails(round, 'scope'), null);
  assert.deepEqual(round.surveys, {});
  assert.equal(ProTools.charges(run, 'scope'), 2);
  assert.equal(ProTools.survey(run, round, 'scope'), true);
  assert.equal(ProTools.survey(run, round, 'scope'), false);
  assert.equal(ProTools.charges(run, 'scope'), 1);
  assert.equal(round.surveys.scope, '发现【机械怀表】· 稀有');
  assert.equal(ProTools.surveyDetails(round, 'scope').item.name, item.name);
  assert.equal(ProTools.survey(run, round, 'detector'), true);
  assert.equal(ProTools.survey(run, round, 'detector'), false);
  assert.equal(ProTools.charges(run, 'detector'), 1);
  assert.equal(round.surveys.detector, '高能贵金属反应');
  assert.equal(round.surveyMeta.detector.strength, 2);
});

test('scope locks the chosen package and legacy calls still select the default high-value package', () => {
  const run = Auction.createRun('scope-index');
  run.equipment.scope = { charges: 3 };
  const lot = Auction.createRound(run, 0, middle);
  Object.assign(lot.items[0], { name: '便携胆机', icon: 'radio', value: 95 });
  Object.assign(lot.items[1], { name: '少见轮毂', icon: 'box', value: 880 });
  lot.items.slice(2).forEach((item) => { item.value = 10; });
  const fallback = { ...lot, number: 2, surveys: {} };
  assert.equal(ProTools.survey(run, lot, 'scope', 500), false);
  assert.equal(ProTools.charges(run, 'scope'), 3);
  assert.equal(ProTools.survey(run, lot, 'scope', 0), true);
  assert.equal(lot.surveyMeta.scope.index, 0);
  assert.equal(lot.surveyMeta.scope.item.icon, 'radio');
  assert.match(lot.surveys.scope, /便携胆机/);
  assert.ok(lot.surveyMeta.scope.estimate[0] <= 95 && lot.surveyMeta.scope.estimate[1] >= 95);
  const legacy = { ...lot, surveyMeta: undefined };
  assert.equal(ProTools.surveyDetails(legacy, 'scope').index, 0);
  assert.equal(ProTools.survey(run, fallback, 'scope'), true);
  assert.equal(fallback.surveyMeta.scope.index, 1);
  assert.match(fallback.surveys.scope, /少见轮毂/);
  assert.equal(ProTools.survey(run, fallback, 'scope', 0), false);
  assert.equal(ProTools.charges(run, 'scope'), 1);
});

test('detector field varies with actual appraisals even within the same signal class', () => {
  const small = { name: '旧箱', icon: 'box', grade: { key: 'common' }, value: 10 };
  const prized = { ...small, name: '碳纤维组件', value: 6200 };
  assert.equal(ProTools.signalFor(small), ProTools.signalFor(prized));
  assert.ok(ProTools.fieldStrength(prized) - ProTools.fieldStrength(small) > .3);
  assert.equal(ProTools.strongestIndex([small, prized]), 1);
  assert.equal(ProTools.strongestIndex([small, prized, { contraband: true }]), 2);
});

test('21 cleaned cells finish early and convert a 20 percent roll only for precise discovery', () => {
  const manual = counterFixture(100).run;
  const item = manual.inventory[0];
  item.condition = Auction.itemConditions.stained;
  const assisted = copy(manual);
  const timed = copy(manual);
  const job = Workshop.start(manual, item.id, 'rust', 300, 0, true);
  const cells = Array.from({ length: 21 }, (_, i) => i);
  Workshop.polish(job, cells.slice(0, 20));
  assert.equal(Workshop.finish(manual, 500, () => .20), null);
  Workshop.polish(job, [20]);
  manual.repair = copy(manual.repair);
  const precise = Workshop.finish(manual, 510, () => .20);
  assert.equal(precise.precise, true);
  assert.equal(precise.discovered, true);
  assert.equal(Workshop.finish(manual, 511, () => .20), null);
  const helper = Workshop.start(assisted, item.id, 'rust', 300, 0, true);
  Workshop.polish(helper, cells.slice(0, 20));
  assert.equal(Workshop.assist(helper), true);
  const easy = Workshop.finish(assisted, 510, () => .20);
  assert.equal(easy.assisted, true);
  assert.equal(easy.precise, false);
  assert.equal(easy.discovered, false);
  const oldJob = Workshop.start(timed, item.id, 'rust', 300, 0, true);
  delete oldJob.workMode;
  Workshop.polish(oldJob, cells);
  assert.equal(Workshop.finish(timed, 510, () => .20), null);
  assert.equal(Workshop.finish(timed, oldJob.ends, () => .20).discovered, false);
});

test('precise ordinary repairs add the exact work premium and repair advice identifies only genuine potential', () => {
  const context = vm.createContext({ Workshop, BlackConsignment });
  vm.runInContext(readFileSync(path.join(__dirname, 'pawn-view.js'), 'utf8'), context);
  const run = counterFixture(100).run;
  const item = run.inventory[0];
  Object.assign(item, { name: '怀表', baseValue: 600, value: 360, condition: Auction.itemConditions.worn });
  const advice = context.worthwhileRepair(item);
  assert.equal(advice.discovery, false);
  assert.equal(advice.lift, advice.value - advice.fee - 360);
  assert.doesNotMatch(context.stockAdvice(run, item), /暗藏|鉴真/);
  const stained = { ...item, listing: null, condition: Auction.itemConditions.stained, value: 210 };
  assert.equal(context.worthwhileRepair(stained).discovery, true);
  assert.match(context.stockAdvice(run, stained), /疑似暗藏款/);
  assert.equal(context.worthwhileRepair({ ...stained, grade: { key: 'scrap' } }), null);
  assert.equal(context.worthwhileRepair({ ...stained, grade: { key: 'fine' } }).discovery, false);
  const job = Workshop.start(run, item.id, 'repair', 300, 0, true);
  Workshop.polish(job, Array.from({ length: 21 }, (_, index) => index));
  const receipt = Workshop.finish(run, 400, () => { throw new Error('worn item has no discovery roll'); });
  assert.equal(receipt.premium, Math.round(job.method.value * .10));
  assert.equal(item.value, job.method.value + receipt.premium);
  assert.equal(Workshop.latestResult(run).premium, receipt.premium);
});

test('named collectibles use distinct material artwork in place of generic emblems', () => {
  const cases = [
    ['原木工坊椅', 'chair', 'furniture'], ['发烧级推挽胆机', 'radio', 'radio'],
    ['名车原厂轮毂组', 'box', 'vehicle'], ['满绿翡翠玉牌', 'vase', 'jade'],
    ['手工足金缠花项链', 'watch', 'jewel'], ['成套工具箱', 'box', 'toolbox'],
    ['退役名车碳纤维组件', 'box', 'carbon'], ['精铸合金悬架组件', 'box', 'suspension'],
    ['旧款跑车仪表组', 'box', 'gauge'],
  ];
  for (const [name, icon, expected] of cases) {
    assert.match(CollectibleArt.markup({ name, icon, grade: { key: 'fine' } }, () => ''), new RegExp('data-relic="' + expected + '"'));
  }
});

test('bait shifts a real bill to a rival and their grudge can make the next drop backfire', () => {
  const { run, round } = liveAuction();
  const before = run.rivalry.wallets.fang.bankroll;
  round.items = [{ contraband: true, grade: { key: 'contraband' }, value: 0 }];
  assert.equal(Auction.bait(run, round, 500), true);
  assert.equal(Auction.drop(run, round, 600, () => 0), true);
  assert.equal(round.leader, 'fang');
  Auction.advance(run, round, round.deadline);
  const record = run.rivalry.wallets.fang;
  assert.equal(record.bankroll, before - round.price - Math.ceil(round.price * .30));
  assert.equal(record.grudge, 2);
  assert.equal(record.trust, -1);
  assert.equal(round.opponentOutcome.trapped, true);
  assert.equal(run.cash, Auction.STARTING_CASH);
  run.lotNumber++;
  const next = liveAuction(run).round;
  assert.equal(next.ai[1].attitude, 'wary');
  assert.equal(Auction.bait(run, next, 500), true);
  assert.equal(Auction.drop(run, next, 600, () => .47), true);
  assert.equal(next.bait.backfire, true);
  Auction.advance(run, next, next.deadline);
  assert.equal(next.phase, 'reveal');
  assert.equal(run.cash, Auction.STARTING_CASH - next.price);
});

test('snipe accepts only the final two seconds, extends the clock and alerts recurring opponents', () => {
  const { run, round } = liveAuction();
  assert.equal(Auction.snipe(run, round, round.deadline - 2001), false);
  const time = round.deadline - 1800;
  assert.equal(Auction.snipe(run, round, time), true);
  assert.equal(round.deadline, time + 5000);
  assert.equal(round.ai.find(({ id }) => id === 'xu').passed, true);
  assert.equal(Auction.snipe(run, round, round.deadline - 1000), false);
  run.lotNumber = 2;
  const second = liveAuction(run).round;
  assert.equal(Auction.snipe(run, second, second.deadline - 1000), true);
  run.lotNumber = 3;
  const third = liveAuction(run).round;
  assert.equal(third.alertTable, true);
  Auction.snipe(run, third, third.deadline - 1000);
  assert.equal(third.ai.find(({ id }) => id === 'xu').passed, false);
});

test('a buried compartment is uncovered physically, rejects a wrong code and reveals the hidden rare once', () => {
  const run = Auction.createRun('cache');
  run.lotNumber = 3;
  const round = Auction.createRound(run, 0, middle, { price: 100, source: { title: '破产冷链柜' } });
  Auction.enter(run, round, 0, middle);
  Auction.playerBid(run, round, false, 1000);
  Auction.advance(run, round, round.deadline);
  const { index, year, state } = round.cache;
  assert.equal(state, 'buried');
  assert.equal(Auction.unlockCache(round, 'dial', '003', middle), false);
  assert.equal(CargoWorkbench.clearCover(round, index), true);
  assert.equal(Auction.reveal(run, round, index), false);
  assert.equal(Auction.unlockCache(round, 'dial', '000', middle), 'incorrect');
  assert.equal(Auction.unlockCache(round, 'dial', String(year).slice(-2) + '3', middle), 'open');
  assert.equal(Auction.reveal(run, round, index), true);
  assert.equal(Auction.reveal(run, round, index), false);
  assert.equal(run.inventory[0].grade.key, 'rare');
  assert.equal(run.inventory[0].condition.key, 'perfect');
});

test('red seal can settle at the lesser fine or confiscate exactly the current container cargo', () => {
  for (const [choice, rng, total, fine] of [['shroud', middle, 1, 12], ['risk', () => 0, 0, 48]]) {
    const { run, round } = liveAuction();
    round.items = [round.items[0], { contraband: true, value: 0, grade: { key: 'contraband' } }];
    round.price = 100;
    round.leader = 'you';
    Auction.advance(run, round, round.deadline);
    assert.equal(Auction.reveal(run, round, 0), true);
    assert.equal(Auction.flagRedSeal(round, 1, 0), true);
    assert.equal(Auction.reveal(run, round, 1), false);
    assert.equal(Auction.resolveRedSeal(run, round, choice, 1000, rng), true);
    assert.equal(Auction.resolveRedSeal(run, round, choice, 1001, rng), false);
    assert.equal(run.inventory.length, total);
    assert.equal(run.cash, 900 - fine);
    assert.equal(round.intake.count, total);
    assert.equal(Auction.blackBanRounds(run) > 0, choice === 'risk');
  }
});

test('workshop fast strokes damage glaze and hand-aligned parts earn a better finish', () => {
  const damaged = counterFixture(100).run;
  const item = damaged.inventory[0];
  Object.assign(item, { condition: Auction.itemConditions.stained, baseValue: 600, value: 210 });
  const rust = Workshop.start(damaged, item.id, 'rust', 0, 0, true);
  for (let i = 0; i < 5; i++) Workshop.scrub(rust, [Workshop.weakCells[0]], 2);
  const ruined = Workshop.finish(damaged, rust.ends, () => 0);
  assert.equal(ruined.damaged, true);
  assert.equal(ruined.discovered, false);
  assert.equal(ruined.item.value, 210);
  for (const misaligned of [false, true]) {
    const { run } = counterFixture(100);
    const piece = run.inventory[0];
    Object.assign(piece, { condition: Auction.itemConditions.worn, baseValue: 600, value: 360 });
    const job = Workshop.start(run, piece.id, 'repair', 0, 0, true);
    Workshop.alignmentTargets.forEach((goal, index) => Workshop.align(job, index, misaligned ? goal + 16 : goal));
    const joined = Workshop.finish(run, 100, middle);
    assert.equal(joined.misaligned, misaligned);
    assert.equal(joined.item.condition.key, misaligned ? 'restored' : 'pristine');
    assert.equal(joined.premium > 0, !misaligned);
  }
});

test('forge price, estimate and exposure come from the chosen commission', () => {
  const secure = Workshop.forgeProfile({ greed: 20, disguise: 100 });
  const reckless = Workshop.forgeProfile({ greed: 100, disguise: 0 });
  assert.ok(secure.fee > reckless.fee && secure.multiplier < reckless.multiplier && secure.exposure < reckless.exposure);
  const { run } = counterFixture(100);
  const item = run.inventory[0];
  Object.assign(item, { counterfeit: true, declaredValue: 1600 });
  const job = Workshop.start(run, item.id, 'forge', 0, 0, true, reckless);
  assert.equal(Workshop.finish(run, job.ends).item.forged.exposure, reckless.exposure);
  assert.equal(run.cash, Auction.STARTING_CASH - reckless.fee);
});

test('pledge optics need the right zone and light, and only a proper accusation earns the fake', () => {
  const run = Auction.createRun('macro');
  const shop = PawnShop.create(0);
  const offer = PawnLoans.propose(1, () => 0);
  shop.borrowers.offer = offer;
  assert.equal(PawnShop.actOnPledge(run, shop, 1, 'inspect'), true);
  const { target } = PawnLoans.optics(offer);
  assert.equal(PawnLoans.scan(offer, target, false).detail, false);
  assert.equal(PawnShop.actOnPledge(run, shop, 1, 'cite', 0, 'detail'), false);
  for (const x of [1, 12, 23, 34]) PawnShop.actOnPledge(run, shop, 1, 'scan', 0, { x, grazing: true });
  assert.equal(offer.patience, 2);
  assert.equal(offer.expiresAt, undefined);
  assert.equal(PawnShop.actOnPledge(run, shop, 1, 'scan', 0, { x: target, grazing: true }), true);
  assert.equal(PawnShop.actOnPledge(run, shop, 1, 'cite', 0, 'detail'), true);
  assert.equal(offer.state, 'proved');
  assert.equal(run.inventory[0].counterfeit, true);
  assert.equal(run.cash, Auction.STARTING_CASH);
});

test('live consignment pays on the spot or confiscates once when pressure crosses the limit', () => {
  for (const seize of [false, true]) {
    const run = Auction.createRun('pressure');
    run.cash = 20_000;
    run.inventory.push({ id: 'fake', name: '游戏寄售品', cost: 100, value: 20, forged: { estimate: 4000, exposure: 1 } });
    const round = Auction.createRound(run, 0, middle);
    const listing = BlackConsignment.start(run, round, 'fake', 600, 0, middle, { live: true });
    BlackConsignment.advance(run, 2400);
    assert.equal(listing.price, 600);
    if (seize) {
      BlackConsignment.decide(run, 'press', 2500);
      assert.ok(listing.price > 600);
      BlackConsignment.advance(run, 3700);
      BlackConsignment.decide(run, 'press', 3800);
    } else BlackConsignment.decide(run, 'cashout', 2500);
    assert.equal(listing.phase, seize ? 'seized' : 'sold');
    assert.equal(run.cash, seize ? 18_800 : 20_600);
    assert.equal(run.inventory.length, 0);
    assert.equal(BlackConsignment.decide(run, 'cashout', 3000), null);
  }
});

test('collector pays above shelf price for a complete set and removes the whole set atomically', () => {
  const run = Auction.createRun('set-sale');
  for (const [index, name] of ['胶片旁轴相机', '复古胆机', '签名版画'].entries()) {
    run.inventory.push({ id: String(index), name, icon: 'box', value: 100, cost: 55, grade: { key: 'fine' },
      condition: Auction.itemConditions.good, listing: { price: 100 } });
  }
  const shop = PawnShop.create(0);
  shop.customerIndex = 0;
  const offer = PawnShop.visit(run, shop, 100, middle);
  assert.equal(offer.bundle, '经典光学套组');
  assert.equal(offer.amount, 375);
  assert.equal(PawnShop.accept(run, shop, offer.id, 101).profit, 210);
  assert.equal(run.inventory.length, 0);
  assert.equal(run.cash, Auction.STARTING_CASH + 375);
});

test('a seasonal museum exhibition doubles income and lifts matching bidders only in its own season', () => {
  const run = Auction.createRun('seasonal-gallery');
  MarketSeasons.hydrate(run);
  while (MarketSeasons.at(run).key !== 'culture') run.lotNumber++;
  run.museum.items.push(...['青花小瓶', '油画'].map((name, id) => ({
    id: String(id), name, icon: id === 0 ? 'vase' : 'picture', value: 1000, grade: { key: 'rare' },
  })));
  const base = Museum.estimate(run);
  assert.equal(Museum.exhibition(run).ready, true);
  assert.equal(Museum.activateExhibition(run), true);
  assert.deepEqual(Museum.estimate(run), { tickets: base.tickets * 2, sponsors: base.sponsors * 2 });
  assert.equal(Museum.demand(run, run.museum.items[0]), 1.22);
  run.lotNumber = MarketSeasons.at(run).last + 1;
  assert.equal(Museum.demand(run, run.museum.items[0]), 1);
  assert.deepEqual(Museum.estimate(run), base);
});

test('v1 restores a locked compartment, rival memory and the remaining red-seal window', () => {
  const { run, round } = liveAuction();
  round.leader = 'you';
  round.items[1] = { name: '红封件', icon: 'lock', contraband: true, value: 0, grade: { key: 'contraband', name: '违禁' } };
  Auction.advance(run, round, round.deadline);
  round.cache = { index: 0, year: 1984, code: 841, state: 'buried', force: 0 };
  CargoWorkbench.clearCover(round, 0);
  assert.equal(Auction.unlockCache(round, 'pry', 'steady'), 'progress');
  assert.equal(Auction.flagRedSeal(round, 1, 25000), true);
  run.rivalry.wallets.fang.grudge = 3;
  const shop = PawnShop.create(25000);
  shop.borrowers.offer = PawnLoans.propose(++shop.borrowers.visitId, () => 0);
  PawnShop.actOnPledge(run, shop, 1, 'inspect');
  PawnShop.actOnPledge(run, shop, 1, 'scan', 0, { x: 66, grazing: true });
  const context = vm.createContext({ Auction, MarketSeasons, Empire, PawnLoans, PawnShop, localStorage: {
    value: null, getItem() { return this.value; }, setItem(_, value) { this.value = value; },
  } });
  vm.runInContext(readFileSync(path.join(__dirname, 'save-game.js'), 'utf8') + '\nthis.save = SaveGame;', context);
  assert.equal(context.save.write(run, round, 25000, shop), 'saved');
  const saved = context.save.load(3000);
  assert.equal(saved.round.cache.force, 1);
  assert.equal(saved.round.cache.state, 'locked');
  assert.equal(saved.round.redSeal.until - 3000, 15000);
  assert.equal(saved.run.rivalry.wallets.fang.grudge, 3);
  assert.equal(saved.market.borrowers.offer.examined, true);
  assert.equal(saved.market.borrowers.offer.expiresAt, undefined);
});

test('a failed visual accusation damages reputation, while a discounted genuine buyout books once', () => {
  for (const action of ['cite', 'buyout']) {
    const run = Auction.createRun('genuine-pledge');
    run.cash = 3000;
    const shop = PawnShop.create(0);
    const offer = PawnLoans.propose(++shop.borrowers.visitId, middle);
    shop.borrowers.offer = offer;
    PawnShop.actOnPledge(run, shop, 1, 'inspect');
    const { target } = PawnLoans.optics(offer);
    PawnShop.actOnPledge(run, shop, 1, 'scan', 0, { x: target, grazing: true });
    const quote = PawnLoans.buyoutQuote(offer);
    assert.equal(PawnShop.actOnPledge(run, shop, 1, action, 0, 'detail'), true);
    assert.equal(offer.state, action === 'cite' ? 'insulted' : 'bought');
    assert.equal(PawnShop.actOnPledge(run, shop, 1, action, 0, 'detail'), false);
    assert.equal(run.inventory.length, Number(action === 'buyout'));
    assert.equal(PawnLoans.reputationRounds(run), action === 'cite' ? 3 : 0);
    assert.equal(run.cash, 3000 - (action === 'buyout' ? quote : 0));
  }
});
