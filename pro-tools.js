'use strict';

const ProTools = ((auction, market, marine) => {
  const LIMIT = 3;
  const catalog = {
    scope: { name: '工业纤维窥镜', short: '窥镜', icon: 'eye', price: 180, refill: 35,
      description: '开拍前对准一件包裹，查看里面的物件和估价区间。' },
    detector: { name: '高灵敏金属探测仪', short: '探测仪', icon: 'tool', price: 120, refill: 24,
      description: '开拍前测出箱内最强的金属或机械信号。' },
    tactic: { name: '心理震慑牌', short: '震慑牌', icon: 'gavel', price: 90, refill: 18,
      description: '加价三阶，基础威慑成功率 75%。场馆、连胜和馆藏可增强威慑。' },
    loupe: { name: '金牌鉴定放大镜', short: '放大镜', icon: 'search', price: 160, refill: 30,
      description: '看穿在场顾客的预算上限，再按上限定价。' },
    manifest: { name: '报关清单扫描器', short: '清单', icon: 'receipt', price: 900, refill: 180, ocean: true,
      description: '远洋港口专用。查出每托的申报类别和件数。' },
    thermal: { name: '集装箱红外测温枪', short: '测温', icon: 'radio', price: 650, refill: 140, ocean: true,
      description: '远洋港口专用。读出各托的温区，预估热损和冷凝风险。' },
  };
  const surveys = ['scope', 'detector', 'manifest', 'thermal'];
  const machineIcons = ['camera', 'radio', 'watch'];
  const precious = ['rare', 'legend'];
  const signalText = ['微弱杂铁', '中度机电', '高能贵金属反应'];

  const charges = (run, id) => run.equipment[id]?.charges ?? 0;
  const canUse = (run, round, id) => charges(run, id) > 0 && run.equipment[id].lastLot !== round.number;
  const trialAvailable = (run, round, id) => Boolean(run.onboarding && !run.onboarding.trial
    && round.number === 1 && round.phase === 'ready' && ['scope', 'detector'].includes(id) && !round.surveys[id]);

  const surveyAvailable = (run, round, id) => surveys.includes(id) && round.phase === 'ready'
    && (!catalog[id].ocean || round.cargo) && !round.surveys[id] && (trialAvailable(run, round, id) || canUse(run, round, id));

  function supplyCost(run, id) {
    const tool = catalog[id];
    if (!Object.hasOwn(catalog, id)) return null;
    if (!run.equipment[id]) return tool.price;
    return charges(run, id) < LIMIT ? tool.refill : null;
  }

  function supply(run, id, reserved = 0) {
    const amount = supplyCost(run, id);
    if (amount === null || amount > run.cash - reserved) return false;
    const owned = run.equipment[id];
    if (owned) owned.charges += 1;
    else run.equipment[id] = { charges: LIMIT, lastLot: null };
    auction.post(run, { lot: 0, venue: '工具柜' }, `${owned ? '耗材补给' : '购置工具'} · ${catalog[id].name}`, -amount, -amount);
    return true;
  }

  function signal(item) {
    if (item.contraband) return 2;
    if ((item.icon === 'watch' && precious.includes(item.grade.key)) || item.name === '景泰蓝花瓶') return 2;
    return item.grade.key !== 'scrap' && (machineIcons.includes(item.icon) || item.name === '成套工具箱') ? 1 : 0;
  }

  function fieldStrength(item) {
    if (item.contraband) return 1;
    const material = signal(item);
    const worth = Math.log2(1 + Math.max(0, item.value ?? 0) / 30) / 11;
    return Math.min(.98, .12 + .19 * material + .54 * Math.min(1, worth));
  }

  function strongestIndex(items) {
    return items.reduce((best, item, index) => best < 0 || fieldStrength(item) > fieldStrength(items[best]) ? index : best, -1);
  }

  const scopeSummary = (item) => `发现【${item.name}】· ${item.grade.name}`;
  const valueOf = (item) => item.value ?? item.baseValue ?? 0;
  function defaultScope(round) {
    if (round.items[round.scopeTarget]) return round.scopeTarget;
    return round.items.reduce((best, item, index) => best < 0 || valueOf(item) > valueOf(round.items[best]) ? index : best, -1);
  }

  function valueBand(item) {
    const value = valueOf(item);
    const step = value >= 1000 ? 100 : value >= 100 ? 20 : 5;
    return [Math.floor(value * .8 / step) * step, Math.ceil(value * 1.2 / step) * step];
  }

  function read(round, id, selected) {
    if (id === 'scope') {
      const index = selected ?? defaultScope(round);
      const hidden = round.items[index];
      const { name, icon, grade, contraband } = hidden;
      return { summary: scopeSummary(hidden), index, estimate: contraband ? null : valueBand(hidden), item: {
        name, icon, grade: { key: grade.key, name: grade.name }, contraband: Boolean(contraband),
      } };
    }
    if (id === 'detector') {
      const readings = round.items.map(signal);
      const irregular = Boolean(round.venue.black && (round.items.some((item) => item.contraband) || readings.filter((value) => value === 2).length >= 2));
      const strength = Math.max(...readings);
      return { summary: signalText[strength] + (irregular ? ' · 信号异常' : ''), strength, irregular, index: strongestIndex(round.items) };
    }
    const pallets = round.cargo.pallets.map((pallet) => {
      if (id === 'manifest') return { id: pallet.id, label: marine.palletManifest(round, pallet) };
      const temperature = pallet.reading.includes('高温') ? 'hot' : pallet.reading.includes('冷凝') ? 'cold' : 'mild';
      return { id: pallet.id, label: pallet.reading, temperature };
    });
    return { summary: id === 'manifest' ? marine.manifest(round) : marine.temperature(round), pallets };
  }

  function surveyDetails(round, id) {
    if (!round.surveys[id]) return null;
    const stored = round.surveyMeta?.[id];
    if (id === 'scope' && !Number.isInteger(stored?.index)) {
      const index = round.items.findIndex((item) => scopeSummary(item) === round.surveys.scope);
      return read(round, id, index >= 0 ? index : undefined);
    }
    if (id === 'detector' && stored && !Number.isInteger(stored.index)) return { ...stored, index: strongestIndex(round.items) };
    return stored ?? read(round, id);
  }

  function survey(run, round, id, targetIndex) {
    if (!surveyAvailable(run, round, id)) return false;
    if (id === 'scope' && targetIndex !== undefined && (!Number.isInteger(targetIndex) || !round.items[targetIndex])) return false;
    const trial = trialAvailable(run, round, id);
    const details = read(round, id, targetIndex);
    (round.surveyMeta ??= {})[id] = details;
    round.surveys[id] = details.summary;
    if (trial) run.onboarding.trial = id;
    else {
      const gear = run.equipment[id];
      gear.charges -= 1;
      gear.lastLot = round.number;
    }
    return true;
  }

  function intimidate(run, round, now, rng) {
    if (!canUse(run, round, 'tactic') || !auction.tacticalBid(run, round, now, rng)) return false;
    const gear = run.equipment.tactic;
    gear.charges -= 1;
    gear.lastLot = round.number;
    return true;
  }

  function inspect(run, shop, id, now) {
    if (!charges(run, 'loupe') || !market.inspect(run, shop, id, now)) return false;
    run.equipment.loupe.charges -= 1;
    return true;
  }

  return { LIMIT, catalog, surveys, charges, canUse, supplyCost, supply, trialAvailable, surveyAvailable, survey, surveyDetails, signalFor: signal, fieldStrength, strongestIndex, intimidate, inspect };
})(typeof module !== 'undefined' && module.exports ? require('./auction.js') : Auction,
  typeof module !== 'undefined' && module.exports ? require('./pawn-shop.js') : PawnShop,
  typeof module !== 'undefined' && module.exports ? require('./marine-cargo.js') : MarineCargo);

if (typeof module !== 'undefined' && module.exports) module.exports = ProTools;
