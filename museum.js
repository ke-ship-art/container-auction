'use strict';

const Museum = ((auction) => {
  const milestones = [
    { id: 'rookie', name: '初入江湖', detail: '首次拍下集装箱', reached: (run) => run.wins >= 1 },
    { id: 'gold', name: '黄金圣手', detail: '已实现净收益达到 ¥5,000', reached: (run) => run.peakRealized >= 5000 },
    { id: 'godfather', name: '古董教父', detail: '馆藏声望达到 10', reached: (run) => reputation(run) >= 10 },
    { id: 'collector', name: '亿万藏家', detail: '现金与馆藏合计达到 ¥100,000', reached: (run) => run.peakPrestige >= 100000 },
    { id: 'master', name: '收藏大师', detail: '馆藏集齐 3 件传世珍宝', reached: (run) => run.museum.items.filter((item) => item.grade.key === 'legend').length >= 3 },
  ];
  const points = { rare: 2, legend: 5 };
  const reputation = (run) => run.museum.items.reduce((sum, item) => sum + points[item.grade.key], 0);
  const eligible = (run, item) => !item.forged && Boolean(points[item.grade.key]) && run.repair?.itemId !== item.id;

  const crownEligible = (item) => !item.forged && Boolean(points[item.grade.key])
    && (item.condition.key === 'pristine' || (item.grade.key === 'legend' && item.condition.key === 'perfect'));

  function crown(run) {
    return run.museum.items.find((item) => item.id === run.museum.crown?.id && crownEligible(item));
  }

  function setCrown(run, id, motto) {
    if (typeof motto !== 'string' || !run.museum.items.some((item) => item.id === id && crownEligible(item))) return false;
    run.museum.crown = { id, motto: motto.trim().slice(0, 60) };
    return true;
  }

  function collect(run, id) {
    const index = run.inventory.findIndex((item) => item.id === id && eligible(run, item));
    if (index < 0) return null;
    const [item] = run.inventory.splice(index, 1);
    item.listing = null;
    item.admittedRound = run.lotNumber;
    run.museum.items.push(item);
    auction.trackWorth(run);
    return item;
  }

  function estimate(run) {
    const exhibit = crown(run);
    const bonusValue = exhibit ? exhibit.value / 2 : 0;
    const bonusPoints = exhibit ? points[exhibit.grade.key] / 2 : 0;
    return { tickets: Math.floor((auction.galleryWorth(run) + bonusValue) * 4 / 100), sponsors: (reputation(run) + bonusPoints) * 12 };
  }

  function distribute(run, lot) {
    const { tickets, sponsors } = estimate(run);
    const source = { lot, venue: '私人珍宝馆' };
    if (tickets) auction.post(run, source, '珍宝馆门票分红', tickets, tickets);
    if (sponsors) auction.post(run, source, '珍宝馆赞助款', sponsors, sponsors);
    run.museum.earned += tickets + sponsors;
    return tickets + sponsors;
  }

  function settleRound(run, round) {
    if (round.phase !== 'done' || round.number <= run.museum.lastRound) return 0;
    run.museum.lastRound = round.number;
    round.dividend = distribute(run, round.number);
    return round.dividend;
  }

  function canWait(run) {
    return !auction.canBook(run, 0) && !run.inventory.length && run.museum.items.length > 0;
  }

  function newDay(run, round) {
    if (!['ready', 'done'].includes(round.phase) || !canWait(run)) return 0;
    run.museum.day += 1;
    return distribute(run, 0);
  }

  function award(run) {
    for (const milestone of milestones) {
      if (!run.badges.includes(milestone.id) && milestone.reached(run)) run.badges.push(milestone.id);
    }
    return run.badges;
  }

  return { milestones, reputation, eligible, crownEligible, crown, setCrown, collect, estimate, settleRound, canWait, newDay, award };
})(typeof module !== 'undefined' && module.exports ? require('./auction.js') : Auction);

if (typeof module !== 'undefined' && module.exports) module.exports = Museum;
