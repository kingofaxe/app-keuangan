import React from 'react';
import { Check, CheckSquare, Square } from 'lucide-react';

export default function CategoryFilter({
  categories,
  activeCategories,
  onToggle,
  onSelectAll,
  onDeselectAll
}) {
  const allSelected = categories.length > 0 && activeCategories.length === categories.length;

  return (
    <div style={st.card}>
      <div style={st.topRow}>
        <span style={st.heading}>Filter Kategori ({activeCategories.length}/{categories.length})</span>
        <div style={st.actionRow}>
          <button style={st.textBtn} onClick={allSelected ? onDeselectAll : onSelectAll}>
            {allSelected ? 'Sembunyikan Semua' : 'Pilih Semua'}
          </button>
        </div>
      </div>

      <div style={st.chipsContainer}>
        {categories.map((cat) => {
          const isActive = activeCategories.includes(cat.id);
          return (
            <button
              key={cat.id}
              onClick={() => onToggle(cat.id)}
              style={{
                ...st.chip,
                ...(isActive
                  ? {
                      background: cat.color + '22',
                      borderColor: cat.color,
                      color: 'var(--text)',
                      fontWeight: 700,
                    }
                  : {
                      background: 'var(--bg-section)',
                      borderColor: 'var(--border)',
                      color: 'var(--text-sub)',
                      opacity: 0.6,
                    }),
              }}
            >
              <span
                style={{
                  ...st.colorDot,
                  background: isActive ? cat.color : '#a1a1aa',
                }}
              />
              <span>{cat.name}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

const st = {
  card: {
    background: 'var(--bg-card)',
    borderRadius: 16,
    padding: 14,
    border: '1px solid var(--border)',
    boxShadow: 'var(--shadow-sm)',
  },
  topRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  heading: {
    fontSize: 12,
    fontWeight: 700,
    color: 'var(--text)',
  },
  actionRow: {
    display: 'flex',
    gap: 8,
  },
  textBtn: {
    background: 'none',
    border: 'none',
    color: 'var(--primary)',
    fontSize: 11,
    fontWeight: 700,
    cursor: 'pointer',
    padding: 0,
  },
  chipsContainer: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: 6,
  },
  chip: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    padding: '5px 10px',
    borderRadius: 20,
    border: '1.5px solid transparent',
    fontSize: 11,
    cursor: 'pointer',
    transition: 'all 0.2s ease',
  },
  colorDot: {
    width: 8,
    height: 8,
    borderRadius: '50%',
    flexShrink: 0,
  },
};
