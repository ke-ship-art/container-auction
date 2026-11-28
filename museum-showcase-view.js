'use strict';

function createMuseumShowcase({ run, money, artwork, onChange }) {
  const byId = (id) => document.getElementById(id);
  const dialog = byId('crown-dialog');
  const editor = byId('crown-edit');
  const choices = byId('crown-item');
  const motto = byId('crown-motto');
  const showcase = byId('crown-exhibit');
  const exhibition = byId('museum-exhibition');
  exhibition.addEventListener('click', (event) => {
    if (event.target.closest('[data-open-exhibition]') && Museum.activateExhibition(run())) onChange();
  });

  editor.addEventListener('click', () => {
    const state = run();
    const eligible = state.museum.items.filter(Museum.crownEligible);
    if (!eligible.length) return;
    choices.replaceChildren(...eligible.map((item) => new Option(item.name, item.id)));
    const selected = Museum.crown(state);
    if (selected) choices.value = selected.id;
    motto.value = selected ? state.museum.crown.motto : '';
    dialog.showModal();
  });
  byId('crown-form').addEventListener('submit', (event) => {
    event.preventDefault();
    if (!Museum.setCrown(run(), choices.value, motto.value)) return;
    dialog.close();
    onChange();
  });

  function render() {
    const state = run();
    const theme = Museum.exhibition(state);
    exhibition.dataset.active = theme.active;
    exhibition.innerHTML = `<div><h2>${theme.name}</h2><p>${theme.ids.length} 件符合主题 · 门票和赞助 ×2 · 相关买家预算 +22%</p></div>
      <button type="button" class="button primary" data-open-exhibition ${theme.ready && !theme.active ? '' : 'disabled'}>${theme.active ? '共振展出中' : theme.ready ? '开启本季特展' : '集齐两件入馆藏品'}</button>`;
    const item = Museum.crown(state);
    editor.disabled = !state.museum.items.some(Museum.crownEligible);
    editor.textContent = item ? '更换展品／题词' : '挑选展品';
    if (!item) {
      showcase.innerHTML = `<p class="crown-empty">${editor.disabled ? '请先入馆一件完美无瑕的传世藏品，或一件极品原装藏品。' : '从已入馆的藏品中挑选一件。镇馆期间，该藏品的门票与赞助按 1.5 倍结算。'}</p>`;
      return;
    }
    showcase.innerHTML = `<article class="crown-display">
      <div class="crown-light" aria-hidden="true">${artwork(item)}</div>
      <div class="crown-plaque">
        <header><h3>${item.name}</h3><span>分红 ×1.5</span></header>
        <dl><div><dt>入馆轮次</dt><dd>${Number.isSafeInteger(item.admittedRound) ? `第 ${item.admittedRound} 轮` : '旧档未记载'}</dd></div>
          <div><dt>原始收购成本</dt><dd class="money">${Number.isFinite(item.cost) ? money(item.cost) : '旧档未记载'}</dd></div>
          <div><dt>馆藏估值</dt><dd class="money">${money(item.value)}</dd></div></dl>
        <p class="crown-motto"><span>掌柜题词</span> <i id="crown-inscription"></i></p>
      </div></article>`;
    showcase.querySelector('#crown-inscription').textContent = state.museum.crown.motto || '尚未题词';
  }

  return { render };
}
