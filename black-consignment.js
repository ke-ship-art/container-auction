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

  function start(run, round, id, reserve, now, rng = Math.random, options) {
    if (unavailable(run, round) || auction.consignmentLive(run) || !Number.isSafeInteger(reserve) || reserve < 1 || reserve > 1_000_000_000) return null;
    const item = stock(run).find((entry) => entry.id === id);
    if (!item) return null;
    const { estimate } = item.forged;
    const watchRoll = rng();
    const raid = watchRoll < raidChance(run);
    const live = options?.live === true;
    const exposure = item.forged.exposure ?? .36;
    const buyers = auction.rivals.map(({ id, name, factor }, index) => ({ id, name,
      ceiling: rng() < (live ? [.81, .95, .86][index] - exposure * .42 : [.52, .77, .65][index])
        ? Math.round(estimate * factor * (.76 + rng() * (live ? 1.46 : .52))) : 0 }));
    const auctionState = { phase: 'live', itemId: id, name: item.name, reserve, estimate, raid, buyers,
      price: 0, leader: null, bids: [], turn: 0, nextAt: now + BID_INTERVAL, deadline: now + DURATION };
    if (live) Object.assign(auctionState, { live: true, raid: false, pressure: Math.round(12 + exposure * 24),
      exposure, watchRoll, patrol: raidChance(run), waves: 0, deadline: now + 6500 });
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
    if (listing.live) return advanceLive(run, listing, now);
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

  function advanceLive(run, listing, now) {
    const previous = listing.turn;
    while (listing.nextAt <= Math.min(now, listing.deadline)) {
      const buyer = listing.buyers[listing.turn % listing.buyers.length];
      listing.turn++;
      listing.nextAt += BID_INTERVAL;
      listing.pressure = Math.min(100, listing.pressure + 5 + Math.round(listing.exposure * 4));
      if (!listing.leader && buyer.ceiling >= listing.reserve) {
        listing.price = listing.reserve;
        listing.leader = buyer.id;
        listing.bids.push({ actor: `匿名席 ${listing.buyers.indexOf(buyer) + 1}`, price: listing.price });
      }
      if (listing.patrol && listing.pressure >= 100) {
        listing.raid = true;
        settle(run, listing);
        return listing;
      }
    }
    if (now >= listing.deadline) {
      listing.raid = Boolean(listing.patrol && listing.leader
        && (listing.pressure >= 70 || listing.watchRoll < listing.patrol * (1 + listing.waves)));
      if (!listing.raid) listing.leader = null;
      settle(run, listing);
    }
    return listing.phase !== 'live' || previous !== listing.turn ? listing : null;
  }

  function decide(run, action, now) {
    const listing = run.consignment;
    if (!listing?.live || listing.phase !== 'live' || !['press', 'cashout'].includes(action)) return null;
    advanceLive(run, listing, now);
    if (listing.phase !== 'live') return listing;
    if (!listing.leader) return null;
    if (action === 'cashout') {
      settle(run, listing);
      return listing;
    }
    if (now < (listing.decisionAt ?? 0)) return null;
    listing.waves++;
    listing.pressure = Math.min(100, listing.pressure + 18 + Math.round(listing.exposure * 19));
    if (listing.patrol && (listing.pressure >= 100 || (listing.pressure >= 68
      && listing.watchRoll < listing.patrol * (.9 + listing.waves * .62 + listing.exposure)))) {
      listing.raid = true;
      settle(run, listing);
      return listing;
    }
    const amount = Math.round(listing.price * (1.20 + ((listing.turn + listing.waves) % 5) * .05));
    const bidder = listing.buyers.find((buyer) => buyer.id !== listing.leader && buyer.ceiling >= amount)
      ?? listing.buyers.find((buyer) => buyer.ceiling >= amount);
    listing.lastPushMatched = Boolean(bidder);
    if (bidder) {
      listing.leader = bidder.id;
      listing.price = amount;
      listing.bids.push({ actor: `匿名席 ${listing.buyers.indexOf(bidder) + 1}`, price: amount });
    }
    listing.deadline = now + Math.max(2100, 4000 - listing.pressure * 19);
    listing.nextAt = now + BID_INTERVAL;
    listing.decisionAt = listing.nextAt;
    return listing;
  }

  return { RAID_CHANCE, BAN_ROUNDS, raidChance, stock, suggested, unavailable, start, advance, decide };
})(typeof module !== 'undefined' && module.exports ? require('./auction.js') : Auction,
  typeof module !== 'undefined' && module.exports ? require('./empire.js') : Empire,
  typeof module !== 'undefined' && module.exports ? require('./market-seasons.js') : MarketSeasons);

if (typeof module !== 'undefined' && module.exports) module.exports = BlackConsignment;
