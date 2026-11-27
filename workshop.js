'use strict';

const Workshop = ((economy) => {
  const methods = [
    { id: 'clean', name: '超声清洗', result: 'restored', duration: 2200, material: 15, rate: .045 },
    { id: 'rust', name: '深度除锈', condition: 'stained', result: 'pristine', duration: 3200, material: 24, rate: .065 },
    { id: 'repair', name: '精密修复', condition: 'worn', result: 'pristine', duration: 3200, material: 30, rate: .075 },
  ];
  const feeFor = (baseValue, { material, rate }) => Math.min(150, Math.max(20, Math.round(material + baseValue * rate)));
  const counterfeit = (item) => item.counterfeit || (item.grade.key === 'scrap' && item.name.startsWith('赝品 · '));
  const hasDiscovery = (item) => !counterfeit(item) && item.condition.key === 'stained' && ['scrap', 'common'].includes(item.grade.key);
  const surface = { columns: 6, rows: 4, duration: 5000 };

  function options(item) {
    if (item?.forged) return [];
    if (item && counterfeit(item)) return [{ id: 'forge', name: '工匠做旧·伪造证书', duration: 4600, fee: 110 }];
    if (!item?.condition.damaged) return [];
    return methods.filter((method) => !method.condition || method.condition === item.condition.key).map((method) => {
      const condition = economy.itemConditions[method.result];
      return { ...method, condition, fee: feeFor(item.baseValue, method), value: economy.valueFor(item.baseValue, condition) };
    });
  }

  function start(run, id, methodId, now, reserved = 0, interactive = false) {
    if (run.repair) return null;
    const item = run.inventory.find((item) => item.id === id);
    const method = options(item).find((method) => method.id === methodId);
    if (!method || method.fee > run.cash - reserved) return null;
    const handwork = interactive && method.id !== 'forge';
    const job = { itemId: id, method, began: now, ends: now + (handwork ? surface.duration : method.duration) };
    if (handwork) job.polished = [];
    run.repair = job;
    item.repairCost = (item.repairCost ?? 0) + method.fee;
    economy.post(run, { lot: item.lot, venue: item.venue }, `工坊 · ${method.name}`, -method.fee);
    return job;
  }

  function polish(job, cells) {
    if (!job || job.method.id === 'forge') return 0;
    const marks = new Set(job.polished ?? []);
    const previous = marks.size;
    for (const cell of cells) {
      if (Number.isInteger(cell) && cell >= 0 && cell < surface.columns * surface.rows) marks.add(cell);
    }
    if (marks.size === previous) return 0;
    job.polished = [...marks];
    return marks.size - previous;
  }

  function finish(run, now, rng = Math.random) {
    const job = run.repair;
    if (!job || now < job.ends) return null;
    run.repair = null;
    const item = run.inventory.find((item) => item.id === job.itemId);
    if (!item) return null;
    const before = item.value;
    if (job.method.id === 'forge') {
      item.listing = null;
      item.forged = { estimate: Math.max(1000, Math.round((item.declaredValue ?? 1100) * 2.2)) };
      return { item, before, forged: true };
    }
    const discovered = hasDiscovery(item) && rng() < .15;
    if (discovered) {
      const key = rng() < .80 ? 'rare' : 'legend';
      Object.assign(item, economy.reappraise(key, item.scale, rng));
      item.name += key === 'legend' ? ' · 馆藏印记' : ' · 名家落款';
    }
    item.condition = job.method.condition;
    item.value = economy.valueFor(item.baseValue, item.condition);
    economy.trackWorth(run);
    run.workshopResult = { itemId: item.id, before, discovered };
    return { item, before, discovered };
  }

  function latestResult(run) {
    const result = run.workshopResult;
    if (!result || !Number.isFinite(result.before) || typeof result.discovered !== 'boolean') return null;
    const item = run.inventory.find(({ id }) => id === result.itemId);
    return item ? { ...result, item } : null;
  }

  return { options, start, finish, hasDiscovery, surface, polish, latestResult };
})(typeof module !== 'undefined' && module.exports ? require('./auction.js') : Auction);

if (typeof module !== 'undefined' && module.exports) module.exports = Workshop;
