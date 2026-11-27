'use strict';

const Empire = ((auction) => {
  const PRINCIPAL = 800;
  const SHARE = 15;
  const AID_THRESHOLD = 180;

  function hydrate(run) {
    if (run.empire) return run.empire;
    let bestSale = null;
    for (const entry of run.entries) {
      const prefix = '顾客卖出 · ';
      if (entry.label.startsWith(prefix) && entry.profit > (bestSale?.profit ?? 0)) {
        bestSale = { name: entry.label.slice(prefix.length), amount: entry.amount, cost: entry.amount - entry.profit, profit: entry.profit };
      }
    }
    run.empire = { ceremony: 'waiting', bestSale, aid: null };
    return run.empire;
  }

  function markFinale(run) {
    const empire = hydrate(run);
    if (empire.ceremony === 'waiting' && (run.badges.includes('collector') || run.badges.includes('master'))) {
      empire.ceremony = 'pending';
    }
    return empire.ceremony === 'pending';
  }

  function needsAid(run, round) {
    return ['ready', 'done'].includes(round.phase) && run.cash < AID_THRESHOLD
      && !run.inventory.some((item) => !item.forged) && !run.museum.items.length;
  }

  function fund(run, round) {
    if (!needsAid(run, round)) return false;
    const empire = hydrate(run);
    empire.aid ??= { remaining: 0, receipts: {} };
    empire.aid.remaining += PRINCIPAL;
    auction.post(run, { lot: 0, venue: '港口商会' }, '商会紧急复兴本金', PRINCIPAL);
    return true;
  }

  function recordSales(run, sales) {
    const empire = hydrate(run);
    for (const { item, amount } of sales) {
      const cost = auction.invested(item);
      const profit = amount - cost;
      if (profit > (empire.bestSale?.profit ?? 0)) empire.bestSale = { name: item.name, amount, cost, profit };
      if (empire.aid && item.lot > 0) {
        const receipts = empire.aid.receipts;
        receipts[item.lot] = (receipts[item.lot] ?? 0) + amount;
      }
    }
  }

  function isLotExpense({ lot: entryLot, amount, label }, lot) {
    return entryLot === lot && amount < 0 && typeof label === 'string'
      && (label.includes('成交') || label.includes('门票') || label.includes('查封') || label.startsWith('工坊 · '));
  }

  function repay(run, round) {
    const empire = hydrate(run);
    const aid = empire.aid;
    if (!aid) return 0;
    let total = 0;
    for (const [key, revenue] of Object.entries(aid.receipts)) {
      const lot = Number(key);
      if ((round.number === lot && round.phase !== 'done') || run.inventory.some((item) => item.lot === lot)) continue;
      const cost = run.entries.reduce((sum, entry) => isLotExpense(entry, lot) ? sum - entry.amount : sum, 0);
      const payment = Math.min(aid.remaining, Math.floor(Math.max(0, revenue - cost) * SHARE / 100));
      delete aid.receipts[key];
      if (payment) {
        auction.post(run, { lot, venue: '港口商会' }, '商会扶持金还款', -payment);
        aid.remaining -= payment;
        total += payment;
      }
    }
    if (!aid.remaining) empire.aid = null;
    return total;
  }

  return { PRINCIPAL, SHARE, hydrate, markFinale, needsAid, fund, recordSales, repay };
})(typeof module !== 'undefined' && module.exports ? require('./auction.js') : Auction);

if (typeof module !== 'undefined' && module.exports) module.exports = Empire;
