import React from 'react';

export default function GranularityToggle({ granularity, onChange }) {
  return (
    <div style={st.wrap}>
      <button
        style={{
          ...st.btn,
          ...(granularity === 'month' ? st.activeBtn : {}),
        }}
        onClick={() => onChange('month')}
      >
        Per Bulan
      </button>
      <button
        style={{
          ...st.btn,
          ...(granularity === 'year' ? st.activeBtn : {}),
        }}
        onClick={() => onChange('year')}
      >
        Per Tahun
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
    padding: '6px 14px',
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
