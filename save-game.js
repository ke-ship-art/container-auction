'use strict';

const SaveGame = (() => {
  const key = 'container-auction.run.v1';
  let expected = null;

  function normalizeSeizureProfit(run) {
    let correction = 0;
    let total = 0;
    let peak = 0;
    for (const entry of run.entries) {
      if (entry.label === '海关查封罚款' && entry.amount < 0 && Number.isFinite(entry.profit) && entry.profit < entry.amount) {
        correction += entry.amount - entry.profit;
        entry.profit = entry.amount;
      }
      total += entry.profit ?? 0;
      peak = Math.max(peak, total);
    }
    if (correction) {
      run.realized += correction;
      run.peakRealized = Math.max(run.peakRealized, peak, run.realized);
    }
  }

  function load(now) {
    try {
      expected = localStorage.getItem(key);
      const saved = JSON.parse(expected ?? 'null');
      if (!saved || saved.version !== 1 || !Number.isFinite(saved.clock)) return null;
      const { run, round } = saved;
      if (!run?.museum || !Array.isArray(run.inventory) || !Array.isArray(run.museum.items) || !Array.isArray(run.entries)
        || !Array.isArray(run.badges) || !Number.isFinite(run.cash) || !Array.isArray(round?.items)
        || !Array.isArray(round.revealed) || !Auction.venues[round.index] || round.number !== run.lotNumber
        || !['ready', 'live', 'reveal', 'done'].includes(round.phase)) return null;
      const offset = now - saved.clock;
      const completed = round.phase === 'done' ? round.number : round.number - 1;
      run.museum.lastRound ??= completed;
      MarketSeasons.hydrate(run, round.number + 1);
      round.venue = Auction.venues[round.index];
      round.surveys ??= {};
      round.revealed = new Set(round.revealed);
      if (round.redSeal?.state === 'pending') round.redSeal.until += offset;
      if (round.phase === 'live') {
        for (const key of ['startedAt', 'deadline', 'nextBidAt']) round[key] += offset;
        round.ai.forEach((rival) => { rival.nextAt += offset; });
      }
      if (run.repair) {
        run.repair.began += offset;
        run.repair.ends += offset;
      }
      if (run.consignment?.phase === 'live') {
        run.consignment.deadline += offset;
        run.consignment.nextAt += offset;
        if (Number.isFinite(run.consignment.decisionAt)) run.consignment.decisionAt += offset;
      }
      normalizeSeizureProfit(run);
      Auction.hydrateRivalry(run);
      Empire.hydrate(run);
      PawnLoans.state(run, completed);
      return { run, round, market: PawnShop.restore(saved.market, offset, completed) };
    } catch {
      return null;
    }
  }

  function write(run, round, now, market) {
    try {
      if ((localStorage.getItem(key) ?? null) !== (expected ?? null)) return 'conflict';
      const snapshot = JSON.stringify({ version: 1, run, clock: now, round: { ...round, revealed: [...round.revealed] }, market });
      localStorage.setItem(key, snapshot);
      expected = snapshot;
      return 'saved';
    } catch {
      return 'unavailable';
    }
  }

  return { load, write };
})();
