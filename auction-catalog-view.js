'use strict';

function createAuctionCatalogView({ run, round, money, reserved, onSpend }) {
  const $ = (id) => document.getElementById(id);
  const dialog = $('auction-catalog-dialog');
  const index = $('catalog-index');
  const page = $('catalog-page');
  let selected;

  function render() {
    const state = run();
    const lot = round();
    const market = MarketSeasons.at(state);
    const name = $('market-season');
    const term = $('market-term');
    name.textContent = market.name;
    term.textContent = `至第 ${market.last} 轮`;
    $('market-stamp').dataset.season = market.key;
    $('market-stamp').title = market.detail;
    if (!dialog.open) return;
    const { first, last, listings } = AuctionCatalog.program(state, lot);
    const current = listings.find((entry) => entry.id === selected) ?? listings.find((entry) => entry.current) ?? listings[0];
    selected = current.id;
    $('catalog-market').textContent = `${lot.venue.name} · 第 ${first}–${last} 轮｜${market.name} · ${market.detail}`;
    const buttons = listings.map((entry, position) => `<button type="button" data-catalog-id="${entry.id}" aria-pressed="${entry.id === selected}">
      <strong>档案 ${String(position + 1).padStart(2, '0')}</strong><small>第 ${entry.number} 轮 · ${entry.done ? '已结算' : entry.current ? '本轮' : '待拍'}</small></button>`).join('');
    if (index.innerHTML !== buttons) index.innerHTML = buttons;
    const info = current.intel;
    const cash = state.cash - reserved();
    const price = current.price ?? (info?.kind === 'price' ? info.price : null);
    const condition = info?.kind === 'condition' ? (info.low === info.high ? info.low : `${info.low} 至 ${info.high}`) : null;
    const buyable = current.canBuy && !info;
    const buyButton = (id, label) => `<button class="catalog-buy" type="button" data-catalog-intel="${id}" ${cash < current.fee ? 'disabled' : ''}>${label}<b>${money(current.fee)}</b></button>`;
    const contents = `<header><span>第 ${current.number} 轮 · ${current.season}</span><h3>${current.title}</h3></header>
      <p class="catalog-rumor">${current.rumor}</p>
      <dl class="catalog-intel" tabindex="-1"><div><dt>起拍底价</dt><dd>${price === null ? '未公布' : money(price)}</dd></div>
        <div><dt>品相区间</dt><dd>${condition ?? '未勘明'}</dd></div></dl>
      ${buyable ? `<div class="catalog-actions">${price === null ? buyButton('price', '打点底价') : ''}${buyButton('condition', '打点品相')}</div>` : ''}`;
    if (page.innerHTML !== contents) page.innerHTML = contents;
  }

  $('open-auction-catalog').addEventListener('click', () => {
    selected = undefined;
    dialog.showModal();
    render();
  });
  index.addEventListener('click', (event) => {
    const target = event.target.closest('[data-catalog-id]');
    if (!target) return;
    selected = target.dataset.catalogId;
    render();
    index.querySelector('[aria-pressed="true"]')?.focus({ preventScroll: true });
  });
  page.addEventListener('click', (event) => {
    const target = event.target.closest('[data-catalog-intel]');
    if (target && AuctionCatalog.buyIntel(run(), round(), selected, target.dataset.catalogIntel, reserved())) {
      AuctionEffects.playInteraction('pawn-paper');
      onSpend();
      page.querySelector('.catalog-intel')?.focus({ preventScroll: true });
    }
  });

  return { render };
}
