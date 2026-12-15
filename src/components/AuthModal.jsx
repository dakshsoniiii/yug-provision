import React, { useState } from 'react';
import { X, Phone, Mail, User, Lock, MapPin, ShieldCheck, Loader2 } from 'lucide-react';
import { apiFetch } from '../api';

export default function AuthModal({ open, onClose, areas = [], reason = '', onAuthSuccess }) {
  const [mode, setMode] = useState('register'); // 'register' | 'login'
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [regForm, setRegForm] = useState({
    name: '',
    phone: '',
    email: '',
    password: '',
    area: areas[0]?.name || 'Main Market & Jawahar Marg',
    address: '',
  });

  const [loginForm, setLoginForm] = useState({
    identifier: '',
    password: '',
  });

  if (!open) return null;

  async function handleRegister(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const data = await apiFetch('/auth/register', {
        method: 'POST',
        body: regForm,
      });
      localStorage.setItem('yug_user_token', data.token);
      onAuthSuccess(data);
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleLogin(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const data = await apiFetch('/auth/login', {
        method: 'POST',
        body: loginForm,
      });
      localStorage.setItem('yug_user_token', data.token);
      onAuthSuccess(data);
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-black/60 backdrop-blur-xs">
      <div className="bg-white rounded-t-3xl sm:rounded-3xl w-full max-w-md shadow-2xl overflow-hidden animate-slide-up max-h-[92vh] flex flex-col">
        {/* Top Accent Header */}
        <div className="px-6 py-5 bg-[#013d35] text-white flex items-start justify-between">
          <div>
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#a6e75b]">
              Yug Provision • Freshmart Jobat
            </div>
            <h2 className="font-black text-xl mt-0.5">
              {mode === 'register' ? 'Create Your Account' : 'Welcome Back!'}
            </h2>
            <p className="text-xs text-emerald-100/90 mt-0.5">
              {reason || 'Save addresses, track orders & reorder in 1 tap'}
            </p>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-xl bg-white/15 hover:bg-white/25 cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 sm:p-6 overflow-y-auto space-y-4">
          {/* Switch Tabs */}
          <div className="grid grid-cols-2 bg-[#f4f5f7] p-1 rounded-2xl">
            <button
              type="button"
              onClick={() => { setMode('register'); setError(''); }}
              className={`py-2 rounded-xl text-xs font-extrabold cursor-pointer transition ${
                mode === 'register' ? 'bg-white text-[#02060c] shadow-xs' : 'text-[#686b78]'
              }`}
            >
              Create Account
            </button>
            <button
              type="button"
              onClick={() => { setMode('login'); setError(''); }}
              className={`py-2 rounded-xl text-xs font-extrabold cursor-pointer transition ${
                mode === 'login' ? 'bg-white text-[#02060c] shadow-xs' : 'text-[#686b78]'
              }`}
            >
              Sign In
            </button>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">
              {error}
            </div>
          )}

          {mode === 'register' ? (
            <form onSubmit={handleRegister} className="space-y-3">
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  required
                  value={regForm.name}
                  onChange={(e) => setRegForm({ ...regForm, name: e.target.value })}
                  placeholder="Full Name *"
                  className="w-full pl-10 pr-3 py-2.5 text-sm border border-[#e8e8ed] rounded-xl focus:outline-none focus:border-[#ff5200]"
                />
              </div>

              <div className="relative">
                <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  required
                  type="tel"
                  maxLength={10}
                  value={regForm.phone}
                  onChange={(e) => setRegForm({ ...regForm, phone: e.target.value.replace(/\D/g, '') })}
                  placeholder="10-Digit Mobile Number *"
                  className="w-full pl-10 pr-3 py-2.5 text-sm border border-[#e8e8ed] rounded-xl focus:outline-none focus:border-[#ff5200]"
                />
              </div>

              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="email"
                  value={regForm.email}
                  onChange={(e) => setRegForm({ ...regForm, email: e.target.value })}
                  placeholder="Email Address (Optional)"
                  className="w-full pl-10 pr-3 py-2.5 text-sm border border-[#e8e8ed] rounded-xl focus:outline-none focus:border-[#ff5200]"
                />
              </div>

              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  required
                  type="password"
                  minLength={4}
                  value={regForm.password}
                  onChange={(e) => setRegForm({ ...regForm, password: e.target.value })}
                  placeholder="Create Password (min 4 chars) *"
                  className="w-full pl-10 pr-3 py-2.5 text-sm border border-[#e8e8ed] rounded-xl focus:outline-none focus:border-[#ff5200]"
                />
              </div>

              <div className="pt-1 border-t border-[#f0f0f5] space-y-2.5">
                <div className="text-[11px] font-bold text-[#686b78] flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-[#ff5200]" /> Save Default Jobat Delivery Address (Optional)
                </div>
                <select
                  value={regForm.area}
                  onChange={(e) => setRegForm({ ...regForm, area: e.target.value })}
                  className="w-full px-3 py-2 text-xs font-semibold border border-[#e8e8ed] rounded-xl bg-white"
                >
                  {areas.map((a) => (
                    <option key={a.id} value={a.name}>{a.name}</option>
                  ))}
                </select>
                <input
                  value={regForm.address}
                  onChange={(e) => setRegForm({ ...regForm, address: e.target.value })}
                  placeholder="House / Ward / Street No."
                  className="w-full px-3 py-2 text-xs border border-[#e8e8ed] rounded-xl focus:outline-none focus:border-[#ff5200]"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3.5 rounded-full bg-[#a6e75b] hover:bg-[#95db45] text-[#013d35] font-black text-sm shadow-md cursor-pointer disabled:opacity-75 flex items-center justify-center gap-2"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Creating Account...
                  </>
                ) : (
                  'Create Account & Continue →'
                )}
              </button>
            </form>
          ) : (
            <form onSubmit={handleLogin} className="space-y-3">
              <div className="relative">
                <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  required
                  value={loginForm.identifier}
                  onChange={(e) => setLoginForm({ ...loginForm, identifier: e.target.value })}
                  placeholder="Mobile Number or Email *"
                  className="w-full pl-10 pr-3 py-2.5 text-sm border border-[#e8e8ed] rounded-xl focus:outline-none focus:border-[#ff5200]"
                />
              </div>

              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  required
                  type="password"
                  value={loginForm.password}
                  onChange={(e) => setLoginForm({ ...loginForm, password: e.target.value })}
                  placeholder="Password *"
                  className="w-full pl-10 pr-3 py-2.5 text-sm border border-[#e8e8ed] rounded-xl focus:outline-none focus:border-[#ff5200]"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3.5 rounded-full bg-[#a6e75b] hover:bg-[#95db45] text-[#013d35] font-black text-sm shadow-md cursor-pointer disabled:opacity-75 flex items-center justify-center gap-2"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Signing In...
                  </>
                ) : (
                  'Sign In →'
                )}
              </button>
            </form>
          )}

          <div className="flex items-center justify-center gap-1.5 text-[11px] text-[#686b78] pt-1">
            <ShieldCheck className="w-3.5 h-3.5 text-[#1ba672]" />
            <span>Your Jobat orders, addresses & profile are safely saved</span>
          </div>
        </div>
      </div>
    </div>
  );
}
