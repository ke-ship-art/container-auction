'use strict';

const MarketSeasons = (() => {
  const seasons = [
    { key: 'rain', name: '台风暴雨季', short: '台风暴雨', detail: '码头与远洋货物受损概率 ×1.35，黑市寄售缉查率降至 0%。', damage: 1.35, raidChance: 0 },
    { key: 'culture', name: '盛世文博热', short: '盛世文博', detail: '瓷器、书画与古籍求购预算 +40%，新签当票利率 +8 个百分点。', cultureBudget: 1.4, rateBonus: 8 },
    { key: 'tight', name: '银根紧缩期', short: '银根紧缩', detail: '竞拍对手预算 −45%。抵押申请通常每轮更新，申请本金为参考价的 25%–40%。', bidderBudget: .55, borrowerInterval: 1, ltv: [25, 40] },
    { key: 'trade', name: '风调雨顺·商贸盛景', short: '商贸盛景', detail: '货况、对手预算、典当利率与黑市巡查按常规运行。' },
  ];

  function hash(value) {
    let number = 2166136261;
    for (const char of String(value)) number = Math.imul(number ^ char.codePointAt(0), 16777619);
    return number >>> 0;
  }

  function random(seed) {
    let state = seed >>> 0;
    return () => ((state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296);
  }

  function hydrate(run, first = 1) {
    run.marketCalendar ??= { seed: hash(run.id), first };
    return run.marketCalendar;
  }

  function at(run, lot = run.lotNumber) {
    const calendar = run.marketCalendar;
    if (!calendar || lot < calendar.first) return { ...seasons[3], first: lot, last: calendar ? calendar.first - 1 : lot };
    const cycle = Math.floor((lot - calendar.first) / 20);
    const rng = random(hash(`${calendar.seed}/season/${cycle}`));
    const lengths = [4, 5, 5, 6];
    for (let i = lengths.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [lengths[i], lengths[j]] = [lengths[j], lengths[i]];
    }
    let first = calendar.first + cycle * 20;
    for (const [index, length] of lengths.entries()) {
      const last = first + length - 1;
      if (lot <= last) return { ...seasons[(calendar.seed + index) % seasons.length], first, last };
      first = last + 1;
    }
  }

  function isCultural(item) {
    if (item.icon === 'picture' || item.category === '画作') return true;
    if (item.icon === 'vase') return /瓷|陶|青花|官窑|花瓶|景泰蓝/.test(item.name);
    return item.icon === 'book' && /古籍|手抄|册|卷|孤本|古书|雕版/.test(item.name);
  }

  return { hash, random, hydrate, at, isCultural };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = MarketSeasons;
