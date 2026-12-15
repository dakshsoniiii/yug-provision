import React, { useState, useRef } from 'react';
import {
  Zap,
  TableProperties,
  Images,
  FileSpreadsheet,
  Upload,
  Plus,
  Trash2,
  CheckCircle2,
  Sparkles,
  Download,
  ClipboardPaste,
  Loader2,
} from 'lucide-react';
import { apiFetch, uploadFiles, uploadBase64Image } from '../api';
import { QUICK_UNIT_PRESETS, suggestCategoryFromName } from '../utils/productVisuals';

const emptyRow = () => ({
  name: '',
  name_hi: '',
  category_slug: 'atta-rice-dal',
  unit: '1 kg',
  mrp: '',
  price: '',
  stock: '50',
  image_url: '',
});

export default function FastProductUploader({ adminPin, categories, subcategories = [], onProductsAdded }) {
  const [mode, setMode] = useState('rapid'); // 'rapid' | 'grid' | 'photos' | 'csv'
  const [toast, setToast] = useState('');
  const [error, setError] = useState('');

  // Mode 1: Rapid Single Add
  const nameInputRef = useRef(null);
  const [single, setSingle] = useState({
    name: '',
    name_hi: '',
    brand: '',
    category_slug: 'atta-rice-dal',
    subcategory_slug: '',
    unit: '1 kg',
    mrp: '',
    price: '',
    stock: '50',
    badge: '',
    image_url: '',
    is_featured: false,
  });
  const [savingSingle, setSavingSingle] = useState(false);
  const [uploadingImg, setUploadingImg] = useState(false);

  // Mode 2: Multi-Row Spreadsheet Grid
  const [rows, setRows] = useState([emptyRow(), emptyRow(), emptyRow(), emptyRow(), emptyRow()]);
  const [savingGrid, setSavingGrid] = useState(false);

  // Mode 3: Multi-Photo Snap & Price
  const [photoItems, setPhotoItems] = useState([]);
  const [uploadingMulti, setUploadingMulti] = useState(false);
  const [savingPhotos, setSavingPhotos] = useState(false);

  // Mode 4: CSV Import
  const [csvPreview, setCsvPreview] = useState([]);
  const [savingCsv, setSavingCsv] = useState(false);
  const [seedingPack, setSeedingPack] = useState(false);

  function showToast(msg) {
    setToast(msg);
    setError('');
    setTimeout(() => setToast(''), 4000);
  }

  // Handle Ctrl+V paste anywhere in Rapid Single Add
  async function handlePasteImage(e) {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (const item of items) {
      if (item.type.startsWith('image/')) {
        e.preventDefault();
        const file = item.getAsFile();
        if (!file) return;
        const reader = new FileReader();
        reader.onload = async () => {
          setUploadingImg(true);
          try {
            const res = await uploadBase64Image(reader.result, single.name || 'product');
            setSingle((prev) => ({ ...prev, image_url: res.url }));
            showToast('Image pasted from clipboard!');
          } catch (err) {
            setError(err.message);
          } finally {
            setUploadingImg(false);
          }
        };
        reader.readAsDataURL(file);
        break;
      }
    }
  }

  async function handleSingleImageFile(file) {
    if (!file) return;
    setUploadingImg(true);
    try {
      const res = await uploadFiles([file]);
      setSingle((prev) => ({ ...prev, image_url: res.files[0].url }));
    } catch (err) {
      setError(err.message);
    } finally {
      setUploadingImg(false);
    }
  }

  async function handleSaveSingle(e) {
    e.preventDefault();
    if (!single.name.trim() || !single.price) {
      setError('Product name and selling price are required.');
      return;
    }
    setSavingSingle(true);
    setError('');
    try {
      await apiFetch('/admin/products', {
        method: 'POST',
        adminPin,
        body: {
          ...single,
          mrp: single.mrp || single.price,
          price: Number(single.price),
          stock: parseInt(single.stock || '50', 10),
        },
      });
      showToast(`✓ Added "${single.name}" — Ready for next product!`);
      setSingle({
        name: '',
        name_hi: '',
        brand: '',
        category_slug: single.category_slug,
        subcategory_slug: single.subcategory_slug,
        unit: single.unit,
        mrp: '',
        price: '',
        stock: '50',
        badge: '',
        image_url: '',
        is_featured: false,
      });
      onProductsAdded();
      setTimeout(() => nameInputRef.current?.focus(), 50);
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingSingle(false);
    }
  }

  // Grid helpers
  function updateRow(idx, field, val) {
    setRows((prev) =>
      prev.map((r, i) => {
        if (i !== idx) return r;
        const next = { ...r, [field]: val };
        if (field === 'name') {
          next.category_slug = suggestCategoryFromName(val);
        }
        return next;
      })
    );
  }

  async function handleSaveGrid() {
    const valid = rows.filter((r) => r.name.trim() && Number(r.price) > 0);
    if (valid.length === 0) {
      setError('Fill at least 1 row with Name and Price.');
      return;
    }
    setSavingGrid(true);
    setError('');
    try {
      const res = await apiFetch('/admin/products/bulk', {
        method: 'POST',
        adminPin,
        body: { products: valid },
      });
      showToast(`⚡ ${res.inserted} products added in 1 second!`);
      setRows([emptyRow(), emptyRow(), emptyRow(), emptyRow(), emptyRow()]);
      onProductsAdded();
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingGrid(false);
    }
  }

  // Multi-photo batch dropzone
  async function handleMultiPhotoSelect(files) {
    if (!files || files.length === 0) return;
    setUploadingMulti(true);
    setError('');
    try {
      const res = await uploadFiles(Array.from(files));
      const drafts = res.files.map((f) => {
        const cleanName = f.originalName
          .replace(/\.[^.]+$/, '')
          .replace(/[_-]+/g, ' ')
          .replace(/\b\w/g, (c) => c.toUpperCase());
        return {
          name: cleanName,
          category_slug: suggestCategoryFromName(cleanName),
          unit: '1 pc',
          mrp: '',
          price: '',
          stock: '50',
          image_url: f.url,
        };
      });
      setPhotoItems((prev) => [...prev, ...drafts]);
      showToast(`📸 Uploaded ${drafts.length} photos! Just enter prices and click Publish All.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setUploadingMulti(false);
    }
  }

  async function handlePublishPhotos() {
    const valid = photoItems.filter((p) => p.name.trim() && Number(p.price) > 0);
    if (valid.length === 0) {
      setError('Enter Selling Price for at least one photo card.');
      return;
    }
    setSavingPhotos(true);
    try {
      const res = await apiFetch('/admin/products/bulk', {
        method: 'POST',
        adminPin,
        body: { products: valid },
      });
      showToast(`🎉 Published ${res.inserted} photo products!`);
      setPhotoItems([]);
      onProductsAdded();
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingPhotos(false);
    }
  }

  // CSV Parser
  function parseCsvFile(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      const text = e.target.result;
      const lines = text.split(/\r?\n/).filter((l) => l.trim());
      if (lines.length < 2) {
        setError('CSV must have a header row and at least 1 product row.');
        return;
      }
      const headers = lines[0].split(',').map((h) => h.trim().toLowerCase());
      const parsed = [];
      for (let i = 1; i < lines.length; i++) {
        const cols = lines[i].split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
        const row = {};
        headers.forEach((h, idx) => {
          row[h] = cols[idx] || '';
        });
        const name = row.name || row.product || row.item || '';
        const price = Number(row.price || row.selling_price || 0);
        if (name && price > 0) {
          parsed.push({
            name,
            name_hi: row.name_hi || row.hindi || '',
            category_slug: row.category_slug || row.category || suggestCategoryFromName(name),
            brand: row.brand || '',
            unit: row.unit || '1 pc',
            mrp: Number(row.mrp) || price,
            price,
            stock: parseInt(row.stock || '50', 10),
            image_url: row.image_url || '',
          });
        }
      }
      setCsvPreview(parsed);
      if (parsed.length === 0) setError('No valid rows found. Check column names: name,unit,mrp,price,stock,category_slug');
    };
    reader.readAsText(file);
  }

  function downloadSampleCsv() {
    const sample = [
      'name,name_hi,category_slug,brand,unit,mrp,price,stock',
      'Aashirvaad Atta,आशीर्वाद आटा,atta-rice-dal,Aashirvaad,5 kg,285,255,40',
      'Desi Chana,देसी चना,atta-rice-dal,Yug Select,1 kg,95,82,60',
      'Fortune Mustard Oil,सरसों का तेल,oil-ghee-masala,Fortune,1 L,195,169,35',
      'Surf Excel Quick Wash,सर्फ एक्सेल,cleaning-laundry,Surf Excel,1 kg,155,135,50',
    ].join('\n');
    const blob = new Blob([sample], { type: 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'yug-provision-sample-products.csv';
    a.click();
  }

  async function handleImportCsv() {
    if (csvPreview.length === 0) return;
    setSavingCsv(true);
    try {
      const res = await apiFetch('/admin/products/bulk', {
        method: 'POST',
        adminPin,
        body: { products: csvPreview },
      });
      showToast(`📄 Imported ${res.inserted} products from CSV!`);
      setCsvPreview([]);
      onProductsAdded();
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingCsv(false);
    }
  }

  async function handleSeedStarterPack() {
    setSeedingPack(true);
    setError('');
    try {
      const res = await apiFetch('/admin/products/seed-pack', { method: 'POST', adminPin });
      showToast(`✨ Added ${res.inserted} Indian Kirana essentials!`);
      onProductsAdded();
    } catch (err) {
      setError(err.message);
    } finally {
      setSeedingPack(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Mode Switcher */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { id: 'rapid', icon: Zap, title: '10-Sec Quick Add', sub: 'Paste image / auto-category' },
          { id: 'grid', icon: TableProperties, title: 'Multi-Row Fast Grid', sub: 'Add 5-20 items like Excel' },
          { id: 'photos', icon: Images, title: 'Multi-Photo Drop', sub: 'Drop 10 photos & price fast' },
          { id: 'csv', icon: FileSpreadsheet, title: 'CSV / Starter Pack', sub: 'Import 100+ items at once' },
        ].map((m) => {
          const Icon = m.icon;
          const active = mode === m.id;
          return (
            <button
              key={m.id}
              onClick={() => { setMode(m.id); setError(''); }}
              className={`p-3.5 rounded-2xl border text-left transition cursor-pointer flex items-start gap-3 ${
                active
                  ? 'bg-emerald-600 text-white border-emerald-600 shadow-lg shadow-emerald-600/20'
                  : 'bg-white text-slate-700 border-slate-200 hover:border-emerald-400'
              }`}
            >
              <div className={`p-2 rounded-xl ${active ? 'bg-white/20' : 'bg-emerald-50 text-emerald-700'}`}>
                <Icon className="w-5 h-5" />
              </div>
              <div>
                <div className="font-bold text-sm">{m.title}</div>
                <div className={`text-[11px] ${active ? 'text-emerald-100' : 'text-slate-500'}`}>{m.sub}</div>
              </div>
            </button>
          );
        })}
      </div>

      {toast && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-800 font-bold text-sm flex items-center gap-2">
          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
          <span>{toast}</span>
        </div>
      )}
      {error && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-300 text-rose-800 font-semibold text-sm">
          {error}
        </div>
      )}

      {/* MODE 1: RAPID 10-SECOND SINGLE ADD */}
      {mode === 'rapid' && (
        <form
          onSubmit={handleSaveSingle}
          onPaste={handlePasteImage}
          className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-4 shadow-xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
            <div>
              <h3 className="font-extrabold text-slate-900 text-base flex items-center gap-2">
                <Zap className="w-4 h-4 text-amber-500" /> Rapid Product Upload
              </h3>
              <p className="text-xs text-slate-500">
                Tip: Type product name (category auto-selects!), press <b>Ctrl+V</b> anywhere to paste a photo, hit Enter to save & add next!
              </p>
            </div>
            <span className="px-2.5 py-1 rounded-lg bg-amber-50 text-amber-800 text-xs font-bold flex items-center gap-1">
              <ClipboardPaste className="w-3.5 h-3.5" /> Ctrl+V Photo Paste Ready
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Product Name (English) *</label>
                  <input
                    ref={nameInputRef}
                    required
                    autoFocus
                    value={single.name}
                    onChange={(e) => {
                      const val = e.target.value;
                      setSingle((prev) => ({
                        ...prev,
                        name: val,
                        category_slug: suggestCategoryFromName(val),
                        subcategory_slug: '',
                      }));
                    }}
                    placeholder="e.g. Fortune Mustard Oil"
                    className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Hindi Name (Optional)</label>
                  <input
                    value={single.name_hi}
                    onChange={(e) => setSingle({ ...single, name_hi: e.target.value })}
                    placeholder="e.g. सरसों का तेल"
                    className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Category (Auto-detected)</label>
                  <select
                    value={single.category_slug}
                    onChange={(e) => setSingle({ ...single, category_slug: e.target.value, subcategory_slug: '' })}
                    className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-xl bg-white focus:outline-none focus:border-emerald-500"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.slug}>{c.icon} {c.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Subcategory</label>
                  <select
                    value={single.subcategory_slug}
                    onChange={(e) => setSingle({ ...single, subcategory_slug: e.target.value })}
                    className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-xl bg-white focus:outline-none focus:border-emerald-500"
                  >
                    <option value="">✨ Auto-Detect</option>
                    {subcategories
                      .filter((sc) => sc.category_slug === single.category_slug)
                      .map((sc) => (
                        <option key={sc.id || sc.slug} value={sc.slug}>{sc.icon} {sc.name}</option>
                      ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Brand</label>
                  <input
                    value={single.brand}
                    onChange={(e) => setSingle({ ...single, brand: e.target.value })}
                    placeholder="e.g. Tata"
                    className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Badge</label>
                  <input
                    value={single.badge}
                    onChange={(e) => setSingle({ ...single, badge: e.target.value })}
                    placeholder="Hot Deal"
                    className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              {/* Quick Unit Pills */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Pack Weight / Unit *</label>
                <div className="flex flex-wrap gap-1.5 mb-2">
                  {QUICK_UNIT_PRESETS.map((u) => (
                    <button
                      type="button"
                      key={u}
                      onClick={() => setSingle({ ...single, unit: u })}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold border cursor-pointer ${
                        single.unit === u
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {u}
                    </button>
                  ))}
                </div>
                <input
                  value={single.unit}
                  onChange={(e) => setSingle({ ...single, unit: e.target.value })}
                  placeholder="Custom unit e.g. 750 ml"
                  className="w-full sm:w-48 px-3 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">MRP (₹)</label>
                  <input
                    type="number"
                    min="1"
                    value={single.mrp}
                    onChange={(e) => setSingle({ ...single, mrp: e.target.value })}
                    placeholder="e.g. 180"
                    className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Selling Price (₹) *
                    {single.mrp > 0 && single.price > 0 && Number(single.mrp) > Number(single.price) && (
                      <span className="ml-1.5 text-[10px] text-emerald-700 font-black">
                        ({Math.round(((single.mrp - single.price) / single.mrp) * 100)}% OFF)
                      </span>
                    )}
                  </label>
                  <input
                    required
                    type="number"
                    min="1"
                    value={single.price}
                    onChange={(e) => setSingle({ ...single, price: e.target.value })}
                    placeholder="e.g. 155"
                    className="w-full px-3 py-2.5 text-sm font-bold border-2 border-emerald-300 rounded-xl focus:outline-none focus:border-emerald-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Stock Qty</label>
                  <input
                    type="number"
                    min="0"
                    value={single.stock}
                    onChange={(e) => setSingle({ ...single, stock: e.target.value })}
                    className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              {/* 1-Tap Margin Quick Price Fill */}
              {Number(single.mrp) > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span className="font-bold text-slate-500">Quick Discount from MRP:</span>
                  {[5, 10, 15, 20].map((pct) => (
                    <button
                      type="button"
                      key={pct}
                      onClick={() =>
                        setSingle((prev) => ({
                          ...prev,
                          price: String(Math.round(Number(prev.mrp) * (1 - pct / 100))),
                        }))
                      }
                      className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 font-bold border border-emerald-200 hover:bg-emerald-100 cursor-pointer"
                    >
                      -{pct}% (₹{Math.round(Number(single.mrp) * (1 - pct / 100))})
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Instant Photo Dropzone */}
            <div className="space-y-2.5">
              <label className="block text-xs font-bold text-slate-700">Product Photo (Optional)</label>
              <label
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  handleSingleImageFile(e.dataTransfer.files?.[0]);
                }}
                className="h-44 rounded-2xl border-2 border-dashed border-slate-300 hover:border-emerald-500 bg-slate-50 flex flex-col items-center justify-center p-4 text-center cursor-pointer transition overflow-hidden"
              >
                {single.image_url ? (
                  <img src={single.image_url} alt="Preview" className="h-full object-contain" />
                ) : (
                  <>
                    {uploadingImg ? <Loader2 className="w-7 h-7 text-emerald-600 mb-2 animate-spin" /> : <Upload className="w-7 h-7 text-emerald-600 mb-2" />}
                    <span className="text-xs font-bold text-slate-700">
                      {uploadingImg ? 'Uploading...' : 'Click, Drop Photo, or Ctrl+V'}
                    </span>
                    <span className="text-[11px] text-slate-400 mt-1">Leave blank for smart auto-icon</span>
                  </>
                )}
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handleSingleImageFile(e.target.files?.[0])}
                />
              </label>

              <input
                value={single.image_url}
                onChange={(e) => setSingle({ ...single, image_url: e.target.value })}
                placeholder="Or paste Image URL here"
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-500"
              />

              <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 pt-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={single.is_featured}
                  onChange={(e) => setSingle({ ...single, is_featured: e.target.checked })}
                  className="rounded text-emerald-600"
                />
                Show in Featured / Popular
              </label>
            </div>
          </div>

          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              disabled={savingSingle}
              className="px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-sm shadow-lg shadow-emerald-600/20 cursor-pointer flex items-center gap-2 disabled:opacity-75"
            >
              {savingSingle ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
              {savingSingle ? 'Saving...' : 'Save & Add Next Product'}
            </button>
          </div>
        </form>
      )}

      {/* MODE 2: LIGHTNING MULTI-ROW SPREADSHEET GRID */}
      {mode === 'grid' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-extrabold text-slate-900 text-base">Multi-Row Fast Entry Sheet</h3>
              <p className="text-xs text-slate-500">Use <b>Tab</b> to jump across cells and upload 5 to 20 products in one click.</p>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => setRows((prev) => [...prev, emptyRow(), emptyRow(), emptyRow(), emptyRow(), emptyRow()])}
                className="px-3 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-bold cursor-pointer"
              >
                + Add 5 More Rows
              </button>
              <button
                onClick={handleSaveGrid}
                disabled={savingGrid}
                className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold shadow-md cursor-pointer disabled:opacity-75 inline-flex items-center gap-1.5"
              >
                {savingGrid && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                {savingGrid ? 'Saving...' : '⚡ Save All Rows'}
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-slate-100 text-slate-600 text-left">
                  <th className="p-2 rounded-l-lg">#</th>
                  <th className="p-2 min-w-[180px]">Product Name *</th>
                  <th className="p-2 min-w-[130px]">Hindi Name</th>
                  <th className="p-2 min-w-[150px]">Category</th>
                  <th className="p-2 min-w-[90px]">Unit</th>
                  <th className="p-2 w-24">MRP ₹</th>
                  <th className="p-2 w-24">Price ₹ *</th>
                  <th className="p-2 w-20">Stock</th>
                  <th className="p-2 rounded-r-lg"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((r, idx) => (
                  <tr key={idx}>
                    <td className="p-1.5 font-bold text-slate-400">{idx + 1}</td>
                    <td className="p-1.5">
                      <input
                        value={r.name}
                        onChange={(e) => updateRow(idx, 'name', e.target.value)}
                        placeholder="e.g. Toor Dal"
                        className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-500"
                      />
                    </td>
                    <td className="p-1.5">
                      <input
                        value={r.name_hi}
                        onChange={(e) => updateRow(idx, 'name_hi', e.target.value)}
                        placeholder="तूर दाल"
                        className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-500"
                      />
                    </td>
                    <td className="p-1.5">
                      <select
                        value={r.category_slug}
                        onChange={(e) => updateRow(idx, 'category_slug', e.target.value)}
                        className="w-full px-2 py-1.5 border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-emerald-500"
                      >
                        {categories.map((c) => (
                          <option key={c.id} value={c.slug}>{c.name}</option>
                        ))}
                      </select>
                    </td>
                    <td className="p-1.5">
                      <input
                        value={r.unit}
                        onChange={(e) => updateRow(idx, 'unit', e.target.value)}
                        className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-500"
                      />
                    </td>
                    <td className="p-1.5">
                      <input
                        type="number"
                        value={r.mrp}
                        onChange={(e) => updateRow(idx, 'mrp', e.target.value)}
                        placeholder="180"
                        className="w-full px-2 py-1.5 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-500"
                      />
                    </td>
                    <td className="p-1.5">
                      <input
                        type="number"
                        value={r.price}
                        onChange={(e) => updateRow(idx, 'price', e.target.value)}
                        placeholder="155"
                        className="w-full px-2 py-1.5 border border-emerald-300 font-bold rounded-lg focus:outline-none focus:border-emerald-600"
                      />
                    </td>
                    <td className="p-1.5">
                      <input
                        type="number"
                        value={r.stock}
                        onChange={(e) => updateRow(idx, 'stock', e.target.value)}
                        className="w-full px-2 py-1.5 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-500"
                      />
                    </td>
                    <td className="p-1.5">
                      <button
                        onClick={() => setRows((prev) => prev.filter((_, i) => i !== idx))}
                        className="p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* MODE 3: MULTI-PHOTO SNAP & PRICE */}
      {mode === 'photos' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-extrabold text-slate-900 text-base">Multi-Photo Bulk Drop</h3>
              <p className="text-xs text-slate-500">
                Select or drop up to 30 product photos from your phone/PC — we auto-name each card so you just type prices & publish!
              </p>
            </div>
            {photoItems.length > 0 && (
              <button
                onClick={handlePublishPhotos}
                disabled={savingPhotos}
                className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold shadow-md cursor-pointer disabled:opacity-75 inline-flex items-center gap-1.5"
              >
                {savingPhotos && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                {savingPhotos ? 'Publishing...' : `Publish ${photoItems.length} Photo Products`}
              </button>
            )}
          </div>

          <label
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              handleMultiPhotoSelect(e.dataTransfer.files);
            }}
            className="flex flex-col items-center justify-center p-8 border-2 border-dashed border-emerald-300 bg-emerald-50/40 hover:bg-emerald-50 rounded-2xl cursor-pointer transition text-center"
          >
            {uploadingMulti ? <Loader2 className="w-10 h-10 text-emerald-600 mb-2 animate-spin" /> : <Images className="w-10 h-10 text-emerald-600 mb-2" />}
            <span className="font-bold text-sm text-slate-800">
              {uploadingMulti ? 'Uploading photos...' : 'Click or Drag & Drop Multiple Product Photos Here'}
            </span>
            <span className="text-xs text-slate-500 mt-1">Supports JPG, PNG, WebP (up to 40 photos at once)</span>
            <input
              type="file"
              multiple
              accept="image/*"
              className="hidden"
              onChange={(e) => handleMultiPhotoSelect(e.target.files)}
            />
          </label>

          {photoItems.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {photoItems.map((item, idx) => (
                <div key={idx} className="border border-slate-200 rounded-xl p-3 flex gap-3 bg-slate-50">
                  <img src={item.image_url} alt={item.name} className="w-20 h-20 rounded-lg object-contain bg-white border shrink-0" />
                  <div className="flex-1 space-y-1.5 min-w-0">
                    <input
                      value={item.name}
                      onChange={(e) =>
                        setPhotoItems((prev) => prev.map((p, i) => (i === idx ? { ...p, name: e.target.value } : p)))
                      }
                      className="w-full px-2 py-1 text-xs font-bold border border-slate-200 rounded-lg bg-white"
                    />
                    <div className="grid grid-cols-2 gap-1.5">
                      <input
                        value={item.unit}
                        onChange={(e) =>
                          setPhotoItems((prev) => prev.map((p, i) => (i === idx ? { ...p, unit: e.target.value } : p)))
                        }
                        placeholder="Unit"
                        className="px-2 py-1 text-xs border border-slate-200 rounded-lg bg-white"
                      />
                      <input
                        type="number"
                        value={item.price}
                        onChange={(e) =>
                          setPhotoItems((prev) => prev.map((p, i) => (i === idx ? { ...p, price: e.target.value } : p)))
                        }
                        placeholder="Price ₹ *"
                        className="px-2 py-1 text-xs font-bold border border-emerald-400 rounded-lg bg-white"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* MODE 4: CSV IMPORT & 1-CLICK STARTER PACK */}
      {mode === 'csv' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4 shadow-xs">
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-slate-900 text-base">Import from CSV / Excel</h3>
              <button
                onClick={downloadSampleCsv}
                className="text-xs font-bold text-emerald-700 flex items-center gap-1 hover:underline cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" /> Sample CSV
              </button>
            </div>
            <p className="text-xs text-slate-500">
              Export your kirana list as <code>.csv</code> from Excel or Google Sheets with columns: <code>name, name_hi, category_slug, brand, unit, mrp, price, stock</code>.
            </p>
            <label className="flex flex-col items-center justify-center p-6 border-2 border-dashed border-slate-300 rounded-2xl hover:border-emerald-500 cursor-pointer bg-slate-50">
              <FileSpreadsheet className="w-8 h-8 text-emerald-600 mb-2" />
              <span className="text-xs font-bold text-slate-700">Choose CSV File</span>
              <input type="file" accept=".csv,text/csv" className="hidden" onChange={(e) => parseCsvFile(e.target.files?.[0])} />
            </label>

            {csvPreview.length > 0 && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-emerald-700">{csvPreview.length} products ready to import</span>
                  <button
                    onClick={handleImportCsv}
                    disabled={savingCsv}
                    className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-extrabold cursor-pointer disabled:opacity-75 inline-flex items-center gap-1.5"
                  >
                    {savingCsv && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    {savingCsv ? 'Importing...' : `Import ${csvPreview.length} Products`}
                  </button>
                </div>
                <div className="max-h-48 overflow-y-auto border border-slate-200 rounded-xl divide-y divide-slate-100 text-xs">
                  {csvPreview.map((p, i) => (
                    <div key={i} className="px-3 py-2 flex justify-between">
                      <span className="font-semibold">{p.name} ({p.unit})</span>
                      <span className="font-bold text-emerald-700">₹{p.price}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="bg-gradient-to-br from-emerald-50 to-amber-50 rounded-2xl border border-emerald-200 p-5 flex flex-col justify-between space-y-4">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-600 text-white text-xs font-bold">
                <Sparkles className="w-3.5 h-3.5" /> Instant Kirana Pack
              </div>
              <h3 className="font-extrabold text-slate-900 text-lg">1-Click Indian Kirana Essentials</h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Want to top up your catalog with 50 popular Indian Kirana items (Aashirvaad Atta, Fortune Oils, Amul Milk/Ghee, Tata Salt/Tea, Surf Excel, Haldiram, Parle-G, Pooja items)? Click below — it skips duplicates automatically!
              </p>
            </div>
            <button
              onClick={handleSeedStarterPack}
              disabled={seedingPack}
              className="w-full py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm cursor-pointer shadow-md disabled:opacity-75 flex items-center justify-center gap-2"
            >
              {seedingPack && <Loader2 className="w-4 h-4 animate-spin" />}
              {seedingPack ? 'Loading Starter Pack...' : '✨ Load Missing Kirana Essentials Pack'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
