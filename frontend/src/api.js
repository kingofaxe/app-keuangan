const BASE = '/api';

export async function apiFetch(path, options = {}, token = null) {
  const headers = {};
  if (token) headers['Authorization'] = `Bearer ${token}`;
  if (!(options.body instanceof FormData)) headers['Content-Type'] = 'application/json';
  const res  = await fetch(BASE + path, { ...options, headers: { ...headers, ...options.headers } });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

export const fRp    = n => 'Rp\u00a0' + Number(n||0).toLocaleString('id-ID');
export const MONTHS = ['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
export const NOW    = new Date();

export const CATEGORY_COLORS = [
  '#3b82f6', '#ef4444', '#10b981', '#f59e0b', '#8b5cf6',
  '#ec4899', '#06b6d4', '#f97316', '#84cc16', '#6366f1',
  '#14b8a6', '#eab308', '#d946ef', '#0ea5e9', '#e11d48',
  '#22c55e', '#a855f7', '#78716c', '#0284c7', '#b45309'
];
