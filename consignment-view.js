'use strict';

function createConsignmentView({ run, round, money, clock, onBegin, onBid, onSettled }) {
  const dialog = document.getElementById('consignment-dialog');
  const body = document.getElementById('consignment-body');
  let selection;
  let showResult = true;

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
      <p>本季暗哨缉查率 ${BlackConsignment.raidChance(run()) * 100}%。查实后没收全部已制证寄售货，按本件黑市估价罚款 30%（最低 ¥500），封禁 ${BlackConsignment.BAN_ROUNDS} 轮。</p>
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
        : lot.phase === 'unsold' ? '货物已退回仓库。' : lot.price ? `最高出价 ${money(lot.price)}` : `起拍价 ${money(lot.reserve)}`;
    body.innerHTML = `<article class="consignment-state ${lot.phase}">
      <header><div><h3>${label}</h3><p>${lot.name}</p></div>${lot.phase === 'live' ? '<time id="consignment-clock"></time>'
        : lot.phase === 'seized' ? '<strong class="raid-seal">查封没收</strong>' : ''}</header>
      <p class="consignment-total">${detail}</p>
      ${lot.bids.length ? `<ol class="consignment-bids" aria-label="寄售叫价">${[...lot.bids].reverse().map(({ actor, price }) => `<li><span>${actor}</span><b class="money">${money(price)}</b></li>`).join('')}</ol>` : ''}
      ${lot.phase !== 'live' ? '<button class="button secondary" type="button" data-consignment="new">查看可寄售货物</button>' : ''}
    </article>`;
    updateClock(now);
  }

  function updateClock(now) {
    const timer = document.getElementById('consignment-clock');
    if (timer) timer.textContent = clock(Math.max(0, Math.ceil((run().consignment.deadline - now) / 1000)));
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
    if (BlackConsignment.start(run(), round(), form.get('item'), Number(form.get('reserve')), now)) {
      showResult = true;
      onBegin();
    }
    render(now);
  });
  body.addEventListener('click', (event) => {
    if (event.target.closest('[data-consignment="new"]')) {
      showResult = false;
      showForm();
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
        if (result.phase === 'live') onBid();
        else onSettled(result);
        if (dialog.open) render(now);
      } else if (dialog.open) updateClock(now);
    },
  };
}
