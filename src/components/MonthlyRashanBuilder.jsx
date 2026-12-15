import React, { useState } from 'react';
import { Sparkles, Check, ShoppingBag, Users } from 'lucide-react';

const PLANS = [
  {
    id: 'small',
    title: 'Couple / Small Family',
    subtitle: '2-3 Members • Monthly Essentials',
    badge: 'Save ~14%',
    keywords: [
      { match: 'aashirvaad', unit: '5 kg', qty: 1 },
      { match: 'toor dal', qty: 1 },
      { match: 'sunlite', qty: 1 },
      { match: 'sugar', qty: 2 },
      { match: 'tata salt', qty: 1 },
      { match: 'tata tea', qty: 1 },
      { match: 'surf excel', qty: 1 },
    ],
  },
  {
    id: 'medium',
    title: 'Standard Family Kit',
    subtitle: '4-5 Members • Full A-Z Rashan',
    badge: 'Most Popular',
    keywords: [
      { match: '10 kg', qty: 1 },
      { match: 'daawat', qty: 1 },
      { match: 'toor dal', qty: 2 },
      { match: 'moong dal', qty: 1 },
      { match: 'soya health', qty: 2 },
      { match: 'amul pure cow ghee', qty: 1 },
      { match: 'sugar', qty: 3 },
      { match: 'tata salt', qty: 1 },
      { match: 'tata tea', qty: 1 },
      { match: 'surf excel', qty: 1 },
      { match: 'dettol', qty: 1 },
    ],
  },
  {
    id: 'joint',
    title: 'Joint Family Jumbo Pack',
    subtitle: '6+ Members • Wholesale Saver',
    badge: 'Max Savings',
    keywords: [
      { match: '10 kg', qty: 2 },
      { match: 'daawat', qty: 1 },
      { match: 'toor dal', qty: 3 },
      { match: 'chana dal', qty: 2 },
      { match: 'sunlite', qty: 3 },
      { match: 'mustard oil', qty: 1 },
      { match: 'patanjali cow ghee', qty: 1 },
      { match: 'sugar', qty: 5 },
      { match: 'tata salt', qty: 2 },
      { match: 'poha', qty: 2 },
      { match: 'surf excel', qty: 2 },
    ],
  },
];

export default function MonthlyRashanBuilder({ products, onAddKit }) {
  const [selectedPlan, setSelectedPlan] = useState('medium');
  const [addedFeedback, setAddedFeedback] = useState(false);

  const plan = PLANS.find((p) => p.id === selectedPlan) || PLANS[1];

  const resolvedItems = plan.keywords
    .map((rule) => {
      const prod = products.find((p) => {
        const hay = `${p.name} ${p.unit}`.toLowerCase();
        return hay.includes(rule.match) && (!rule.unit || p.unit.toLowerCase() === rule.unit) && p.stock > 0;
      });
      return prod ? { product: prod, qty: rule.qty } : null;
    })
    .filter(Boolean);

  const totalSell = resolvedItems.reduce((s, r) => s + r.product.price * r.qty, 0);
  const totalMrp = resolvedItems.reduce((s, r) => s + (r.product.mrp || r.product.price) * r.qty, 0);
  const totalSave = Math.max(0, totalMrp - totalSell);

  function handleAddFullKit() {
    onAddKit(resolvedItems);
    setAddedFeedback(true);
    setTimeout(() => setAddedFeedback(false), 2500);
  }

  if (resolvedItems.length === 0) return null;

  return (
    <section className="rounded-3xl bg-white border border-[#eaedeb] shadow-2xs overflow-hidden">
      <div className="bg-[#013d35] text-white px-4 sm:px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-2xl bg-[#a6e75b]/20 border border-[#a6e75b]/40 flex items-center justify-center text-[#a6e75b]">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-black text-sm sm:text-base flex items-center gap-2">
              Monthly Rashan Planner
              <span className="px-2 py-0.5 rounded-full bg-[#a6e75b] text-[#013d35] text-[10px] font-black uppercase">
                1-Tap Kit
              </span>
            </h3>
            <p className="text-[11px] text-emerald-100/80">Pick family size & add entire month's kirana to cart</p>
          </div>
        </div>
      </div>

      <div className="p-4 sm:p-5 space-y-4">
        {/* Family Size Selector */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {PLANS.map((p) => {
            const active = p.id === selectedPlan;
            return (
              <button
                key={p.id}
                onClick={() => setSelectedPlan(p.id)}
                className={`p-3.5 rounded-2xl border text-left transition cursor-pointer relative ${
                  active
                    ? 'border-emerald-600 bg-emerald-50/70 ring-2 ring-emerald-500/20'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <span
                  className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-extrabold mb-1.5 ${
                    active ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {p.badge}
                </span>
                <div className="font-extrabold text-sm text-slate-900">{p.title}</div>
                <div className="text-[11px] text-slate-500">{p.subtitle}</div>
              </button>
            );
          })}
        </div>

        {/* Kit Preview Strip + Action */}
        <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-wrap gap-1.5 flex-1">
            {resolvedItems.map((it) => (
              <span
                key={it.product.id}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-700"
              >
                <span className="font-bold text-emerald-700">{it.qty}×</span>
                <span className="truncate max-w-[140px]">{it.product.name}</span>
                <span className="text-[10px] text-slate-400">({it.product.unit})</span>
              </span>
            ))}
          </div>

          <div className="flex items-center justify-between lg:justify-end gap-4 shrink-0 border-t lg:border-t-0 pt-3 lg:pt-0 border-slate-200">
            <div>
              <div className="flex items-baseline gap-2">
                <span className="text-xl font-black text-slate-900">₹{totalSell}</span>
                {totalSave > 0 && <span className="text-xs text-slate-400 line-through">₹{totalMrp}</span>}
              </div>
              {totalSave > 0 && (
                <div className="text-[11px] font-bold text-emerald-700 flex items-center gap-1">
                  <Sparkles className="w-3 h-3" /> Save ₹{totalSave} on this kit
                </div>
              )}
            </div>

            <button
              onClick={handleAddFullKit}
              className={`px-5 py-3 rounded-full font-black text-xs sm:text-sm flex items-center gap-2 shadow-md cursor-pointer transition ${
                addedFeedback
                  ? 'bg-[#013d35] text-[#a6e75b]'
                  : 'bg-[#a6e75b] hover:bg-[#95db45] text-[#013d35]'
              }`}
            >
              {addedFeedback ? (
                <>
                  <Check className="w-4 h-4" /> Added {resolvedItems.length} Items!
                </>
              ) : (
                <>
                  <ShoppingBag className="w-4 h-4" /> Add Full Kit
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
