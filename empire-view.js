'use strict';

function createEmpireView({ run, round, money, signed }) {
  const finale = document.getElementById('finale-dialog');
  const aid = document.getElementById('aid-dialog');
  let offered = '';
  let dismissed = '';

  function playFinale() {
    AuctionEffects.finale(document.getElementById('finale-canvas'));
  }

  function openFinale() {
    const state = run();
    const best = state.empire.bestSale;
    const title = state.badges.filter((id) => ['collector', 'master'].includes(id))
      .map((id) => Museum.milestones.find((milestone) => milestone.id === id).name);
    document.getElementById('finale-titles').textContent = title.join(' · ');
    document.getElementById('finale-wins').textContent = `${state.wins} 次`;
    document.getElementById('finale-rivals').textContent = `${state.wins * Auction.rivals.length} 次`;
    document.getElementById('finale-rival-detail').textContent = Auction.rivals.map(({ name }) => `${name} ${state.wins} 次`).join(' · ');
    document.getElementById('finale-income').textContent = money(state.museum.earned);
    document.getElementById('finale-best-name').textContent = best?.name ?? '待创下首笔盈利成交';
    document.getElementById('finale-best-profit').textContent = best ? signed(best.profit) : '—';
    document.getElementById('finale-best-detail').textContent = best ? `累计成本 ${money(best.cost)} → 实际卖价 ${money(best.amount)}` : '';
    finale.showModal();
    playFinale();
  }

  function openAid(force = false) {
    const state = run();
    if (!Empire.needsAid(state, round()) || document.querySelector('dialog[open]')) return;
    offered = `${state.id}/${round().number}/${state.cash}`;
    if (!force && offered === dismissed) return;
    document.getElementById('aid-balance').textContent = `本次到账 ${money(Empire.PRINCIPAL)}，接受后待偿 ${money((state.empire.aid?.remaining ?? 0) + Empire.PRINCIPAL)}。`;
    aid.showModal();
  }

  function check() {
    if (document.hidden || document.querySelector('dialog[open]')) return;
    if (run().empire.ceremony === 'pending' && round().phase !== 'live') openFinale();
    else openAid();
  }

  const schedule = () => queueMicrotask(check);
  document.addEventListener('visibilitychange', schedule);
  document.addEventListener('close', (event) => { if (event.target !== aid) schedule(); }, true);
  aid.addEventListener('close', () => { if (!aid.open) dismissed = offered; schedule(); });
  finale.addEventListener('close', () => AuctionEffects.stopFinale());
  finale.addEventListener('cancel', (event) => event.preventDefault());

  return { schedule, openAid, playFinale };
}
