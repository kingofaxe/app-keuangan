import React from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer
} from 'recharts';
import { fRp, MONTHS } from '../../api';

// Format short nominal for Y Axis (e.g. 1.5jt, 500k)
const formatYAxis = (num) => {
  if (!num || num === 0) return '0';
  if (Math.abs(num) >= 1000000) {
    const val = (num / 1000000).toFixed(1).replace(/\.0$/, '');
    return `${val}jt`;
  }
  if (Math.abs(num) >= 1000) {
    const val = (num / 1000).toFixed(0);
    return `${val}k`;
  }
  return String(num);
};

// Format period label on X Axis
const formatPeriodLabel = (periodStr, granularity) => {
  if (granularity === 'year') {
    return periodStr;
  }
  // format YYYY-MM -> "Mar 26"
  const parts = periodStr.split('-');
  if (parts.length === 2) {
    const y = parts[0].slice(-2);
    const mIdx = parseInt(parts[1], 10) - 1;
    const mName = MONTHS[mIdx] ? MONTHS[mIdx].slice(0, 3) : parts[1];
    return `${mName} '${y}`;
  }
  return periodStr;
};

// Custom Tooltip Component
const CustomTooltip = ({ active, payload, label, granularity }) => {
  if (!active || !payload || !payload.length) return null;

  const titleLabel = formatPeriodLabel(label, granularity);
  const totalPeriod = payload.reduce((sum, entry) => sum + (Number(entry.value) || 0), 0);

  return (
    <div style={st.tooltipBox}>
      <div style={st.tooltipHeader}>{titleLabel}</div>
      <div style={st.tooltipTotal}>
        Total: <span style={{ color: 'var(--primary)', fontWeight: 800 }}>{fRp(totalPeriod)}</span>
      </div>
      <div style={st.tooltipDivider} />
      <div style={st.tooltipList}>
        {payload
          .filter(p => p.value > 0)
          .sort((a, b) => b.value - a.value)
          .map((entry, index) => (
            <div key={index} style={st.tooltipItem}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <span style={{ width: 8, height: 8, borderRadius: '50%', background: entry.color }} />
                <span style={{ color: 'var(--text-sub)' }}>{entry.name}</span>
              </div>
              <span style={{ fontWeight: 700, color: 'var(--text)' }}>{fRp(entry.value)}</span>
            </div>
          ))}
      </div>
    </div>
  );
};

export default function ComparisonChart({
  granularity,
  chartMode,
  periods,
  categories,
  activeCategories
}) {
  // Filter active categories
  const filteredCategories = categories.filter(c => activeCategories.includes(c.id));

  // Transform data to recharts format: [{ period: '2026-03', 'Kebutuhan Pokok': 3800000, ... }]
  const chartData = periods.map((period, pIdx) => {
    const row = { period };
    filteredCategories.forEach(cat => {
      row[cat.name] = cat.data[pIdx] || 0;
    });
    return row;
  });

  const isStacked = chartMode === 'stacked';

  return (
    <div style={st.chartContainer}>
      <div style={st.scrollableWrapper}>
        <div style={{ minWidth: periods.length > 6 ? periods.length * 80 : '100%', height: 320 }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={chartData}
              margin={{ top: 20, right: 15, left: -10, bottom: 5 }}
            >
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" opacity={0.5} />
              <XAxis
                dataKey="period"
                tickFormatter={(val) => formatPeriodLabel(val, granularity)}
                tick={{ fontSize: 11, fill: 'var(--text-sub)' }}
                axisLine={{ stroke: 'var(--border)' }}
                tickLine={false}
              />
              <YAxis
                tickFormatter={formatYAxis}
                tick={{ fontSize: 11, fill: 'var(--text-sub)' }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip content={<CustomTooltip granularity={granularity} />} />
              <Legend
                wrapperStyle={{ paddingTop: 10, fontSize: 12 }}
                iconType="circle"
                iconSize={8}
              />

              {filteredCategories.map((cat) => (
                <Bar
                  key={cat.id}
                  dataKey={cat.name}
                  name={cat.name}
                  fill={cat.color}
                  stackId={isStacked ? 'a' : undefined}
                  radius={isStacked ? [0, 0, 0, 0] : [4, 4, 0, 0]}
                  maxBarSize={45}
                />
              ))}
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}

const st = {
  chartContainer: {
    width: '100%',
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
  },
  scrollableWrapper: {
    width: '100%',
    overflowX: 'auto',
    WebkitOverflowScrolling: 'touch',
  },
  tooltipBox: {
    background: 'var(--bg-card)',
    border: '1.5px solid var(--border)',
    borderRadius: 12,
    padding: '10px 14px',
    boxShadow: 'var(--shadow-md)',
    minWidth: 180,
    fontSize: 12,
  },
  tooltipHeader: {
    fontWeight: 800,
    fontSize: 13,
    color: 'var(--text)',
  },
  tooltipTotal: {
    fontSize: 11,
    color: 'var(--text-sub)',
    marginTop: 2,
  },
  tooltipDivider: {
    height: 1,
    background: 'var(--border)',
    margin: '6px 0',
  },
  tooltipList: {
    display: 'flex',
    flexDirection: 'column',
    gap: 4,
    maxHeight: 180,
    overflowY: 'auto',
  },
  tooltipItem: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
    fontSize: 11,
  },
};
