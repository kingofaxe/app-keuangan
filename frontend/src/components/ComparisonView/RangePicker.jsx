import React from 'react';
import { Calendar } from 'lucide-react';

export default function RangePicker({ granularity, dateRange, onChange }) {
  const isMonth = granularity === 'month';
  const now = new Date();
  const currentYear = now.getFullYear();

  const handlePresetChange = (e) => {
    const val = e.target.value;
    if (!val) return;

    if (isMonth) {
      const endYearMonth = `${currentYear}-${String(now.getMonth() + 1).padStart(2, '0')}`;
      if (val === '3m') {
        const s = new Date();
        s.setMonth(s.getMonth() - 2);
        const startStr = `${s.getFullYear()}-${String(s.getMonth() + 1).padStart(2, '0')}`;
        onChange({ start: startStr, end: endYearMonth });
      } else if (val === '6m') {
        const s = new Date();
        s.setMonth(s.getMonth() - 5);
        const startStr = `${s.getFullYear()}-${String(s.getMonth() + 1).padStart(2, '0')}`;
        onChange({ start: startStr, end: endYearMonth });
      } else if (val === '12m') {
        const s = new Date();
        s.setMonth(s.getMonth() - 11);
        const startStr = `${s.getFullYear()}-${String(s.getMonth() + 1).padStart(2, '0')}`;
        onChange({ start: startStr, end: endYearMonth });
      }
    } else {
      const endYearStr = String(currentYear);
      if (val === '3y') {
        onChange({ start: String(currentYear - 2), end: endYearStr });
      } else if (val === '5y') {
        onChange({ start: String(currentYear - 4), end: endYearStr });
      } else if (val === 'all') {
        onChange({ start: String(currentYear - 9), end: endYearStr });
      }
    }
  };

  return (
    <div style={st.container}>
      <div style={st.labelRow}>
        <Calendar size={14} color="var(--text-sub)" />
        <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-sub)' }}>Rentang Waktu:</span>
      </div>

      <div style={st.inputGroup}>
        <select style={st.select} onChange={handlePresetChange} defaultValue={isMonth ? '6m' : '3y'}>
          {isMonth ? (
            <>
              <option value="3m">3 Bulan Terakhir</option>
              <option value="6m">6 Bulan Terakhir</option>
              <option value="12m">12 Bulan Terakhir</option>
              <option value="custom">Kustom</option>
            </>
          ) : (
            <>
              <option value="3y">3 Tahun Terakhir</option>
              <option value="5y">5 Tahun Terakhir</option>
              <option value="all">10 Tahun Terakhir</option>
              <option value="custom">Kustom</option>
            </>
          )}
        </select>

        <div style={st.customRange}>
          {isMonth ? (
            <>
              <input
                type="month"
                value={dateRange.start || ''}
                style={st.dateInput}
                onChange={(e) => onChange({ ...dateRange, start: e.target.value })}
              />
              <span style={{ fontSize: 12, color: 'var(--text-sub)' }}>s/d</span>
              <input
                type="month"
                value={dateRange.end || ''}
                style={st.dateInput}
                onChange={(e) => onChange({ ...dateRange, end: e.target.value })}
              />
            </>
          ) : (
            <>
              <input
                type="number"
                placeholder="Tahun Mulai"
                min="2000"
                max="2100"
                value={dateRange.start || ''}
                style={{ ...st.dateInput, width: 85 }}
                onChange={(e) => onChange({ ...dateRange, start: e.target.value })}
              />
              <span style={{ fontSize: 12, color: 'var(--text-sub)' }}>s/d</span>
              <input
                type="number"
                placeholder="Tahun Akhir"
                min="2000"
                max="2100"
                value={dateRange.end || ''}
                style={{ ...st.dateInput, width: 85 }}
                onChange={(e) => onChange({ ...dateRange, end: e.target.value })}
              />
            </>
          )}
        </div>
      </div>
    </div>
  );
}

const st = {
  container: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    flexWrap: 'wrap',
    background: 'var(--bg-section)',
    padding: '8px 12px',
    borderRadius: 12,
    border: '1px solid var(--border)',
  },
  labelRow: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
  },
  inputGroup: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  select: {
    padding: '5px 10px',
    borderRadius: 8,
    border: '1px solid var(--border)',
    background: 'var(--bg-card)',
    color: 'var(--text)',
    fontSize: 12,
    fontWeight: 600,
    outline: 'none',
    cursor: 'pointer',
  },
  customRange: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
  },
  dateInput: {
    padding: '4px 8px',
    borderRadius: 8,
    border: '1px solid var(--border)',
    background: 'var(--bg-card)',
    color: 'var(--text)',
    fontSize: 12,
    outline: 'none',
  },
};
