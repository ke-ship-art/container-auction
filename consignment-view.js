'use strict';

function createConsignmentView({ run, round, money, clock, onBegin, onBid, onSettled }) {
  const dialog = document.getElementById('consignment-dialog');
  const body = document.getElementById('consignment-body');
  let selection;
  let showResult = true;
  const bidMarkup = (lot) => lot.bids.slice(-4).reverse().map(({ actor, price }) =>
    `<li><span>${actor}</span><b class="money">${money(price)}</b></li>`).join('');

  function showForm() {
    const choices = BlackConsignment.stock(run());
    const item = choices.find(({ id }) => id === selection) ?? choices[0];
    const block = BlackConsignment.unavailable(run(), round());
    const note = block || (!item ? '没有可寄售的货物。可在修复工坊准备仓库中的赝品。' : '');
    if (note) {
      body.innerHTML = `<p class="consignment-notice" role="status">${note}</p>`;
      return;
    }
    selection = item.id;
    body.innerHTML = `<form id="consignment-form">
      <label>寄售货物<select name="item">${choices.map((option) => `<option value="${option.id}" ${option === item ? 'selected' : ''}>${option.name}</option>`).join('')}</select></label>
      <dl class="consignment-figures"><div><dt>黑市估价</dt><dd>${money(item.forged.estimate)}</dd></div>
        <div><dt>累计成本</dt><dd>${money(Auction.invested(item))}</dd></div></dl>
      <label>起拍价（元）<input name="reserve" type="number" min="1" max="1000000000" step="1" value="${BlackConsignment.suggested(item)}" required></label>
      <p>本季暗哨基准 ${BlackConsignment.raidChance(run()) * 100}%。有人出价后可加压或撤离，超时会丢单，警戒过高会罚没全部寄售货。</p>
      <button class="button primary" type="submit">提交寄售</button>
    </form>`;
  }

  function render(now) {
    const state = run();
    const lot = state.consignment;
    if (!lot || (!showResult && lot.phase !== 'live')) return showForm();
    const label = { live: '暗场叫价', sold: '寄售成交', unsold: '无人接盘', seized: '黑市暗哨缉查' }[lot.phase];
    const ban = Auction.blackBanRounds(state);
    const detail = lot.phase === 'sold' ? `成交 ${money(lot.price)} · 净收益 ${money(lot.profit)}`
      : lot.phase === 'seized' ? `没收寄售货 ${lot.confiscated?.length ?? 1} 件 · 罚款 ${money(lot.fine)} · ${ban ? `封禁 ${ban} 轮` : '黑市已解封'}`
        : lot.phase === 'unsold' ? '货物已退回仓库。' : lot.price ? `最高出价 ${money(lot.price)}${lot.lastPushMatched === false ? ' · 这轮无人再加' : ''}` : `起拍价 ${money(lot.reserve)}`;
    const radar = body.querySelector('.risk-radar');
    if (radar && lot.phase === 'live' && lot.live && radar.dataset.item === lot.itemId) {
      radar.dataset.danger = lot.pressure >= 70;
      radar.querySelector('b').textContent = lot.pressure + '%';
      radar.querySelector('meter').value = lot.pressure;
      radar.querySelectorAll('button').forEach((button) => { button.disabled = !lot.leader; });
      body.querySelector('.consignment-total').textContent = detail;
      const bids = body.querySelector('.consignment-bids');
      bids.hidden = !lot.bids.length;
      const markup = bidMarkup(lot);
      if (bids.innerHTML !== markup) bids.innerHTML = markup;
      updateClock(now);
      return;
    }
    body.innerHTML = `<article class="consignment-state ${lot.phase}">
      <header><div><h3>${label}</h3><p>${lot.name}</p></div>${lot.phase === 'live' ? '<time id="consignment-clock"></time>'
        : lot.phase === 'seized' ? '<strong class="raid-seal">查封没收</strong>' : ''}</header>
      <p class="consignment-total">${detail}</p>
      ${lot.phase === 'live' && lot.live ? `<section class="risk-radar" data-item="${lot.itemId}" data-danger="${lot.pressure >= 70}"><label for="risk-meter">暗哨逼近 <b>${lot.pressure}%</b></label>
        <meter id="risk-meter" min="0" max="100" low="45" high="70" optimum="0" value="${lot.pressure}"></meter>
        <div><button class="button primary" type="button" data-consignment="cashout" ${lot.leader ? '' : 'disabled'}>见好就收 · 即时入账</button>
        <button class="button secondary" type="button" data-consignment="press" ${lot.leader ? '' : 'disabled'}>继续放风 · 争取 +20–40%</button></div></section>` : ''}
      ${lot.bids.length || lot.phase === 'live' ? `<ol class="consignment-bids" aria-label="寄售叫价" ${lot.bids.length ? '' : 'hidden'}>${bidMarkup(lot)}</ol>` : ''}
      ${lot.phase !== 'live' ? '<button class="button secondary" type="button" data-consignment="new">查看可寄售货物</button>' : ''}
    </article>`;
    updateClock(now);
  }

  function updateClock(now) {
    const timer = document.getElementById('consignment-clock');
    const lot = run().consignment;
    if (!timer || !lot) return;
    timer.textContent = clock(Math.max(0, Math.ceil((lot.deadline - now) / 1000)));
    const press = body.querySelector('[data-consignment="press"]');
    if (press) press.disabled = !lot.leader || now < (lot.decisionAt ?? 0);
  }

  body.addEventListener('change', (event) => {
    if (event.target.name !== 'item') return;
    selection = event.target.value;
    showForm();
    body.querySelector('select')?.focus({ preventScroll: true });
  });
  body.addEventListener('submit', (event) => {
    event.preventDefault();
    const form = new FormData(event.target);
    const now = performance.now();
    if (BlackConsignment.start(run(), round(), form.get('item'), Number(form.get('reserve')), now, Math.random, { live: true })) {
      showResult = true;
      onBegin();
    }
    render(now);
  });
  body.addEventListener('click', (event) => {
    const action = event.target.closest('[data-consignment]')?.dataset.consignment;
    if (action === 'new') {
      showResult = false;
      showForm();
    }
    if (action === 'press' || action === 'cashout') {
      const now = performance.now();
      const result = BlackConsignment.decide(run(), action, now);
      if (!result) return;
      if (result.phase === 'live') onBid(result);
      else onSettled(result);
      render(now);
    }
  });

  return {
    open(id) {
      selection = id;
      showResult = !id;
      render(performance.now());
      if (!dialog.open) dialog.showModal();
    },
    update(now) {
      const result = BlackConsignment.advance(run(), now);
      if (result) {
        if (result.phase === 'live') onBid(result);
        else onSettled(result);
        if (dialog.open) render(now);
      } else if (dialog.open) updateClock(now);
    },
  };
}
