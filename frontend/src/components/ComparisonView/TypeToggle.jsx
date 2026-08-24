import React from 'react';
import { ArrowUpRight, ArrowDownLeft } from 'lucide-react';

export default function TypeToggle({ type, onChange }) {
  return (
    <div style={st.wrap}>
      <button
        style={{
          ...st.btn,
          ...(type === 'expense' ? st.activeExpense : {}),
        }}
        onClick={() => onChange('expense')}
      >
        <ArrowUpRight size={14} color={type === 'expense' ? '#ef4444' : 'currentColor'} />
        <span>Pengeluaran</span>
      </button>
      <button
        style={{
          ...st.btn,
          ...(type === 'income' ? st.activeIncome : {}),
        }}
        onClick={() => onChange('income')}
      >
        <ArrowDownLeft size={14} color={type === 'income' ? '#22c55e' : 'currentColor'} />
        <span>Pemasukan</span>
      </button>
    </div>
  );
}

const st = {
  wrap: {
    display: 'inline-flex',
    background: 'var(--bg-section)',
    padding: 3,
    borderRadius: 12,
    border: '1px solid var(--border)',
  },
  btn: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    padding: '6px 12px',
    fontSize: 12,
    fontWeight: 600,
    borderRadius: 9,
    border: 'none',
    background: 'transparent',
    color: 'var(--text-sub)',
    cursor: 'pointer',
    transition: 'all 0.2s ease',
  },
  activeExpense: {
    background: 'var(--bg-card)',
    color: '#ef4444',
    fontWeight: 700,
    boxShadow: 'var(--shadow-sm)',
  },
  activeIncome: {
    background: 'var(--bg-card)',
    color: '#22c55e',
    fontWeight: 700,
    boxShadow: 'var(--shadow-sm)',
  },
};
