// Rich category/product visuals so every product looks vibrant even without a custom photo,
// while supporting real uploaded/pasted/URL photos seamlessly.

const CATEGORY_VISUALS = {
  'atta-rice-dal': { bg: 'from-amber-50 to-orange-100', accent: '#b45309', icon: '🌾', packColor: '#d97706' },
  'oil-ghee-masala': { bg: 'from-orange-50 to-yellow-100', accent: '#c2410c', icon: '🫙', packColor: '#ea580c' },
  'dairy-bread': { bg: 'from-sky-50 to-blue-100', accent: '#0369a1', icon: '🥛', packColor: '#0284c7' },
  'snacks-biscuits': { bg: 'from-pink-50 to-rose-100', accent: '#be185d', icon: '🍪', packColor: '#db2777' },
  'tea-drinks': { bg: 'from-violet-50 to-purple-100', accent: '#6d28d9', icon: '☕', packColor: '#7c3aed' },
  'sugar-salt-dryfruits': { bg: 'from-lime-50 to-emerald-100', accent: '#15803d', icon: '🥜', packColor: '#16a34a' },
  'personal-care': { bg: 'from-cyan-50 to-teal-100', accent: '#0f766e', icon: '🧴', packColor: '#0d9488' },
  'cleaning-laundry': { bg: 'from-blue-50 to-indigo-100', accent: '#1d4ed8', icon: '🫧', packColor: '#2563eb' },
  'pooja-festive': { bg: 'from-yellow-50 to-amber-100', accent: '#a16207', icon: '🪔', packColor: '#ca8a04' },
  'combos': { bg: 'from-emerald-50 to-green-100', accent: '#047857', icon: '📦', packColor: '#059669' },
};

export function getCategoryVisual(slug) {
  return CATEGORY_VISUALS[slug] || { bg: 'from-emerald-50 to-teal-100', accent: '#047857', icon: '🛒', packColor: '#059669' };
}

export function getSmartProductEmoji(name = '', categorySlug = '') {
  const n = name.toLowerCase();
  if (n.includes('milk') || n.includes('doodh')) return '🥛';
  if (n.includes('butter') || n.includes('makhan')) return '🧈';
  if (n.includes('paneer') || n.includes('cheese')) return '🧀';
  if (n.includes('bread')) return '🍞';
  if (n.includes('atta') || n.includes('flour') || n.includes('besan') || n.includes('poha')) return '🌾';
  if (n.includes('rice') || n.includes('basmati') || n.includes('chawal')) return '🍚';
  if (n.includes('dal')) return '🥣';
  if (n.includes('oil') || n.includes('tel')) return '🍾';
  if (n.includes('ghee')) return '🍯';
  if (n.includes('masala') || n.includes('mirch') || n.includes('haldi') || n.includes('jeera')) return '🌶️';
  if (n.includes('tea') || n.includes('chai')) return '🍵';
  if (n.includes('coffee')) return '☕';
  if (n.includes('coca') || n.includes('pepsi') || n.includes('drink') || n.includes('juice')) return '🥤';
  if (n.includes('biscuit') || n.includes('parle') || n.includes('cookie')) return '🍪';
  if (n.includes('sev') || n.includes('bhujia') || n.includes('namkeen') || n.includes('chips')) return '🥨';
  if (n.includes('maggi') || n.includes('noodle')) return '🍜';
  if (n.includes('sugar') || n.includes('cheeni') || n.includes('gud')) return '🧂';
  if (n.includes('salt') || n.includes('namak')) return '🧂';
  if (n.includes('badam') || n.includes('almond') || n.includes('kaju') || n.includes('cashew')) return '🥜';
  if (n.includes('soap') || n.includes('dettol')) return '🧼';
  if (n.includes('toothpaste') || n.includes('colgate')) return '🪥';
  if (n.includes('shampoo') || n.includes('coconut')) return '🧴';
  if (n.includes('surf') || n.includes('detergent') || n.includes('vim') || n.includes('harpic') || n.includes('lizol')) return '🧽';
  if (n.includes('agarbatti') || n.includes('kapoor') || n.includes('pooja') || n.includes('diya')) return '🪔';
  if (n.includes('combo') || n.includes('rashan')) return '📦';
  return getCategoryVisual(categorySlug).icon;
}

export function suggestCategoryFromName(name = '') {
  const n = name.toLowerCase();
  if (/oil|tel|ghee|masala|mirch|haldi|dhaniya|jeera|rai|hing|garam/.test(n)) return 'oil-ghee-masala';
  if (/atta|rice|chawal|dal|besan|poha|suji|maida|gehu|rajma|chana/.test(n)) return 'atta-rice-dal';
  if (/milk|doodh|dahi|curd|paneer|butter|bread|egg|cheese|amul/.test(n)) return 'dairy-bread';
  if (/biscuit|parle|namkeen|sev|bhujia|chips|kurkure|maggi|noodle|chocolate|cake/.test(n)) return 'snacks-biscuits';
  if (/tea|chai|coffee|bournvita|horlicks|cola|pepsi|sprite|frooti|maaza|juice/.test(n)) return 'tea-drinks';
  if (/sugar|cheeni|gud|salt|namak|badam|kaju|kishmish|pista|dry/.test(n)) return 'sugar-salt-dryfruits';
  if (/soap|sabun|shampoo|colgate|paste|brush|cream|lotion|powder|dettol|hair/.test(n)) return 'personal-care';
  if (/surf|tide|rin|ariel|vim|harpic|lizol|phenyl|detergent|wash|clean/.test(n)) return 'cleaning-laundry';
  if (/agarbatti|dhoop|kapoor|diya|pooja|kumkum|roli|moli/.test(n)) return 'pooja-festive';
  if (/combo|rashan|pack|kit/.test(n)) return 'combos';
  return 'atta-rice-dal';
}

export const QUICK_UNIT_PRESETS = ['100 g', '200 g', '250 g', '500 g', '1 kg', '2 kg', '5 kg', '10 kg', '250 ml', '500 ml', '1 L', '1 pc', '1 pkt', '4 pack'];
