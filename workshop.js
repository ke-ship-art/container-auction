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
  const surface = { columns: 6, rows: 4, duration: 5000, precision: .85 };
  const cellCount = surface.columns * surface.rows;
  const coverage = (job) => (job.polished?.length ?? 0) / cellCount;
  const weakCells = [5, 18];
  const alignmentTargets = [24, 67, 43];
  const precise = (job) => job.workMode === 'hand' && (job.damage ?? 0) < 2
    && (coverage(job) >= surface.precision || job.alignment?.every((fit) => fit !== null && fit <= 5));

  function forgeProfile(config) {
    const normalize = (value) => Number.isFinite(value) ? Math.min(100, Math.max(0, Math.round(value))) : 50;
    const greed = normalize(config.greed);
    const disguise = normalize(config.disguise);
    return { greed, disguise, fee: 65 + Math.round(disguise * 2.3) + Math.round(greed * .35),
      multiplier: 1.35 + greed * .018, exposure: Math.max(.05, (.50 + greed * .006 - disguise * .009)) };
  }

  function options(item) {
    if (item?.forged) return [];
    if (item && counterfeit(item)) return [{ id: 'forge', name: '工匠做旧·伪造证书', duration: 4600, fee: 110 }];
    if (!item?.condition.damaged) return [];
    return methods.filter((method) => !method.condition || method.condition === item.condition.key).map((method) => {
      const condition = economy.itemConditions[method.result];
      return { ...method, condition, fee: feeFor(item.baseValue, method), value: economy.valueFor(item.baseValue, condition) };
    });
  }

  function repairProspect(item) {
    if (!item?.condition?.damaged || item.grade.key === 'scrap') return null;
    return options(item).reduce((best, method) => {
      if (method.id === 'forge') return best;
      const lift = method.value - item.value - method.fee;
      if (lift <= (best?.lift ?? 0)) return best;
      return { value: method.value, fee: method.fee, lift, discovery: hasDiscovery(item) };
    }, null);
  }

  function start(run, id, methodId, now, reserved = 0, interactive = false, config) {
    if (run.repair) return null;
    const item = run.inventory.find((item) => item.id === id);
    const method = options(item).find((method) => method.id === methodId);
    const profile = method?.id === 'forge' && config ? forgeProfile(config) : null;
    if (profile) method.fee = profile.fee;
    if (!method || method.fee > run.cash - reserved) return null;
    const handwork = interactive && method.id !== 'forge';
    const time = handwork ? (method.id === 'repair' ? 16000 : surface.duration) : method.duration;
    const job = { itemId: id, method, began: now, ends: now + time };
    if (handwork) { job.polished = []; job.workMode = 'hand'; }
    if (handwork && method.id === 'repair') job.alignment = alignmentTargets.map(() => null);
    if (handwork && method.id !== 'repair') job.damage = 0;
    if (profile) job.profile = profile;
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
      if (Number.isInteger(cell) && cell >= 0 && cell < cellCount) marks.add(cell);
    }
    if (marks.size === previous) return 0;
    job.polished = [...marks];
    return marks.size - previous;
  }

  function scrub(job, cells, speed = 0) {
    if (!job || job.alignment || job.method.id === 'forge' || job.workMode === 'assisted') return 0;
    const previous = job.damage ?? 0;
    if (speed > .75 && weakCells.some((cell) => cells.includes(cell))) job.damage = Math.min(6, previous + 1);
    return polish(job, cells) || Number(job.damage !== undefined && job.damage !== previous);
  }

  function align(job, part, position) {
    if (!job?.alignment || job.workMode === 'assisted' || !Number.isInteger(part) || alignmentTargets[part] === undefined
      || !Number.isFinite(position) || position < 0 || position > 100) return null;
    const error = Math.abs(alignmentTargets[part] - position);
    job.alignment[part] = error;
    return { error, fixed: error <= 5 };
  }

  function assist(job) {
    if (!job || job.method.id === 'forge' || !Array.isArray(job.polished) || precise(job) || job.workMode === 'assisted') return false;
    job.workMode = 'assisted';
    return true;
  }

  function remaining(job, now) {
    if (precise(job) || job.workMode === 'assisted' || job.alignment?.every((fit) => fit !== null)) return Math.max(0, job.began - now);
    return Math.max(0, job.ends - now);
  }

  function finish(run, now, rng = Math.random) {
    const job = run.repair;
    if (!job || remaining(job, now) > 0) return null;
    run.repair = null;
    const item = run.inventory.find((item) => item.id === job.itemId);
    if (!item) return null;
    const before = item.value;
    if (job.method.id === 'forge') {
      item.listing = null;
      item.forged = { estimate: Math.max(1000, Math.round((item.declaredValue ?? 1100) * (job.profile?.multiplier ?? 2.2))),
        ...(job.profile ? { greed: job.profile.greed, disguise: job.profile.disguise, exposure: job.profile.exposure } : {}) };
      return { item, before, forged: true };
    }
    const handFinish = precise(job);
    const hiddenMark = hasDiscovery(item);
    const damaged = (job.damage ?? 0) >= 3;
    const misaligned = !handFinish && job.alignment?.some((fit) => fit === null || fit > 12) && job.workMode === 'hand';
    const discovered = !damaged && hiddenMark && rng() < (handFinish ? .30 : .15);
    if (discovered) {
      const key = rng() < .80 ? 'rare' : 'legend';
      Object.assign(item, economy.reappraise(key, item.scale, rng));
      item.name += key === 'legend' ? ' · 馆藏印记' : ' · 名家落款';
    }
    item.condition = damaged ? economy.itemConditions[job.damage >= 5 ? 'stained' : 'worn']
      : misaligned ? economy.itemConditions.restored : job.method.condition;
    const appraisal = economy.valueFor(item.baseValue, item.condition);
    const premium = handFinish && !hiddenMark ? Math.round(appraisal * .10) : 0;
    item.value = appraisal + premium;
    economy.trackWorth(run);
    const receipt = { before, discovered, precise: handFinish, premium, assisted: job.workMode === 'assisted', damaged, misaligned: Boolean(misaligned) };
    run.workshopResult = { itemId: item.id, ...receipt };
    return { item, ...receipt };
  }

  function latestResult(run) {
    const result = run.workshopResult;
    if (!result || !Number.isFinite(result.before) || typeof result.discovered !== 'boolean') return null;
    const item = run.inventory.find(({ id }) => id === result.itemId);
    return item ? { ...result, item } : null;
  }

  return { options, start, finish, hasDiscovery, repairProspect, surface, coverage, remaining, polish, scrub, weakCells,
    align, alignmentTargets, forgeProfile, assist, latestResult };
})(typeof module !== 'undefined' && module.exports ? require('./auction.js') : Auction);

if (typeof module !== 'undefined' && module.exports) module.exports = Workshop;
