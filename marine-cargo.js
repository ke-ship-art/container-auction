'use strict';

const MarineCargo = (() => {
  const routes = [
    { name: '东京航线', stock: [
      ['中古旁轴胶片相机', 'camera', 'fine', 1100, 2800], ['限量钛壳中古腕表', 'watch', 'legend', 4800, 9200],
      ['发烧级推挽胆机', 'radio', 'rare', 2600, 5300], ['停产原型机手办', 'box', 'rare', 1600, 4500, '模型'],
      ['中画幅胶片机身', 'camera', 'rare', 2700, 4800], ['老式试听唱头', 'radio', 'fine', 950, 2600],
      ['旧相机配套镜头组', 'camera', 'common', 550, 1250], ['中古石英腕表套装', 'watch', 'fine', 900, 2450],
    ] },
    { name: '鹿特丹航线', stock: [
      ['欧洲古典海景油画', 'picture', 'rare', 2600, 5800], ['名家签名青铜雕塑', 'vase', 'legend', 5700, 9800, '雕塑'],
      ['纯银雕花餐具套组', 'vase', 'rare', 2200, 4400, '银器'], ['古典画室写生肖像', 'picture', 'fine', 1150, 3000],
      ['银质烛台一对', 'vase', 'fine', 1000, 2550, '银器'], ['石膏胸像习作', 'vase', 'common', 480, 1300, '雕塑'],
      ['浮雕银胎茶壶', 'vase', 'rare', 2100, 4700, '银器'], ['旧木框小幅风景画', 'picture', 'fine', 850, 2450],
    ] },
    { name: '迪拜航线', stock: [
      ['退役名车碳纤维组件', 'box', 'rare', 2500, 5300, '车件'], ['手工足金缠花项链', 'watch', 'rare', 2700, 5650, '金饰'],
      ['满色翡翠手镯', 'vase', 'legend', 5600, 10_800, '玉石'], ['名车原厂轮毂组', 'box', 'fine', 1000, 2800, '车件'],
      ['旧款跑车仪表组', 'box', 'common', 530, 1350, '车件'], ['镶金花丝腕饰', 'watch', 'fine', 1400, 3200, '金饰'],
      ['满绿翡翠玉牌', 'vase', 'rare', 2650, 5900, '玉石'], ['精铸合金悬架组件', 'box', 'fine', 950, 2600, '车件'],
    ] },
  ];
  const packing = [
    { label: '均温', range: '20–23°C', shift: .13 },
    { label: '高温滞留', range: '35–39°C', shift: -.10 },
    { label: '温差冷凝', range: '15–28°C', shift: -.21 },
  ];
  const groups = { camera: '光学', watch: '腕表／饰品', radio: '音响', picture: '画作', vase: '工艺品', box: '装箱货' };
  const pick = (rng, list) => list[Math.floor(rng() * list.length)];

  function load(rng) {
    const route = pick(rng, routes);
    const remaining = [...route.stock];
    const count = 5 + Math.floor(rng() * 4);
    const items = [];
    const pallets = ['A', 'B'].map((id, index) => {
      const size = index === 0 ? Math.ceil(count / 2) : Math.floor(count / 2);
      const exposure = pick(rng, packing);
      const slots = Array.from({ length: size }, () => {
        const [[name, icon, quality, min, max, category]] = remaining.splice(Math.floor(rng() * remaining.length), 1);
        const slot = items.length;
        items.push({ name, icon, quality, baseValue: min + Math.floor(rng() * (max - min + 1)), scale: 24,
          pallet: id, category: category ?? groups[icon], conditionShift: exposure.shift });
        return slot;
      });
      return { id, slots, reading: `${exposure.range} · ${exposure.label}` };
    });
    return { items, route: route.name, pallets };
  }

  function palletManifest(round, { slots }) {
    const classes = [...new Set(slots.map((slot) => round.items[slot].category ?? groups[round.items[slot].icon]))];
    return `${slots.length} 件（${classes.join('、')}）`;
  }

  const manifest = (round) => round.cargo.pallets.map((pallet) => `${pallet.id} 托 · ${palletManifest(round, pallet)}`).join(' ｜ ');
  const temperature = ({ cargo }) => cargo.pallets.map(({ id, reading }) => `${id} 托 ${reading}`).join(' ｜ ');

  function palletCondition(round, { slots }) {
    const counts = new Map();
    for (const slot of slots) {
      const { name } = round.items[slot].condition;
      counts.set(name, (counts.get(name) ?? 0) + 1);
    }
    return [...counts].map(([name, count]) => `${name} ${count} 件`).join(' · ');
  }

  return { load, manifest, palletManifest, palletCondition, temperature };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = MarineCargo;
