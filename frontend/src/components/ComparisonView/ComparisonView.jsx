import React, { useState, useEffect } from 'react';
import { apiFetch, fRp } from '../../api';
import GranularityToggle from './GranularityToggle';
import RangePicker from './RangePicker';
import ChartModeToggle from './ChartModeToggle';
import TypeToggle from './TypeToggle';
import CategoryFilter from './CategoryFilter';
import ComparisonChart from './ComparisonChart';
import { Loader2, AlertCircle, TrendingUp } from 'lucide-react';

export default function ComparisonView({ token, wallet }) {
  const [granularity, setGranularity] = useState('month'); // 'month' | 'year'
  const [chartMode, setChartMode] = useState('stacked'); // 'stacked' | 'grouped'
  const [type, setType] = useState('expense'); // 'expense' | 'income'
  
  // Default range
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonthStr = `${currentYear}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  
  // 6 months ago
  const sixMonthsAgo = new Date();
  sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 5);
  const startMonthStr = `${sixMonthsAgo.getFullYear()}-${String(sixMonthsAgo.getMonth() + 1).padStart(2, '0')}`;

  const [dateRange, setDateRange] = useState({
    start: startMonthStr,
    end: currentMonthStr
  });

  const [activeCategories, setActiveCategories] = useState([]);
  const [chartData, setChartData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  // Handle Granularity change
  const handleGranularityChange = (newGranularity) => {
    setGranularity(newGranularity);
    if (newGranularity === 'year') {
      setDateRange({
        start: String(currentYear - 2),
        end: String(currentYear)
      });
    } else {
      setDateRange({
        start: startMonthStr,
        end: currentMonthStr
      });
    }
  };

  // Fetch report data
  useEffect(() => {
    let isMounted = true;
    setLoading(true);
    setError(null);

    const query = new URLSearchParams({
      granularity,
      type,
      start: dateRange.start || '',
      end: dateRange.end || '',
    });
    if (wallet?.id) query.append('wallet_id', wallet.id);

    apiFetch(`/reports/comparison?${query.toString()}`, {}, token)
      .then((data) => {
        if (!isMounted) return;
        setChartData(data);
        // Default active categories: all category ids
        const catIds = (data.categories || []).map(c => c.id);
        setActiveCategories(catIds);
      })
      .catch((err) => {
        if (!isMounted) return;
        setError(err.message || 'Gagal memuat data perbandingan');
      })
      .finally(() => {
        if (isMounted) setLoading(false);
      });

    return () => { isMounted = false; };
  }, [granularity, type, dateRange, wallet, token]);

  const toggleCategory = (catId) => {
    setActiveCategories(prev => 
      prev.includes(catId) ? prev.filter(id => id !== catId) : [...prev, catId]
    );
  };

  const selectAllCategories = () => {
    if (!chartData) return;
    setActiveCategories(chartData.categories.map(c => c.id));
  };

  const deselectAllCategories = () => {
    setActiveCategories([]);
  };

  return (
    <div style={st.container}>
      {/* HEADER */}
      <div style={st.headerCard}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={st.iconBox}>
            <TrendingUp size={22} color="var(--primary)" />
          </div>
          <div>
            <div style={st.title}>Perbandingan {type === 'income' ? 'Pemasukan' : 'Pengeluaran'}</div>
            <div style={st.subtitle}>Analisis tren & perbandingan per kategori</div>
          </div>
        </div>
      </div>

      {/* CONTROLS BAR */}
      <div style={st.controlsCard}>
        <div style={st.toggleRow}>
          <TypeToggle type={type} onChange={setType} />
          <GranularityToggle granularity={granularity} onChange={handleGranularityChange} />
          <ChartModeToggle mode={chartMode} onChange={setChartMode} />
        </div>

        <div style={{ marginTop: 12 }}>
          <RangePicker 
            granularity={granularity} 
            dateRange={dateRange} 
            onChange={setDateRange} 
          />
        </div>
      </div>

      {/* CATEGORY FILTER CHIPS */}
      {chartData && chartData.categories && chartData.categories.length > 0 && (
        <CategoryFilter
          categories={chartData.categories}
          activeCategories={activeCategories}
          onToggle={toggleCategory}
          onSelectAll={selectAllCategories}
          onDeselectAll={deselectAllCategories}
        />
      )}

      {/* CONTENT AREA: CHART / LOADING / EMPTY */}
      <div style={st.chartCard}>
        {loading ? (
          <div style={st.centerBox}>
            <Loader2 size={32} className="animate-spin" color="var(--primary)" />
            <div style={{ marginTop: 8, fontSize: 13, color: 'var(--text-sub)' }}>Memuat data chart...</div>
          </div>
        ) : error ? (
          <div style={st.centerBox}>
            <AlertCircle size={32} color="#ef4444" />
            <div style={{ marginTop: 8, fontSize: 13, color: '#ef4444' }}>{error}</div>
          </div>
        ) : !chartData || !chartData.categories || chartData.categories.length === 0 ? (
          <div style={st.centerBox}>
            <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-sub)' }}>Belum ada data pengeluaran</div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
              Coba ubah filter rentang waktu atau tambahkan transaksi baru.
            </div>
          </div>
        ) : (
          <ComparisonChart
            granularity={granularity}
            chartMode={chartMode}
            periods={chartData.periods || []}
            categories={chartData.categories || []}
            activeCategories={activeCategories}
          />
        )}
      </div>
    </div>
  );
}

const st = {
  container: {
    display: 'flex',
    flexDirection: 'column',
    gap: 14,
  },
  headerCard: {
    background: 'var(--bg-card)',
    borderRadius: 16,
    padding: '16px 20px',
    border: '1.5px solid var(--border)',
    boxShadow: 'var(--shadow-sm)',
  },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    background: 'var(--primary-light)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 16,
    fontWeight: 800,
    color: 'var(--text)',
    letterSpacing: '-0.3px',
  },
  subtitle: {
    fontSize: 12,
    color: 'var(--text-sub)',
    marginTop: 2,
  },
  controlsCard: {
    background: 'var(--bg-card)',
    borderRadius: 16,
    padding: 14,
    border: '1px solid var(--border)',
    boxShadow: 'var(--shadow-sm)',
  },
  toggleRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
    flexWrap: 'wrap',
  },
  chartCard: {
    background: 'var(--bg-card)',
    borderRadius: 16,
    padding: '16px 12px',
    border: '1px solid var(--border)',
    boxShadow: 'var(--shadow-sm)',
    minHeight: 340,
    display: 'flex',
    flexDirection: 'column',
  },
  centerBox: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '40px 20px',
    textAlign: 'center',
  },
};
