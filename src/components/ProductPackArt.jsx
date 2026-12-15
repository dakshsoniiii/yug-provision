import React from 'react';

function getPackStyle(product) {
  const n = `${product.name || ''} ${product.brand || ''}`.toLowerCase();
  const cat = product.category_slug || '';

  // Determine packaging silhouette
  let shape = 'pouch';
  if (/oil|tel|coca|pepsi|drink|juice|shampoo|harpic|lizol|vim|coconut/.test(n)) shape = 'bottle';
  else if (/ghee|coffee|bournvita|butter|paneer|milk/.test(n)) shape = 'jar';
  else if (/biscuit|parle|good day|soap|dettol|colgate|agarbatti|combo|rashan|bread|maggi/.test(n)) shape = 'box';

  // Determine rich brand/category color palette
  let primary = '#059669';
  let secondary = '#064e3b';
  let surface = '#ecfdf5';
  let accent = '#fbbf24';
  let badge = product.brand || 'YUG';

  if (n.includes('aashirvaad')) {
    primary = '#dc2626'; secondary = '#991b1b'; surface = '#fef2f2'; accent = '#f59e0b';
  } else if (n.includes('fortune')) {
    primary = '#eab308'; secondary = '#a16207'; surface = '#fefce8'; accent = '#16a34a';
  } else if (n.includes('amul')) {
    primary = '#2563eb'; secondary = '#1e40af'; surface = '#eff6ff'; accent = '#ef4444';
  } else if (n.includes('tata tea')) {
    primary = '#15803d'; secondary = '#14532d'; surface = '#f0fdf4'; accent = '#f59e0b';
  } else if (n.includes('tata salt')) {
    primary = '#0284c7'; secondary = '#075985'; surface = '#f0f9ff'; accent = '#ef4444';
  } else if (n.includes('surf')) {
    primary = '#1d4ed8'; secondary = '#1e3a8a'; surface = '#eff6ff'; accent = '#ec4899';
  } else if (n.includes('dettol')) {
    primary = '#047857'; secondary = '#064e3b'; surface = '#ecfdf5'; accent = '#ffffff';
  } else if (n.includes('parle')) {
    primary = '#f59e0b'; secondary = '#b45309'; surface = '#fffbeb'; accent = '#dc2626';
  } else if (n.includes('haldiram') || n.includes('ratlami')) {
    primary = '#ea580c'; secondary = '#9a3412'; surface = '#fff7ed'; accent = '#facc15';
  } else if (n.includes('maggi')) {
    primary = '#eab308'; secondary = '#ca8a04'; surface = '#fefce8'; accent = '#dc2626';
  } else if (n.includes('coca')) {
    primary = '#dc2626'; secondary = '#7f1d1d'; surface = '#fef2f2'; accent = '#ffffff';
  } else if (cat === 'atta-rice-dal') {
    primary = '#d97706'; secondary = '#92400e'; surface = '#fffbeb'; accent = '#15803d';
  } else if (cat === 'oil-ghee-masala') {
    primary = '#ea580c'; secondary = '#9a3412'; surface = '#fff7ed'; accent = '#fbbf24';
  } else if (cat === 'dairy-bread') {
    primary = '#0284c7'; secondary = '#0369a1'; surface = '#f0f9ff'; accent = '#38bdf8';
  } else if (cat === 'snacks-biscuits') {
    primary = '#db2777'; secondary = '#9d174d'; surface = '#fdf2f8'; accent = '#fbbf24';
  } else if (cat === 'tea-drinks') {
    primary = '#7c3aed'; secondary = '#5b21b6'; surface = '#f5f3ff'; accent = '#34d399';
  } else if (cat === 'personal-care') {
    primary = '#0d9488'; secondary = '#115e59'; surface = '#f0fdfa'; accent = '#99f6e4';
  } else if (cat === 'cleaning-laundry') {
    primary = '#2563eb'; secondary = '#1e40af'; surface = '#eff6ff'; accent = '#fde047';
  } else if (cat === 'pooja-festive') {
    primary = '#ca8a04'; secondary = '#854d0e'; surface = '#fefce8'; accent = '#ef4444';
  }

  return { shape, primary, secondary, surface, accent, badge: badge.slice(0, 10).toUpperCase() };
}

export default function ProductPackArt({ product, compact = false }) {
  const { shape, primary, secondary, surface, accent, badge } = getPackStyle(product);
  const shortTitle = (product.name || 'Kirana').split(' ').slice(0, 2).join(' ');
  const uid = `p-${product.id || Math.floor(Math.random() * 10000)}`;

  return (
    <div
      className="w-full h-full relative flex items-center justify-center overflow-hidden select-none"
      style={{ background: `radial-gradient(circle at 50% 35%, #ffffff 0%, ${surface} 78%)` }}
    >
      {/* Soft Studio Floor Shadow */}
      <div
        className="absolute bottom-2.5 w-20 h-3 rounded-full opacity-20 blur-[3px]"
        style={{ background: secondary }}
      />

      <svg
        viewBox="0 0 120 120"
        className={`${compact ? 'w-9 h-9' : 'w-28 h-28'} drop-shadow-md transition-transform duration-300 group-hover:scale-105`}
      >
        <defs>
          <linearGradient id={`grad-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={primary} />
            <stop offset="100%" stopColor={secondary} />
          </linearGradient>
          <linearGradient id={`sheen-${uid}`} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.35" />
            <stop offset="40%" stopColor="#ffffff" stopOpacity="0.06" />
            <stop offset="100%" stopColor="#000000" stopOpacity="0.12" />
          </linearGradient>
        </defs>

        {shape === 'pouch' && (
          <g>
            {/* Stand-up Pouch */}
            <path
              d="M28 18 L92 18 L96 98 C96 104 90 108 82 108 L38 108 C30 108 24 104 24 98 Z"
              fill={`url(#grad-${uid})`}
            />
            {/* Top Seal Crimps */}
            <rect x="28" y="14" width="64" height="7" rx="2" fill={secondary} />
            <line x1="30" y1="17.5" x2="90" y2="17.5" stroke="#ffffff" strokeOpacity="0.3" strokeWidth="1" strokeDasharray="3 2" />
            {/* Glossy Overlay */}
            <path d="M28 18 L92 18 L96 98 C96 104 90 108 82 108 L38 108 C30 108 24 104 24 98 Z" fill={`url(#sheen-${uid})`} />
            {/* Center Label Card */}
            <rect x="33" y="34" width="54" height="54" rx="8" fill="#ffffff" fillOpacity="0.95" />
            <rect x="33" y="34" width="54" height="14" rx="8" fill={accent} />
            <rect x="33" y="42" width="54" height="6" fill={accent} />
          </g>
        )}

        {shape === 'bottle' && (
          <g>
            {/* Bottle Cap & Neck */}
            <rect x="49" y="10" width="22" height="10" rx="3" fill={secondary} />
            <path d="M51 20 L69 20 L74 32 L46 32 Z" fill={primary} fillOpacity="0.85" />
            {/* Bottle Body */}
            <rect x="34" y="31" width="52" height="77" rx="14" fill={`url(#grad-${uid})`} />
            <rect x="34" y="31" width="52" height="77" rx="14" fill={`url(#sheen-${uid})`} />
            {/* Bottle Highlight */}
            <rect x="40" y="36" width="6" height="64" rx="3" fill="#ffffff" fillOpacity="0.32" />
            {/* Label */}
            <rect x="36" y="46" width="48" height="42" rx="5" fill="#ffffff" fillOpacity="0.96" />
            <rect x="36" y="46" width="48" height="11" rx="4" fill={accent} />
          </g>
        )}

        {shape === 'jar' && (
          <g>
            {/* Jar Metallic Lid */}
            <rect x="36" y="16" width="48" height="12" rx="4" fill={accent} />
            <rect x="38" y="26" width="44" height="4" fill={secondary} />
            {/* Jar Body */}
            <rect x="28" y="30" width="64" height="76" rx="14" fill={`url(#grad-${uid})`} />
            <rect x="28" y="30" width="64" height="76" rx="14" fill={`url(#sheen-${uid})`} />
            {/* Label */}
            <rect x="34" y="44" width="52" height="46" rx="7" fill="#ffffff" fillOpacity="0.95" />
            <rect x="34" y="44" width="52" height="12" rx="6" fill={primary} />
          </g>
        )}

        {shape === 'box' && (
          <g>
            {/* 3D Carton Box */}
            <rect x="24" y="24" width="64" height="82" rx="8" fill={`url(#grad-${uid})`} />
            <path d="M88 24 L98 30 L98 100 L88 106 Z" fill={secondary} />
            <rect x="24" y="24" width="64" height="82" rx="8" fill={`url(#sheen-${uid})`} />
            {/* Inner Label */}
            <rect x="31" y="36" width="50" height="54" rx="6" fill="#ffffff" fillOpacity="0.96" />
            <rect x="31" y="36" width="50" height="13" rx="5" fill={accent} />
          </g>
        )}

        {!compact && (
          <g>
            {/* Brand Pill Text */}
            <text
              x="60"
              y={shape === 'bottle' ? '54' : shape === 'jar' ? '52' : '44'}
              textAnchor="middle"
              fill={shape === 'jar' ? '#ffffff' : '#0f172a'}
              fontSize="7"
              fontWeight="800"
              fontFamily="Plus Jakarta Sans, sans-serif"
            >
              {badge}
            </text>

            {/* Product Short Label */}
            <text
              x="60"
              y={shape === 'bottle' ? '69' : '64'}
              textAnchor="middle"
              fill="#0f172a"
              fontSize="7.5"
              fontWeight="800"
              fontFamily="Plus Jakarta Sans, sans-serif"
            >
              {shortTitle.slice(0, 11)}
            </text>

            {/* Unit Tag */}
            <rect x="42" y={shape === 'bottle' ? '74' : '71'} width="36" height="12" rx="6" fill={surface} />
            <text
              x="60"
              y={shape === 'bottle' ? '82.5' : '79.5'}
              textAnchor="middle"
              fill={secondary}
              fontSize="6.5"
              fontWeight="800"
              fontFamily="Plus Jakarta Sans, sans-serif"
            >
              {(product.unit || '1 pc').slice(0, 9)}
            </text>

            {/* Authentic Indian Green Veg Symbol */}
            <rect x="75" y={shape === 'bottle' ? '77' : '76'} width="7" height="7" rx="1" fill="#ffffff" stroke="#16a34a" strokeWidth="1" />
            <circle cx="78.5" cy={shape === 'bottle' ? '80.5' : '79.5'} r="2" fill="#16a34a" />
          </g>
        )}
      </svg>
    </div>
  );
}
