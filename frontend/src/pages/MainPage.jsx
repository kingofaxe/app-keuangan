import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth }  from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { apiFetch } from '../api';
import { G, S, R, T, SH }  from '../theme';
import {
  BarChart3,
  Calendar,
  CalendarDays,
  Wallet,
  Landmark,
  PlusCircle,
  Zap,
  History,
  Tag,
  Settings as SettingsIcon,
  Sun,
  Moon,
  ShieldAlert,
  LogOut,
  User,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Copy,
  Edit3,
  X,
  TrendingUp,
  Users,
  Eye,
  RefreshCw
} from 'lucide-react';
import Dashboard     from '../components/Dashboard';
import Mingguan      from '../components/Mingguan';
import Tabungan      from '../components/Tabungan';
import Bulanan       from '../components/Bulanan';
import ComparisonView from '../components/ComparisonView/ComparisonView';
import Riwayat       from '../components/Riwayat';
import TambahForm    from '../components/TambahForm';
import Kategori      from '../components/Kategori';
import Dompet        from '../components/Dompet';
import Settings      from '../components/Settings';
import DashboardReal from '../components/DashboardReal';
import TransaksiCepat from '../components/TransaksiCepat';

const MENU = [
  { id:'dashboard', icon: BarChart3, label:'Tahunan'  },
  { id:'mingguan',  icon: CalendarDays, label:'Mingguan' },
  { id:'real',      icon: Wallet, label:'Saldo'    },
  { id:'tabungan',  icon: Landmark, label:'Tabungan' },
  { id:'bulanan',   icon: Calendar, label:'Bulanan'  },
  { id:'perbandingan', icon: TrendingUp, label:'Tren' },
  { id:'tambah',    icon: PlusCircle, label:'Tambah'   },
  { id:'cepat',     icon: Zap, label:'Cepat'    },
  { id:'riwayat',   icon: History, label:'Riwayat'  },
  { id:'kategori',  icon: Tag, label:'Kategori' },
  { id:'dompet',    icon: Wallet, label:'Dompet'   },
  { id:'settings',  icon: SettingsIcon, label:'Settings' },
];
const NON_HIDEABLE = ['tambah','settings'];
const DEFAULT_ORDER = MENU.map(m => m.id);

export default function MainPage() {
  const { token, user, logout } = useAuth();
  const { dark, toggle: toggleDark } = useTheme();
  const navigate = useNavigate();

  const [wallets,    setWallets]    = useState([]);
  const [wallet,     setWallet]     = useState(null);
  const [section,    setSection]    = useState('dashboard');
  const [allData,    setAllData]    = useState({});
  const [activeData, setActiveData] = useState({ categories:[], transactions:[] });
  const [status,     setStatus]     = useState({ msg:'Memuat data...', type:'syncing' });
  const [loading,    setLoading]    = useState(false);
  const [editTx,     setEditTx]     = useState(null);
  const [dupTx,      setDupTx]      = useState(null);

  const handleDuplicate = (tx) => {
    // Buat salinan data tanpa id agar menjadi transaksi baru (POST), tanggal diset ke hari ini
    const todayStr = new Date().toISOString().slice(0, 10);
    setDupTx({
      ...tx,
      id: null,
      date: todayStr
    });
  };

  const [prefs,      setPrefs]      = useState({
    menuOrder: DEFAULT_ORDER, hiddenSections:[], tabInCats:[], tabOutCats:[], saldoWallets: null, tabWallets: null
  });

  const handlePrefsChange = useCallback((p) => {
    const merged = [...(p.menuOrder || DEFAULT_ORDER), ...DEFAULT_ORDER.filter(id => !(p.menuOrder || []).includes(id))];
    setPrefs(prev => ({ ...prev, ...p, menuOrder: merged }));
  }, []);

  const loadWallets = useCallback(async () => {
    try {
      const ws = await apiFetch('/wallets', {}, token);
      setWallets(ws);
      return ws;
    } catch { logout(); navigate('/login'); return []; }
  }, [token]);

  const loadPrefs = useCallback(async (allCats) => {
    try {
      const p = await apiFetch('/preferences', {}, token);
      const saved = p.menuOrder?.length ? p.menuOrder : DEFAULT_ORDER;
      const merged = [...saved, ...DEFAULT_ORDER.filter(id => !saved.includes(id))];
      setPrefs({ ...p, menuOrder: merged, _allCats: allCats || [] });
    } catch {}
  }, [token]);

  const loadOneWallet = useCallback(async (w) => {
    const [cats, txs] = await Promise.all([
      apiFetch(`/categories?wallet_id=${w.id}`, {}, token),
      apiFetch(`/transactions/all?wallet_id=${w.id}`, {}, token),
    ]);
    return { categories: cats, transactions: txs };
  }, [token]);

  const loadAllWallets = useCallback(async (ws) => {
    const map = {}; const allCatsMap = {};
    for (const w of ws) {
      const d = await loadOneWallet(w);
      map[w.id] = d;
      // Update allData per wallet agar section yg sudah load bisa langsung render
      setAllData(prev => ({ ...prev, [w.id]: d }));
      d.categories.forEach(cat => {
        const key = cat.name + '_' + cat.type;
        if (!allCatsMap[key]) allCatsMap[key] = cat;
      });
    }
    return { map, allCats: Object.values(allCatsMap) };
  }, [loadOneWallet]);

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const ws = await loadWallets();
        if (!ws.length) {
          setStatus({ msg:'Terhubung (belum ada dompet)', type:'' });
          return;
        }
        setWallet(ws[0]);
        const { map, allCats } = await loadAllWallets(ws);
        setActiveData(map[ws[0].id] || { categories:[], transactions:[] });
        await loadPrefs(allCats);
        setStatus({ msg:'Terhubung', type:'' });
      } catch { setStatus({ msg:'Gagal koneksi', type:'error' }); }
      finally { setLoading(false); }
    })();
  }, []);

  useEffect(() => {
    if (!wallet) return;
    // Kalau sudah ada di cache, langsung pakai
    if (allData[wallet.id]) {
      setActiveData(allData[wallet.id]);
      return;
    }
    // Kalau belum ada (wallet baru), fetch dulu
    setLoading(true);
    loadOneWallet(wallet).then(d => {
      setAllData(prev => ({ ...prev, [wallet.id]: d }));
      setActiveData(d);
    }).catch(() => {}).finally(() => setLoading(false));
  }, [wallet]);

  const refresh = useCallback(async () => {
    setLoading(true);
    setStatus({ msg:'Menyinkronkan...', type:'syncing' });
    try {
      const ws = await loadWallets();
      if (!ws.length) {
        setWallet(null);
        setActiveData({ categories:[], transactions:[] });
        setStatus({ msg:'Tersinkron', type:'' });
        return;
      }
      const { map } = await loadAllWallets(ws);
      const w = ws.find(x => x.id===wallet?.id) || ws[0];
      setWallet(w);
      setActiveData(map[w.id] || { categories:[], transactions:[] });
      setStatus({ msg:'Tersinkron', type:'' });
    } catch { setStatus({ msg:'Gagal sinkron', type:'error' }); }
    finally { setLoading(false); }
  }, [wallet, loadWallets, loadAllWallets]);

  const refreshWallets = async () => {
    const ws = await loadWallets();
    if (ws.length) {
      const { map } = await loadAllWallets(ws);
      const w = ws.find(x => x.id===wallet?.id) || ws[0];
      setWallet(w);
      setActiveData(map[w.id] || { categories:[], transactions:[] });
    }
  };

  const menuOrder  = prefs.menuOrder || DEFAULT_ORDER;
  const hidden     = prefs.hiddenSections || [];
  const visibleIds = menuOrder.filter(id => NON_HIDEABLE.includes(id) || !hidden.includes(id));
  const visibleMenu = visibleIds.map(id => MENU.find(m => m.id===id)).filter(Boolean);

  const statusBg  = status.type==='error' ? '#fee2e2' : status.type==='syncing' ? '#fef3c7' : '#dcfce7';
  const statusClr = status.type==='error' ? '#991b1b' : status.type==='syncing' ? '#92400e' : '#166534';

  const isAdmin = user?.isAdmin===true || user?.isAdmin==='true';
  const isViewOnly = wallet?.access_role === 'view';
  const canEditWallet = Boolean(wallet && !isViewOnly);

  return (
    <div style={st.page}>
      {loading && <div style={st.topBar}/>}

      {/* ══ MAIN CONTAINER ══ */}
      <div style={st.container}>

        {/* HEADER */}
        <div style={{ ...st.header, background: 'var(--bg-app)', color: 'var(--text)', borderBottom: '1px solid var(--border)', padding: '16px 20px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{ width: 42, height: 42, borderRadius: '50%', background: 'var(--primary-light)', border: '1.5px solid var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text)' }}>
              <User size={20} />
            </div>
            <div>
              <div style={{ fontSize: 10, color: 'var(--text-sub)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.5px' }}>Welcome back,</div>
              <div style={{ fontSize: 14, fontWeight: 800, textTransform: 'capitalize', color: 'var(--text)', letterSpacing: '-0.3px' }}>{user?.displayName || 'User'}</div>
            </div>
          </div>
          <div style={st.headerActions}>
            <button style={st.iconBtn} onClick={toggleDark} title={dark?'Mode Terang':'Mode Gelap'}>
              {dark ? <Sun size={17} /> : <Moon size={17} />}
            </button>
            {isAdmin && (
              <button style={{...st.headerBtn, background:'var(--primary)', border:'none', color: '#111', display:'flex', alignItems:'center', gap:4}}
                onClick={() => navigate('/admin')}>
                <ShieldAlert size={14} /> Admin
              </button>
            )}
            <button style={{ ...st.headerBtn, background: 'rgba(0,0,0,0.03)', border: '1px solid var(--border)', display:'flex', alignItems:'center', gap:4 }} onClick={() => { logout(); navigate('/login'); }}>
              <LogOut size={14} /> Keluar
            </button>
          </div>
        </div>

        {/* STATUS BAR */}
        <div style={{padding:'6px 16px', fontSize:11, background:statusBg, color:statusClr, letterSpacing:.2, display:'flex', alignItems:'center', justifyContent:'space-between', gap:6}}>
          <div style={{display:'flex', alignItems:'center', gap:6}}>
            {status.type==='error' ? <AlertCircle size={13} /> : status.type==='syncing' ? <Loader2 size={13} className="animate-spin" /> : <CheckCircle2 size={13} />}
            <span>{status.msg}</span>
          </div>
          <button
            type="button"
            onClick={refresh}
            disabled={loading}
            title="Sinkronkan Data Terbaru"
            style={{background:'rgba(0,0,0,0.06)',border:'none',color:statusClr,borderRadius:8,padding:'3px 8px',fontSize:10,fontWeight:700,cursor:'pointer',display:'flex',alignItems:'center',gap:4}}
          >
            <RefreshCw size={11} className={loading ? 'animate-spin' : ''} /> Sync
          </button>
        </div>

        {/* WALLET TABS */}
        <div style={{ ...st.walletRow, background: 'var(--bg-page)', padding: '12px 16px', gap: 10, overflowX: 'auto' }}>
          {wallets.map(w => {
            const cleanLabel = (w.label || '').replace(/^[\uD800-\uDBFF][\uDC00-\uDFFF]|\p{Emoji}\s*/gu, '').trim() || w.name;
            const isSelected = wallet?.id===w.id;
            const isShared = Boolean(w.is_shared);
            const isView = w.access_role === 'view';
            return (
              <button key={w.id}
                onClick={() => setWallet(w)}
                style={{
                  ...st.walletBtn,
                  borderRadius: 16,
                  padding: '10px 14px',
                  border: isSelected ? '2px solid var(--primary)' : '1.5px solid var(--border)',
                  background: isSelected ? 'var(--primary)' : 'var(--bg-card)',
                  color: isSelected ? '#111' : 'var(--text)',
                  boxShadow: isSelected ? 'var(--shadow-sm)' : 'none',
                  transition: 'all 0.2s',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                  fontWeight: 700,
                  whiteSpace: 'nowrap'
                }}>
                {isShared ? <Users size={15} /> : <Wallet size={16} />}
                <span>{cleanLabel}</span>
                {isShared && isView && (
                  <span style={{
                    fontSize:9, fontWeight:800, padding:'2px 6px', borderRadius:10,
                    background: isSelected ? 'rgba(0,0,0,0.12)' : 'rgba(59,130,246,0.14)',
                    color: isSelected ? '#111' : '#1d4ed8',
                    display:'inline-flex', alignItems:'center', gap:3
                  }}>
                    <Eye size={10} /> View
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* SHARED WALLET INFO BANNER */}
        {wallet?.is_shared && (
          <div style={{
            padding:'7px 16px',
            fontSize:11,
            display:'flex',
            alignItems:'center',
            justifyContent:'space-between',
            flexWrap:'wrap',
            gap:6,
            background: isViewOnly ? 'rgba(59,130,246,0.08)' : 'rgba(34,197,94,0.08)',
            color: isViewOnly ? '#1d4ed8' : '#15803d',
            borderBottom:'1px solid var(--border)'
          }}>
            <span style={{display:'flex',alignItems:'center',gap:6,fontWeight:700}}>
              {isViewOnly ? <Eye size={13} /> : <Users size={13} />}
              {isViewOnly ? 'Dompet Bersama · Mode Lihat Saja (View Only)' : 'Dompet Bersama · Akses Edit'}
            </span>
            {wallet.members?.length > 0 && (
              <span style={{opacity:0.85,fontSize:10}}>
                Anggota: {wallet.members.map(m => `${m.display_name} (${m.role === 'edit' ? 'Edit' : 'View'})`).join(', ')}
              </span>
            )}
          </div>
        )}

        {/* BOTTOM NAV */}
        <div style={{ 
          ...st.nav, 
          background: 'var(--bg-card)', 
          borderBottom: 'none', 
          borderTop: '1px solid var(--border)', 
          padding: '8px 12px', 
          display: 'flex', 
          gap: 6,
          justifyContent: 'space-around',
          boxShadow: '0 -4px 16px rgba(0,0,0,0.03)'
        }}>
          {visibleMenu.map(m => {
            const isActive = section === m.id;
            const IconComponent = m.icon;
            return (
              <button key={m.id}
                style={{
                  ...st.navBtn,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: '8px 12px',
                  borderRadius: 16,
                  background: isActive ? 'var(--primary-light)' : 'transparent',
                  color: isActive ? 'var(--text)' : 'var(--text-sub)',
                  borderBottom: 'none',
                  minWidth: 56,
                  transition: 'all 0.2s ease',
                  transform: isActive ? 'scale(1.05)' : 'none',
                  fontWeight: isActive ? '800' : '500'
                }}
                onClick={() => setSection(m.id)}>
                <div style={{ marginBottom: 3, display:'flex', alignItems:'center', justifyContent:'center' }}>
                  <IconComponent size={20} strokeWidth={isActive ? 2.5 : 1.8} />
                </div>
                <span style={{ fontSize: 10, display: 'block', letterSpacing: '-0.1px' }}>{m.label}</span>
              </button>
            );
          })}
        </div>

        {/* CONTENT */}
        <div style={st.content}>
          {section==='dashboard' && <Dashboard    data={activeData}/>}
          {section==='mingguan'  && <Mingguan     data={activeData}/>}
          {section==='real'      && <DashboardReal token={token} wallets={wallets} allData={allData} prefs={prefs} onPrefsChange={handlePrefsChange}/>}
          {section==='tabungan'  && <Tabungan     token={token} wallets={wallets} allData={allData} prefs={prefs} onPrefsChange={handlePrefsChange}/>}
          {section==='bulanan'   && <Bulanan      data={activeData}/>}
          {section==='perbandingan' && <ComparisonView token={token} wallet={wallet}/>}
          {section==='riwayat'   && <Riwayat      data={activeData} token={token} wallet={wallet} canEdit={canEditWallet} onRefresh={refresh} onEdit={tx => canEditWallet && setEditTx(tx)} onDuplicate={tx => canEditWallet && handleDuplicate(tx)}/>}
          {section==='tambah'    && <TambahForm   data={activeData} token={token} wallet={wallet} canEdit={canEditWallet} onRefresh={refresh} onDone={()=>setSection('tambah')}/>}
          {section==='cepat'     && <TransaksiCepat token={token} wallet={wallet} canEdit={canEditWallet} data={activeData} onRefresh={refresh}/>}
          {section==='kategori'  && <Kategori     data={activeData} token={token} wallet={wallet} canEdit={canEditWallet} onRefresh={refresh}/>}
          {section==='dompet'    && <Dompet       wallets={wallets} token={token} isAdmin={isAdmin} onRefresh={refreshWallets}/>}
          {section==='settings'  && <Settings     token={token} wallets={wallets} allCategories={prefs._allCats||[]} prefs={prefs} onPrefsChange={handlePrefsChange}/>}
        </div>
      </div>

      {/* EDIT MODAL */}
      {editTx && (
        <div style={st.overlay} onClick={() => setEditTx(null)}>
          <div style={st.modal} onClick={e => e.stopPropagation()}>
            <div style={st.modalHead}>
              <div style={{fontWeight:700, fontSize:15, color:'var(--text)', display:'flex', alignItems:'center', gap:8}}>
                <Edit3 size={18} /> Edit Transaksi
              </div>
              <button style={{background:'none',border:'none',color:'var(--text-muted)',cursor:'pointer',display:'flex',alignItems:'center'}}
                onClick={() => setEditTx(null)}>
                <X size={20} />
              </button>
            </div>
            <TambahForm data={activeData} token={token} wallet={wallet} editTx={editTx}
              onRefresh={refresh} onDone={() => setEditTx(null)}/>
          </div>
        </div>
      )}

      {/* DUPLICATE MODAL */}
      {dupTx && (
        <div style={st.overlay} onClick={() => setDupTx(null)}>
          <div style={st.modal} onClick={e => e.stopPropagation()}>
            <div style={st.modalHead}>
              <div style={{fontWeight:700, fontSize:15, color:'var(--text)', display:'flex', alignItems:'center', gap:8}}>
                <Copy size={18} /> Buat Transaksi Serupa
              </div>
              <button style={{background:'none',border:'none',color:'var(--text-muted)',cursor:'pointer',display:'flex',alignItems:'center'}}
                onClick={() => setDupTx(null)}>
                <X size={20} />
              </button>
            </div>
            <TambahForm data={activeData} token={token} wallet={wallet} editTx={dupTx}
              onRefresh={refresh} onDone={() => setDupTx(null)}/>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── STYLES ──────────────────────────────────────────────────
const st = {
  page:       { minHeight:'100vh', padding:'12px 12px 20px', background:'var(--bg-page)' },
  topBar:     { position:'fixed', top:0, left:0, width:'100%', height:3, background:'var(--primary)', zIndex:9999 },
  container:  { maxWidth:680, margin:'0 auto', background:'var(--bg-app)', borderRadius:R.xl, boxShadow:'var(--shadow-app)', overflow:'hidden' },
  header:     { background:G.primary, color:'#111', padding:`${S.lg}px ${S.xl}px`, display:'flex', justifyContent:'space-between', alignItems:'center', gap:S.sm },
  headerTitle:{ fontSize:16, fontWeight:800, letterSpacing:-.3 },
  headerSub:  { fontSize:11, opacity:.75, marginTop:2 },
  headerActions:{ display:'flex', gap:S.sm, alignItems:'center', flexShrink:0 },
  iconBtn:    { background:'rgba(0,0,0,.06)', border:'1px solid rgba(0,0,0,.08)', color:'#111', width:34, height:34, borderRadius:R.sm, fontSize:16, display:'flex', alignItems:'center', justifyContent:'center' },
  headerBtn:  { background:'rgba(0,0,0,.06)', border:'1px solid rgba(0,0,0,.08)', color:'#111', padding:`${S.xs}px ${S.sm}px`, borderRadius:R.sm, fontSize:12, fontWeight:600 },
  walletRow:  { display:'flex', gap:S.sm, padding:`${S.md}px ${S.lg}px`, background:'var(--wallet-bg)', borderBottom:'1px solid var(--nav-border)' },
  walletBtn:  { flex:1, padding:`${S.sm}px ${S.xs}px`, border:'2px solid var(--border)', background:'var(--bg-card)', color:'var(--text)', borderRadius:R.md, fontSize:13, fontWeight:700 },
  walletBtnActive: { background:G.primary, color:'#111', borderColor:'transparent' },
  nav:        { display:'flex', background:'var(--nav-bg)', borderBottom:'2px solid var(--nav-border)', overflowX:'auto' },
  navBtn:     { flex:'0 0 auto', minWidth:52, padding:`${S.sm}px ${S.xs}px`, border:'none', borderBottom:'3px solid transparent', background:'transparent', color:'var(--text-muted)', textAlign:'center', cursor:'pointer' },
  navBtnActive: { color:'#111', borderBottomColor:'var(--primary)' },
  content:    { padding:S.lg, minHeight:300, background:'var(--bg-app)' },
  overlay:    { position:'fixed', top:0, left:0, width:'100%', height:'100%', background:'rgba(0,0,0,.5)', zIndex:3000, display:'flex', alignItems:'flex-end', justifyContent:'center' },
  modal:      { background:'var(--bg-app)', padding:S.xl, borderRadius:`${R.xl}px ${R.xl}px 0 0`, width:'100%', maxWidth:680, maxHeight:'90vh', overflowY:'auto' },
  modalHead:  { display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:S.lg },
};
