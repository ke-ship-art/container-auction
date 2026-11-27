'use strict';

const BlackConsignment = ((auction, empire, seasons) => {
  const DURATION = 9_000;
  const BID_INTERVAL = 1_200;
  const RAID_CHANCE = .15;
  const BAN_ROUNDS = 3;
  const venue = auction.venues[auction.BLACK_MARKET].name;
  const raidChance = (run) => seasons.at(run).raidChance ?? RAID_CHANCE;
  const eligible = (run, item) => Boolean(item.forged) && run.repair?.itemId !== item.id;
  const stock = (run) => run.inventory.filter((item) => eligible(run, item));
  const suggested = (item) => Math.max(300, Math.round(item.forged.estimate * .55 / 100) * 100);

  function unavailable(run, round) {
    const ban = auction.blackBanRounds(run);
    if (ban) return `黑市封禁 · 还需完成 ${ban} 轮拍卖`;
    if (!auction.unlocked(run, auction.BLACK_MARKET)) return '需要现金与馆藏达 ¥15,000 解锁黑市';
    if (!['ready', 'done'].includes(round.phase)) return '请先结束本轮竞拍或完成开箱';
    return '';
  }

  function start(run, round, id, reserve, now, rng = Math.random) {
    if (unavailable(run, round) || auction.consignmentLive(run) || !Number.isSafeInteger(reserve) || reserve < 1 || reserve > 1_000_000_000) return null;
    const item = stock(run).find((entry) => entry.id === id);
    if (!item) return null;
    const { estimate } = item.forged;
    const raid = rng() < raidChance(run);
    const buyers = auction.rivals.map(({ id, name, factor }, index) => ({ id, name,
      ceiling: rng() < [.52, .77, .65][index] ? Math.round(estimate * factor * (.76 + rng() * .52)) : 0 }));
    const auctionState = { phase: 'live', itemId: id, name: item.name, reserve, estimate, raid, buyers,
      price: 0, leader: null, bids: [], turn: 0, nextAt: now + BID_INTERVAL, deadline: now + DURATION };
    run.consignment = auctionState;
    return auctionState;
  }

  function settle(run, listing) {
    const index = run.inventory.findIndex(({ id }) => id === listing.itemId);
    if (index < 0 || (!listing.raid && !listing.leader)) {
      listing.phase = 'unsold';
      return;
    }
    const source = { lot: 0, venue };
    if (listing.raid) {
      const seized = run.inventory.filter((item) => eligible(run, item));
      const ids = new Set(seized.map(({ id }) => id));
      run.inventory = run.inventory.filter(({ id }) => !ids.has(id));
      listing.phase = 'seized';
      listing.confiscated = seized.map(({ name }) => name);
      listing.fine = Math.max(500, Math.ceil(listing.estimate * .30));
      listing.profit = -listing.fine - seized.reduce((total, item) => total + auction.invested(item), 0);
      run.blackBanUntil = run.museum.lastRound + BAN_ROUNDS;
      auction.post(run, source, `黑市暗哨缉查 · 没收 ${seized.length} 件寄售货`, -listing.fine, listing.profit);
    } else {
      const [item] = run.inventory.splice(index, 1);
      listing.phase = 'sold';
      listing.profit = listing.price - auction.invested(item);
      auction.post(run, source, `黑市寄售成交 · ${item.name}`, listing.price, listing.profit);
      empire.recordSales(run, [{ item, amount: listing.price }]);
    }
  }

  function advance(run, now) {
    const listing = run.consignment;
    if (listing?.phase !== 'live') return null;
    const previous = listing.turn;
    while (listing.nextAt <= Math.min(now, listing.deadline)) {
      const buyer = listing.buyers[listing.turn % listing.buyers.length];
      listing.turn++;
      listing.nextAt += BID_INTERVAL;
      const minimum = listing.price ? listing.price + Math.max(80, Math.round(listing.estimate * .04)) : listing.reserve;
      if (buyer.id === listing.leader || buyer.ceiling < minimum) continue;
      listing.price = minimum;
      listing.leader = buyer.id;
      listing.bids.push({ actor: buyer.name, price: minimum });
    }
    if (now >= listing.deadline) settle(run, listing);
    return listing.phase !== 'live' || previous !== listing.turn ? listing : null;
  }

  return { RAID_CHANCE, BAN_ROUNDS, raidChance, stock, suggested, unavailable, start, advance };
})(typeof module !== 'undefined' && module.exports ? require('./auction.js') : Auction,
  typeof module !== 'undefined' && module.exports ? require('./empire.js') : Empire,
  typeof module !== 'undefined' && module.exports ? require('./market-seasons.js') : MarketSeasons);

if (typeof module !== 'undefined' && module.exports) module.exports = BlackConsignment;
