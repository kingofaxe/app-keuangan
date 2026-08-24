import React from 'react';
import { Layers, BarChart } from 'lucide-react';

export default function ChartModeToggle({ mode, onChange }) {
  return (
    <div style={st.wrap}>
      <button
        style={{
          ...st.btn,
          ...(mode === 'stacked' ? st.activeBtn : {}),
        }}
        onClick={() => onChange('stacked')}
        title="Tumpuk per kategori (Stacked)"
      >
        <Layers size={14} />
        <span>Stacked</span>
      </button>
      <button
        style={{
          ...st.btn,
          ...(mode === 'grouped' ? st.activeBtn : {}),
        }}
        onClick={() => onChange('grouped')}
        title="Sampingan per kategori (Grouped)"
      >
        <BarChart size={14} />
        <span>Grouped</span>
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
  activeBtn: {
    background: 'var(--bg-card)',
    color: 'var(--text)',
    fontWeight: 700,
    boxShadow: 'var(--shadow-sm)',
  },
};
