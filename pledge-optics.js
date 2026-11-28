'use strict';

const PledgeOptics = (() => {
  const bodies = [
    '<circle cx="155" cy="102" r="90" fill="url(#opt-metal)" stroke="#e5bd73" stroke-width="8"/><circle cx="155" cy="102" r="66" stroke="#b9864b" fill="none"/><path d="M65 100h180M155 16v170" stroke="#8a663c" opacity=".3"/>',
    '<path d="M22 50Q46 19 145 28T282 74L279 122Q259 167 149 168T28 133Z" fill="url(#opt-glaze)" stroke="#d4c3a3" stroke-width="4"/><ellipse cx="150" cy="114" rx="112" ry="42" fill="#ba9c77" stroke="#efe1b8" stroke-width="12"/><path d="M47 82q37-43 71-24t66 0 74 32" fill="none" stroke="#296688" stroke-width="5"/>',
    '<path d="m22 31 246-8 14 135-246 19Z" fill="url(#opt-paper)" stroke="#b08a57" stroke-width="4"/><path d="M78 67q5 33-2 58m36-25 3-43m30 10 7 44m72-41-6 61" stroke="#382616" stroke-width="8" opacity=".64"/>',
    '<path d="M15 16h270v158H15z" fill="#6a4936" stroke="#ac7647" stroke-width="10"/><path d="M23 145Q92 56 142 87t131-34v110H23z" fill="#344b3c"/><path d="M26 52q55-45 112 8t134 5" fill="none" stroke="#c17a60" stroke-width="24" opacity=".58"/>',
    '<path d="M47 45h204l19 32-12 31 23 42H20l22-42-12-30Z" fill="url(#opt-metal)" stroke="#a97842" stroke-width="5"/><path d="M34 78h233M42 107h216m-226 31h238" stroke="#d7a663" stroke-width="4"/>',
  ];
  const patterns = [
    ['<path d="M-36 12q11-34 24-9t27-4q14-13 24-3M-34 17q13-27 24-13t27-1" stroke="#713c21" stroke-width="5" fill="none"/>',
      '<path d="M-37 13h70m-67-4h68m-65-4h70m-67-4h70m-65-4h67m-64-4h65" stroke="#efe9d3" stroke-width="2.4"/>'],
    ['<path d="M-43 6l12-6 9 3 12-9 17 8 13-3 18 8 11-3v25h-92z" fill="#dbc9a5"/><path d="M-39 19l4-3m13 3 3 4m12-11 5 3m19 3 4-4m13 6 5-3" stroke="#866441" stroke-width="3"/>',
      '<path d="M-47-18h72v61h-72z" fill="#85522d"/><path d="M25-18v61" stroke="#e5bb76" stroke-width="3"/>'],
    ['<path d="M-40 15q37-39 78-24l-19 6 16 6-33-4-16 19-1-9-17 13Z" fill="#372519"/><path d="m-24 14 18 12m-7-23 25 12m5-24 19-12" stroke="#6d4a31" opacity=".65"/>',
      Array.from({ length: 36 }, (_, index) => '<circle cx="' + (index % 9 * 8 - 32) + '" cy="' + (Math.floor(index / 9) * 7 - 12) + '" r="2.1" fill="#33231d"/>').join('')],
    ['<path d="M-44 11q13-23 34-11T36-8" stroke="#d8a96d" stroke-width="7" fill="none"/><path d="M-18-31l10 20-4 14 11 14-2 13m27-60L11-9l11 15-4 23" stroke="#35251e" fill="none" stroke-width="2"/>',
      '<path d="M-47-24l23 13 8 15 21 7 14 22m13-62L15-10l17 14-8 15" stroke="#2e231e" fill="none" stroke-width="2"/><path d="M-41 15q20-31 42-13T36-8" stroke="#f4d99e" stroke-width="6" fill="none"/><path d="M-34 20q28-18 66-14" stroke="#fff1d4" opacity=".35" fill="none"/>'],
    ['<path d="M-47 5q35-30 93-1v23h-93z" fill="#915436"/><path d="M-46 11q60-24 94-3" fill="none" stroke="#d59b58" stroke-width="9" opacity=".78"/><path d="m-27 18 14-12m5 15 16-12m13 10 16-13" stroke="#e2b77d" opacity=".64"/>',
      '<path d="M-44 3H44v30H-44z" fill="#57616b"/><path d="M-45 8l39-9 25 4 25-4" stroke="#ede0bf" fill="none" stroke-width="8"/><path d="M0 0q18-13 44-12L30 3Z" fill="#f2bd66" stroke="#fff0b9"/>'],
  ];

  function render(offer) {
    const { family, target, part, alternatives } = PawnLoans.optics(offer);
    const marks = patterns[family][Number(offer.loan.fake)];
    const svg = '<svg viewBox="0 0 300 195" preserveAspectRatio="none" aria-hidden="true"><defs>'
      + '<linearGradient id="opt-metal" x2=".75" y2="1"><stop stop-color="#e4bf73"/><stop offset=".43" stop-color="#49301d"/><stop offset=".72" stop-color="#976133"/><stop offset="1" stop-color="#24150e"/></linearGradient>'
      + '<linearGradient id="opt-glaze" x2="0" y2="1"><stop stop-color="#faf1cb"/><stop offset="1" stop-color="#72634f"/></linearGradient>'
      + '<linearGradient id="opt-paper" x2=".9" y2="1"><stop stop-color="#f7e2ac"/><stop offset="1" stop-color="#b68b5f"/></linearGradient>'
      + '<pattern id="opt-grain" width="5" height="7" patternUnits="userSpaceOnUse"><path d="M0 1h5M1 0v7" stroke="#181009" stroke-opacity=".18"/></pattern>'
      + '<circle id="opt-lens" class="optics-window" cx="50%" cy="54%" r="48"/>'
      + '<clipPath id="opt-window"><use href="#opt-lens"/></clipPath></defs>'
      + bodies[family] + '<path d="M0 0h300v195H0z" fill="url(#opt-grain)"/>'
      + '<g class="optics-detail" clip-path="url(#opt-window)"><g transform="translate(' + target * 3 + ' 106) scale(1.28)">' + marks + '</g></g>'
      + '<use href="#opt-lens" class="optics-ring"/></svg>';
    return '<section class="pledge-optics" aria-label="红绒掌眼台"><div class="optics-field" tabindex="0" aria-label="拖动目镜，或用方向键移动" role="group">'
      + svg + '</div>'
      + '<div class="optics-controls"><button type="button" class="button secondary" data-optics-light aria-pressed="false">侧斜掠光</button>'
      + '<select aria-label="指证部位" id="pledge-part"><option value="">选择指证位置</option><option value="left">' + alternatives[0] + '</option>'
      + '<option value="detail">' + part + '</option><option value="right">' + alternatives[1] + '</option></select></div>'
      + '<small class="muted">拖动镜框找细节。掠光能显出凹槽和涂层边界。</small></section>';
  }

  function bind(root, onScan) {
    let position = 50, grazing = false, field = null;
    function update(next, x) {
      if (field !== next) { field = next; grazing = false; }
      position = Math.max(0, Math.min(100, x));
      field.style.setProperty('--lens-x', position + '%');
      field.classList.toggle('grazing', grazing);
      onScan(position, grazing);
    }
    const move = (event) => {
      const next = event.target.closest('.optics-field');
      if (!next) return;
      const bounds = next.getBoundingClientRect();
      update(next, (event.clientX - bounds.left) / bounds.width * 100);
    };
    root.addEventListener('pointerdown', (event) => {
      const next = event.target.closest('.optics-field');
      if (event.button !== 0 || !next) return;
      try {
        next.setPointerCapture(event.pointerId);
      } catch (error) {
        if (error.name !== 'NotFoundError') throw error;
      }
      move(event);
    });
    root.addEventListener('pointermove', (event) => { if (event.buttons & 1) move(event); });
    root.addEventListener('keydown', (event) => {
      if (!event.target.matches('.optics-field') || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
      event.preventDefault();
      update(event.target, position + (event.key === 'ArrowLeft' ? -8 : 8));
    });
    root.addEventListener('click', (event) => {
      const button = event.target.closest('[data-optics-light]');
      if (!button) return;
      const next = root.querySelector('.optics-field');
      if (field !== next) { field = next; grazing = false; position = 50; }
      grazing = !grazing;
      button.setAttribute('aria-pressed', String(grazing));
      update(next, position);
    });
  }
  return { render, bind };
})();
