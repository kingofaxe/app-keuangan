import { swalConfirm, swalSuccess } from '../swal.js';
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { apiFetch, fRp, MONTHS, NOW } from '../api';
import { G, R, S, T, SH, sSection, sSecTitle, sRow, sTotalRow, sNavBar, sArrowBtn, sSummaryCard, sSummaryRow, sSummaryItem } from '../theme';
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from 'recharts';
import DashboardReal from '../components/DashboardReal';
import { 
  Users, 
  UserPlus, 
  ShieldAlert, 
  LogOut, 
  ArrowLeft, 
  BarChart2, 
  Calendar, 
  CalendarDays, 
  Wallet, 
  Landmark, 
  ChevronLeft, 
  ChevronRight, 
  Plus, 
  Edit3, 
  Trash2, 
  Save, 
  ArrowDownLeft, 
  ArrowUpRight,
  Shield,
  Eye,
  Check,
  X,
  Settings,
  Share2,
  UserCheck
} from 'lucide-react';

const COLORS = ['#667eea','#22c55e','#f59e0b','#ef4444','#8b5cf6','#0ea5e9','#ec4899','#14b8a6','#f97316','#6366f1','#84cc16','#06b6d4'];

const PieLabel = ({ cx, cy, midAngle, innerRadius, outerRadius, percent }) => {
  if (percent < 0.06) return null;
  const R = Math.PI / 180;
  const r = innerRadius + (outerRadius - innerRadius) * 0.55;
  const x = cx + r * Math.cos(-midAngle * R);
  const y = cy + r * Math.sin(-midAngle * R);
  return (
    <text x={x} y={y} fill="#fff" textAnchor="middle" dominantBaseline="central" fontSize={11} fontWeight={700}>
      {(percent*100).toFixed(0)}%
    </text>
  );
};

const CustomTooltip = ({ active, payload }) => {
  if (!active || !payload?.length) return null;
  const item = payload[0];
  return (
    <div style={{background:'var(--bg-card)',border:'1px solid var(--border)',borderRadius:10,padding:'8px 12px',fontSize:12,boxShadow:'var(--shadow-md)'}}>
      <div style={{fontWeight:700,marginBottom:2,color:'var(--text)'}}>{item.name}</div>
      <div style={{color:item.fill,fontWeight:600}}>{fRp(item.value)}</div>
    </div>
  );
};

// ─── ADMIN DASHBOARD NAVIGATOR ───────────────
function AdminDashboardNav({ transactions, wallets, allData, realBalanceItems, prefs }) {
  const TABS = [
    { label: 'Bulanan', icon: Calendar },
    { label: 'Mingguan', icon: CalendarDays },
    { label: 'Saldo Real', icon: Wallet }
  ];
  const [tabIdx, setTabIdx] = useState(0);

  const CurrentTabIcon = TABS[tabIdx].icon;

  return (
    <div>
      <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',padding:'10px 14px',background:'var(--bg-section)',borderRadius:14,marginBottom:12,border:'1px solid var(--border)'}}>
        <button style={{width:32,height:32,border:'1.5px solid var(--border)',background:'var(--bg-card)',color:'var(--text)',borderRadius:8,fontSize:14,cursor:'pointer',display:'flex',alignItems:'center',justifyContent:'center'}}
          onClick={()=>setTabIdx(i=>Math.max(0,i-1))} disabled={tabIdx===0}>
          <ChevronLeft size={16} />
        </button>
        <div style={{fontWeight:700,fontSize:13,display:'flex',alignItems:'center',gap:6,color:'var(--text)'}}>
          <CurrentTabIcon size={16} /> {TABS[tabIdx].label}
        </div>
        <button style={{width:32,height:32,border:'1.5px solid var(--border)',background:'var(--bg-card)',color:'var(--text)',borderRadius:8,fontSize:14,cursor:'pointer',display:'flex',alignItems:'center',justifyContent:'center'}}
          onClick={()=>setTabIdx(i=>Math.min(TABS.length-1,i+1))} disabled={tabIdx===TABS.length-1}>
          <ChevronRight size={16} />
        </button>
      </div>
      <div style={{display:'flex',justifyContent:'center',gap:6,marginBottom:12}}>
        {TABS.map((_,i)=>(
          <div key={i} style={{width:8,height:8,borderRadius:'50%',background:i===tabIdx?'var(--primary)':'var(--border)',cursor:'pointer',transition:'all .2s'}} onClick={()=>setTabIdx(i)}/>
        ))}
      </div>
      {tabIdx===0 && <AdminBulanan transactions={transactions} wallets={wallets} allData={allData}/>}
      {tabIdx===1 && <AdminMingguan transactions={transactions} wallets={wallets} allData={allData}/>}
      {tabIdx===2 && <DashboardReal wallets={wallets} allData={allData} prefs={prefs} readOnlyItems={realBalanceItems}/>}
    </div>
  );
}

// ─── ADMIN BULANAN ───
function AdminBulanan({ transactions, wallets, allData }) {
  const thisMonth = NOW.getMonth();
  const thisYear  = NOW.getFullYear();

  const txsThisMonth = transactions.filter(t => {
    const d = new Date(t.date);
    return d.getMonth() === thisMonth && d.getFullYear() === thisYear;
  });

  let totInc = 0, totExp = 0;
  txsThisMonth.forEach(t => {
    if (t.type === 'income') totInc += Number(t.amount);
    else totExp += Number(t.amount);
  });
  const saldo = totInc - totExp;

  const walletStats = wallets.map(w => {
    const wtxs = txsThisMonth.filter(t => t.wallet_id === w.id);
    let wInc = 0, wExp = 0;
    const incCat = {}, expCat = {};
    wtxs.forEach(t => {
      const cat = t.sub_category_name || t.category_name || 'Lainnya';
      if (t.type === 'income') { incCat[cat] = (incCat[cat]||0)+Number(t.amount); wInc += Number(t.amount); }
      else { expCat[cat] = (expCat[cat]||0)+Number(t.amount); wExp += Number(t.amount); }
    });
    return { wallet: w, txs: wtxs, incCat, expCat, totInc: wInc, totExp: wExp, saldo: wInc - wExp };
  }).filter(ws => ws.txs.length > 0);

  const incData = Object.entries(
    txsThisMonth.filter(t=>t.type==='income').reduce((acc,t)=>{const c=t.sub_category_name||t.category_name||'Lainnya';acc[c]=(acc[c]||0)+Number(t.amount);return acc;},{})
  ).map(([name,value])=>({name,value})).sort((a,b)=>b.value-a.value);

  const expData = Object.entries(
    txsThisMonth.filter(t=>t.type==='expense').reduce((acc,t)=>{const c=t.sub_category_name||t.category_name||'Lainnya';acc[c]=(acc[c]||0)+Number(t.amount);return acc;},{})
  ).map(([name,value])=>({name,value})).sort((a,b)=>b.value-a.value);

  return (
    <div>
      <div style={{padding:'10px 14px',background:'var(--bg-section)',borderRadius:14,marginBottom:12,textAlign:'center',border:'1px solid var(--border)'}}>
        <div style={{fontSize:13,fontWeight:700,color:'var(--text)',display:'flex',alignItems:'center',justifyContent:'center',gap:6}}>
          <Calendar size={14} /> {MONTHS[thisMonth]} {thisYear}
        </div>
        <div style={{fontSize:11,color:'var(--text-sub)',marginTop:2}}>Semua Dompet — Bulan Ini</div>
      </div>

      <div style={{background:'var(--bg-card)',border:'1.5px solid var(--border)',padding:18,borderRadius:16,marginBottom:14,textAlign:'center'}}>
        <div style={{fontSize:11,color:'var(--text-sub)',marginBottom:3}}>Saldo Bulan Ini</div>
        <div style={{fontSize:26,fontWeight:800,marginBottom:10,color:saldo>=0?'#22c55e':'#ef4444'}}>{fRp(saldo)}</div>
        <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:8}}>
          <div style={{background:'var(--bg-section)',border:'1px solid var(--border)',padding:'9px 10px',borderRadius:10,fontSize:11,display:'flex',flexDirection:'column',gap:2}}>
            <span style={{color:'var(--text-sub)',display:'flex',alignItems:'center',justifyContent:'center',gap:4}}><ArrowDownLeft size={13} color="#22c55e"/> Pemasukan</span><strong style={{color:'#22c55e'}}>{fRp(totInc)}</strong>
          </div>
          <div style={{background:'var(--bg-section)',border:'1px solid var(--border)',padding:'9px 10px',borderRadius:10,fontSize:11,display:'flex',flexDirection:'column',gap:2}}>
            <span style={{color:'var(--text-sub)',display:'flex',alignItems:'center',justifyContent:'center',gap:4}}><ArrowUpRight size={13} color="#ef4444"/> Pengeluaran</span><strong style={{color:'#ef4444'}}>{fRp(totExp)}</strong>
          </div>
        </div>
      </div>

      {txsThisMonth.length > 0 && (
        <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:10,marginBottom:14}}>
          {[{title:'Pemasukan', data:incData, off:0, type:'income'}, {title:'Pengeluaran', data:expData, off:4, type:'expense'}].map(({title, data, off, type}) => (
            <div key={title} style={{background:'var(--bg-card)',border:'1px solid var(--border)',borderRadius:14,padding:'12px 10px'}}>
              <div style={{fontSize:11,fontWeight:700,marginBottom:6,color:'var(--text)',display:'flex',alignItems:'center',gap:4}}>
                {type==='income'?<ArrowDownLeft size={13} color="#22c55e"/>:<ArrowUpRight size={13} color="#ef4444"/>} {title}
              </div>
              {data.length ? (
                <ResponsiveContainer width="100%" height={140}>
                  <PieChart>
                    <Pie data={data} cx="50%" cy="50%" outerRadius={60} dataKey="value" labelLine={false} label={<PieLabel/>}>
                      {data.map((_,i) => <Cell key={i} fill={COLORS[(i+off)%COLORS.length]}/>)}
                    </Pie>
                    <Tooltip content={<CustomTooltip/>}/>
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <div style={{textAlign:'center',color:'var(--text-muted)',fontSize:12,padding:20}}>Belum ada</div>
              )}
            </div>
          ))}
        </div>
      )}

      {walletStats.length === 0 && (
        <div style={{textAlign:'center',color:'var(--text-muted)',fontSize:13,padding:20}}>Belum ada transaksi bulan ini</div>
      )}
      {walletStats.map(({ wallet: w, incCat, expCat, totInc: wInc, totExp: wExp, saldo: wSaldo }) => {
        const cleanName = (w.label || '').replace(/^[\uD800-\uDBFF][\uDC00-\uDFFF]|\p{Emoji}\s*/gu, '').trim();
        return (
          <div key={w.id} style={{border:'1px solid var(--border)',borderRadius:14,marginBottom:12,overflow:'hidden',background:'var(--bg-card)'}}>
            <div style={{background:'var(--bg-section)',borderBottom:'1px solid var(--border)',padding:'10px 14px',display:'flex',justifyContent:'space-between',alignItems:'center'}}>
              <span style={{fontWeight:700,fontSize:13,color:'var(--text)',display:'flex',alignItems:'center',gap:6}}>
                <Wallet size={15} /> {cleanName}
              </span>
              <span style={{fontSize:12,fontWeight:700,color:wSaldo>=0?'#22c55e':'#ef4444'}}>Saldo: {fRp(wSaldo)}</span>
            </div>
            <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:0}}>
              {[{label:'Pemasukan', map:incCat, total:wInc, type:'income'}, {label:'Pengeluaran', map:expCat, total:wExp, type:'expense'}].map(({label, map, total, type}) => {
                const keys = Object.keys(map).sort((a,b)=>map[b]-map[a]);
                const color = type==='income'?'#22c55e':'#ef4444';
                const bg    = type==='income'?'rgba(34,197,94,0.1)':'rgba(239,68,68,0.1)';
                const tc    = type==='income'?'#166534':'#991b1b';
                const Icon = type==='income'?ArrowDownLeft:ArrowUpRight;
                return (
                  <div key={label} style={{borderRight:type==='income'?'1px solid var(--border)':'none'}}>
                    <div style={{fontSize:11,fontWeight:700,padding:'7px 10px',background:bg,color:tc,display:'flex',alignItems:'center',gap:4}}>
                      <Icon size={12}/> {label}
                    </div>
                    {!keys.length && <div style={{textAlign:'center',color:'var(--text-muted)',fontSize:11,padding:8}}>-</div>}
                    {keys.map(c=>(
                      <div key={c} style={{display:'flex',justifyContent:'space-between',padding:'5px 10px',borderBottom:'1px solid var(--row-border)',fontSize:11}}>
                        <span style={{flex:1,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap',marginRight:4,color:'var(--text-sub)'}}>{c}</span>
                        <span style={{color,fontWeight:700,whiteSpace:'nowrap'}}>{fRp(map[c])}</span>
                      </div>
                    ))}
                    {keys.length > 0 && (
                      <div style={{display:'flex',justifyContent:'space-between',padding:'6px 10px',fontWeight:700,fontSize:11,background:'var(--bg-section)',borderTop:'1px solid var(--border)',color:'var(--text)'}}>
                        <span>Total</span><span style={{color}}>{fRp(total)}</span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ─── ADMIN MINGGUAN ───
function AdminMingguan({ transactions, wallets, allData }) {
  const thisMonth = NOW.getMonth();
  const thisYear  = NOW.getFullYear();
  const [weekStart, setWeekStart] = useState(() => {
    const d = new Date(NOW);
    const day = d.getDay();
    const diff = day === 0 ? -6 : 1 - day;
    d.setDate(d.getDate() + diff); d.setHours(0,0,0,0); return d;
  });
  const weekEnd = new Date(weekStart);
  weekEnd.setDate(weekEnd.getDate() + 6);

  const canGoPrev = new Date(weekStart.getTime() - 86400000).getMonth() === thisMonth;
  const canGoNext = new Date(weekEnd.getTime() + 86400000).getMonth() === thisMonth;

  const prevWeek = () => { if (canGoPrev) { const d = new Date(weekStart); d.setDate(d.getDate()-7); setWeekStart(d); } };
  const nextWeek = () => { if (canGoNext) { const d = new Date(weekStart); d.setDate(d.getDate()+7); setWeekStart(d); } };

  const weekDates = new Set();
  for (let i = 0; i < 7; i++) {
    const d = new Date(weekStart); d.setDate(d.getDate()+i);
    weekDates.add(`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`);
  }

  const txsWeek = transactions.filter(t => {
    const d = new Date(t.date);
    const ds = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
    return weekDates.has(ds) && d.getMonth() === thisMonth && d.getFullYear() === thisYear;
  });

  let totInc = 0, totExp = 0;
  txsWeek.forEach(t => {
    if (t.type === 'income') totInc += Number(t.amount);
    else totExp += Number(t.amount);
  });
  const saldo = totInc - totExp;

  const walletStats = wallets.map(w => {
    const wtxs = txsWeek.filter(t => t.wallet_id === w.id);
    let wInc = 0, wExp = 0;
    const expBySub = {};
    wtxs.forEach(t => {
      if (t.type === 'income') { wInc += Number(t.amount); }
      else {
        const k = t.sub_category_name || t.category_name || 'Lainnya';
        expBySub[k] = (expBySub[k]||0) + Number(t.amount);
        wExp += Number(t.amount);
      }
    });
    return { wallet: w, txs: wtxs, expBySub, totInc: wInc, totExp: wExp, saldo: wInc - wExp };
  }).filter(ws => ws.txs.length > 0);

  const formatTgl = d => d.toLocaleDateString('id-ID', { day:'2-digit', month:'short' });
  const weekLabel = `${formatTgl(weekStart)} – ${formatTgl(weekEnd)} ${weekEnd.getFullYear()}`;

  return (
    <div>
      <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:12,padding:'10px 14px',background:'var(--bg-section)',borderRadius:14,border:'1px solid var(--border)'}}>
        <button
          style={{width:32,height:32,border:'1.5px solid var(--border)',background:canGoPrev?'var(--bg-card)':'transparent',borderRadius:8,cursor:canGoPrev?'pointer':'not-allowed',opacity:canGoPrev?1:0.3,display:'flex',alignItems:'center',justifyContent:'center',color:'var(--text)'}}
          onClick={prevWeek} disabled={!canGoPrev}>
          <ChevronLeft size={16} />
        </button>
        <div style={{textAlign:'center'}}>
          <div style={{fontSize:13,fontWeight:700,color:'var(--text)',display:'flex',alignItems:'center',justifyContent:'center',gap:6}}>
            <CalendarDays size={14} /> Mingguan
          </div>
          <div style={{fontSize:11,color:'var(--text-sub)'}}>{weekLabel}</div>
        </div>
        <button
          style={{width:32,height:32,border:'1.5px solid var(--border)',background:canGoNext?'var(--bg-card)':'transparent',borderRadius:8,cursor:canGoNext?'pointer':'not-allowed',opacity:canGoNext?1:0.3,display:'flex',alignItems:'center',justifyContent:'center',color:'var(--text)'}}
          onClick={nextWeek} disabled={!canGoNext}>
          <ChevronRight size={16} />
        </button>
      </div>

      <div style={{background:'var(--bg-card)',border:'1.5px solid var(--border)',padding:16,borderRadius:16,marginBottom:12,textAlign:'center'}}>
        <div style={{fontSize:11,color:'var(--text-sub)',marginBottom:2}}>Pengeluaran Minggu Ini</div>
        <div style={{fontSize:24,fontWeight:800,marginBottom:8,color:'#ef4444'}}>{fRp(totExp)}</div>
        <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:6}}>
          <div style={{background:'var(--bg-section)',border:'1px solid var(--border)',padding:'7px 8px',borderRadius:8,fontSize:11,display:'flex',flexDirection:'column',gap:2}}>
            <span style={{color:'var(--text-sub)',display:'flex',alignItems:'center',justifyContent:'center',gap:4}}><ArrowDownLeft size={12} color="#22c55e"/> Masuk</span>
            <strong style={{color:'#22c55e'}}>{fRp(totInc)}</strong>
          </div>
          <div style={{background:'var(--bg-section)',border:'1px solid var(--border)',padding:'7px 8px',borderRadius:8,fontSize:11,display:'flex',flexDirection:'column',gap:2}}>
            <span style={{color:'var(--text-sub)',display:'flex',alignItems:'center',justifyContent:'center',gap:4}}><Wallet size={12} /> Saldo</span>
            <strong style={{color:saldo>=0?'#22c55e':'#ef4444'}}>{fRp(saldo)}</strong>
          </div>
        </div>
      </div>

      {walletStats.length === 0 && (
        <div style={{textAlign:'center',color:'var(--text-muted)',fontSize:13,padding:20}}>Belum ada transaksi minggu ini</div>
      )}
      {walletStats.map(({ wallet: w, expBySub, totInc: wInc, totExp: wExp, saldo: wSaldo }) => {
        const expEntries = Object.entries(expBySub).sort((a,b)=>b[1]-a[1]);
        const cleanName = (w.label || '').replace(/^[\uD800-\uDBFF][\uDC00-\uDFFF]|\p{Emoji}\s*/gu, '').trim();
        return (
          <div key={w.id} style={{border:'1px solid var(--border)',borderRadius:14,marginBottom:12,overflow:'hidden',background:'var(--bg-card)'}}>
            <div style={{background:'var(--bg-section)',borderBottom:'1px solid var(--border)',padding:'10px 14px',display:'flex',justifyContent:'space-between',alignItems:'center'}}>
              <span style={{fontWeight:700,fontSize:13,color:'var(--text)',display:'flex',alignItems:'center',gap:6}}>
                <Wallet size={14} /> {cleanName}
              </span>
              <div style={{fontSize:11,textAlign:'right'}}>
                <div style={{color:'var(--text-sub)'}}>Masuk: {fRp(wInc)} · Keluar: {fRp(wExp)}</div>
                <div style={{color:wSaldo>=0?'#22c55e':'#ef4444',fontWeight:700}}>Saldo: {fRp(wSaldo)}</div>
              </div>
            </div>
            <div style={{padding:10}}>
              {expEntries.length === 0 && (
                <div style={{textAlign:'center',color:'var(--text-muted)',fontSize:12,padding:8}}>Belum ada pengeluaran</div>
              )}
              {expEntries.map(([name, val]) => (
                <div key={name} style={{display:'flex',justifyContent:'space-between',padding:'6px 4px',borderBottom:'1px solid var(--row-border)',fontSize:12}}>
                  <span style={{color:'var(--text-sub)'}}>{name}</span>
                  <span style={{color:'#ef4444',fontWeight:700}}>{fRp(val)}</span>
                </div>
              ))}
              {expEntries.length > 0 && (
                <div style={{display:'flex',justifyContent:'space-between',padding:'7px 4px',fontWeight:700,fontSize:12,marginTop:4,color:'#ef4444'}}>
                  <span>Total Pengeluaran</span><span>{fRp(wExp)}</span>
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

export default function AdminPage() {
  const { token, user, logout } = useAuth();
  const navigate = useNavigate();
  const [users,         setUsers]         = useState([]);
  const [allWallets,    setAllWallets]    = useState([]);
  const [walletFilter,  setWalletFilter]  = useState('all'); // 'all' | 'shared' | 'personal'
  const [viewUser,      setViewUser]      = useState(null);
  const [viewData,      setViewData]      = useState(null);
  const [viewWallet,    setViewWallet]    = useState(null);
  const [viewWalletData,setViewWalletData]= useState(null);
  const [form,          setForm]          = useState({ username:'', password:'', display_name:'', is_admin:false });
  const [editUser,      setEditUser]      = useState(null);
  const [walletModal,   setWalletModal]   = useState(null);
  const [tab,           setTab]           = useState('users');
  const [error,         setError]         = useState('');
  const [loading,       setLoading]       = useState(false);

  const loadUsers = async () => {
    try { setUsers(await apiFetch('/admin/users', {}, token)); }
    catch(e) { setError(e.message); }
  };

  const loadAllWallets = async () => {
    try {
      setAllWallets(await apiFetch('/admin/wallets', {}, token));
    } catch(e) { setError(e.message); }
  };

  useEffect(() => {
    loadUsers();
    loadAllWallets();
  }, []);

  const fmtAmt = v => {
    const r = String(v||'').replace(/\D/g,'');
    return r ? Number(r).toLocaleString('id-ID') : '';
  };

  const openCreateWallet = () => {
    setError('');
    setWalletModal({
      mode: 'create',
      isShared: true,
      ownerId: users[0]?.id ? String(users[0].id) : '',
      label: '',
      name: '',
      nameEdited: false,
      initialBalanceStr: '',
      accessMap: {},
    });
  };

  const openEditWallet = (w) => {
    setError('');
    const accessMap = {};
    (w.members || []).forEach(m => { accessMap[m.user_id] = m.role; });
    if (!w.is_shared && w.user_id && Object.keys(accessMap).length === 0) {
      accessMap[w.user_id] = 'edit';
    }
    const firstEditMember = (w.members || []).find(m => m.role === 'edit') || (w.members || [])[0];
    setWalletModal({
      mode: 'edit',
      id: w.id,
      isShared: Boolean(w.is_shared),
      ownerId: w.user_id ? String(w.user_id) : (firstEditMember ? String(firstEditMember.user_id) : (users[0]?.id ? String(users[0].id) : '')),
      label: w.label,
      name: w.name,
      nameEdited: true,
      initialBalanceStr: Number(w.initial_balance || 0) ? Number(w.initial_balance).toLocaleString('id-ID') : '',
      accessMap,
    });
  };

  const toggleMemberAccess = (userId, checked) => {
    setWalletModal(prev => {
      const next = { ...prev.accessMap };
      if (checked) {
        if (!next[userId]) next[userId] = 'view';
      } else {
        delete next[userId];
      }
      return { ...prev, accessMap: next };
    });
  };

  const setMemberRole = (userId, role) => {
    setWalletModal(prev => ({
      ...prev,
      accessMap: { ...prev.accessMap, [userId]: role }
    }));
  };

  const switchWalletType = (isShared) => {
    setWalletModal(prev => {
      if (isShared && Object.keys(prev.accessMap || {}).length === 0 && prev.ownerId) {
        return { ...prev, isShared: true, accessMap: { [Number(prev.ownerId)]: 'edit' } };
      }
      if (!isShared && !prev.ownerId) {
        const firstUid = Object.keys(prev.accessMap || {})[0] || users[0]?.id || '';
        return { ...prev, isShared: false, ownerId: String(firstUid) };
      }
      return { ...prev, isShared };
    });
  };

  const saveWallet = async () => {
    if (!walletModal) return;
    setError('');
    if (!walletModal.label?.trim()) { setError('Nama dompet wajib diisi'); return; }
    if (!walletModal.isShared && !walletModal.ownerId) { setError('Pilih pemilik untuk dompet pribadi'); return; }

    const members = Object.entries(walletModal.accessMap || {}).map(([uid, role]) => ({
      user_id: Number(uid),
      role,
    }));
    const initial_balance = Number((walletModal.initialBalanceStr || '').replace(/\D/g, '') || 0);
    const payload = {
      label: walletModal.label.trim(),
      name: (walletModal.name || '').trim(),
      initial_balance,
      is_shared: walletModal.isShared,
      owner_id: walletModal.isShared ? null : Number(walletModal.ownerId),
      members,
    };

    setLoading(true);
    try {
      if (walletModal.mode === 'create') {
        await apiFetch('/admin/wallets', { method: 'POST', body: JSON.stringify(payload) }, token);
        swalSuccess('Dompet berhasil dibuat');
      } else {
        await apiFetch(`/admin/wallets/${walletModal.id}`, { method: 'PUT', body: JSON.stringify(payload) }, token);
        swalSuccess('Dompet berhasil diperbarui');
      }
      setWalletModal(null);
      await Promise.all([loadAllWallets(), loadUsers()]);
    } catch(e) { setError(e.message); }
    finally { setLoading(false); }
  };

  const deleteWalletAdmin = async (w) => {
    const r = await swalConfirm(`Hapus dompet "${w.label}"? Semua transaksi dan kategori di dalamnya ikut terhapus.`);
    if (!r.isConfirmed) return;
    try {
      await apiFetch(`/admin/wallets/${w.id}`, { method: 'DELETE' }, token);
      await Promise.all([loadAllWallets(), loadUsers()]);
    } catch(e) { setError(e.message); }
  };

  const viewWalletAdminData = async (w) => {
    setViewWallet(w);
    setViewWalletData(null);
    try {
      const d = await apiFetch(`/admin/wallets/${w.id}/data`, {}, token);
      setViewWalletData(d);
    } catch(e) { setError(e.message); }
  };

  const addUser = async () => {
    if (!form.username||!form.password||!form.display_name) { setError('Semua field wajib diisi'); return; }
    setLoading(true); setError('');
    try {
      await apiFetch('/admin/users', { method:'POST', body: JSON.stringify(form) }, token);
      setForm({ username:'', password:'', display_name:'', is_admin:false });
      setTab('users'); loadUsers();
    } catch(e) { setError(e.message); }
    finally { setLoading(false); }
  };

  const updateUser = async () => {
    setLoading(true); setError('');
    try {
      const payload = {};
      if (editUser.password)     payload.password     = editUser.password;
      if (editUser.display_name) payload.display_name = editUser.display_name;
      payload.is_admin = editUser.is_admin;
      await apiFetch(`/admin/users/${editUser.id}`, { method:'PUT', body: JSON.stringify(payload) }, token);
      setEditUser(null); loadUsers();
    } catch(e) { setError(e.message); }
    finally { setLoading(false); }
  };

  const deleteUser = async (id) => {
    const r = await swalConfirm('Hapus user ini beserta semua datanya?');
    if (!r.isConfirmed) return;
    try { await apiFetch(`/admin/users/${id}`, { method:'DELETE' }, token); loadUsers(); }
    catch(e) { setError(e.message); }
  };

  const viewUserData = async (u) => {
    setViewUser(u); setViewData(null);
    try {
      const d = await apiFetch(`/admin/users/${u.id}/data`, {}, token);
      const allDataMap = {};
      d.wallets.forEach(w => {
        allDataMap[w.id] = { transactions: d.transactions.filter(t=>t.wallet_id===w.id) };
      });
      setViewData({ ...d, allData: allDataMap });
    } catch(e) { setError(e.message); }
  };

  return (
    <div style={{minHeight:'100vh',padding:'16px 12px 24px',background:'var(--bg-page)'}}>
      <div style={s.container}>
        <div style={s.header}>
          <div>
            <div style={{fontSize:18,fontWeight:800,display:'flex',alignItems:'center',gap:8}}>
              <ShieldAlert size={20} /> Panel Admin
            </div>
            <div style={{fontSize:12,opacity:.85,marginTop:2}}>
              {user?.displayName}
            </div>
          </div>
          <div style={{display:'flex',gap:8}}>
            <button style={s.btn2} onClick={()=>navigate('/')}>
              <ArrowLeft size={14} /> Ke Aplikasi
            </button>
            <button style={s.btn2} onClick={()=>{logout();navigate('/login');}}>
              <LogOut size={14} /> Keluar
            </button>
          </div>
        </div>

        {error && <div style={s.err}>{error}</div>}

        {/* TABS */}
        <div style={{display:'flex',borderBottom:'1.5px solid var(--border)'}}>
          {[
            {id:'users', label:'Kelola Pengguna', icon:Users},
            {id:'wallets', label:'Kelola Dompet', icon:Wallet},
            {id:'add', label:'Tambah Pengguna', icon:UserPlus}
          ].map(({id, label, icon:Icon})=>(
            <button key={id} style={{...s.tabBtn,...(tab===id?s.tabBtnActive:{})}} onClick={()=>setTab(id)}>
              <Icon size={16} /> {label}
            </button>
          ))}
        </div>

        <div style={{padding:16}}>
          {/* USER LIST */}
          {tab==='users' && (
            <div>
              {users.map(u => (
                <div key={u.id} style={s.userCard}>
                  <div style={{flex:1}}>
                    <div style={{display:'flex',alignItems:'center',gap:8,marginBottom:4}}>
                      <span style={{fontWeight:700,fontSize:15,color:'var(--text)'}}>{u.display_name}</span>
                      {u.is_admin && <span style={s.adminBadge}>ADMIN</span>}
                    </div>
                    <div style={{fontSize:12,color:'var(--text-sub)'}}>@{u.username}</div>
                    <div style={{fontSize:11,color:'var(--text-muted)',marginTop:3}}>
                      {u.wallet_count} dompet · {u.tx_count} transaksi · Bergabung {new Date(u.created_at).toLocaleDateString('id-ID')}
                    </div>
                  </div>
                  <div style={{display:'flex',gap:6,flexWrap:'wrap',justifyContent:'flex-end'}}>
                    <button style={s.btnView} onClick={()=>viewUserData(u)} title="Lihat Data">
                      <BarChart2 size={14} /> Data
                    </button>
                    <button style={s.btnEdit} onClick={()=>setEditUser({...u,password:''})} title="Edit User">
                      <Edit3 size={13} />
                    </button>
                    <button style={s.btnDel} onClick={()=>deleteUser(u.id)} disabled={u.id===user?.id} title="Hapus User">
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* KELOLA DOMPET (SEMUA DOMPET LAMA & BARU) */}
          {tab==='wallets' && (() => {
            const sharedCount = allWallets.filter(w => w.is_shared).length;
            const personalCount = allWallets.length - sharedCount;
            const visibleWallets = allWallets.filter(w => {
              if (walletFilter === 'shared') return Boolean(w.is_shared);
              if (walletFilter === 'personal') return !w.is_shared;
              return true;
            });
            return (
              <div>
                <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',gap:8,flexWrap:'wrap',marginBottom:12}}>
                  <div>
                    <div style={{fontSize:15,fontWeight:800,color:'var(--text)',display:'flex',alignItems:'center',gap:6}}>
                      <Wallet size={17} /> Kelola Semua Dompet
                    </div>
                    <div style={{fontSize:11,color:'var(--text-sub)',marginTop:2}}>
                      Ubah dompet lama maupun baru menjadi Dompet Bersama / Pribadi dan atur izin View atau Edit per user
                    </div>
                  </div>
                  <button style={s.btnView} onClick={openCreateWallet}>
                    <Plus size={14} /> Buat Dompet
                  </button>
                </div>

                {/* Filter pills */}
                <div style={{display:'flex',gap:6,marginBottom:14,flexWrap:'wrap'}}>
                  {[
                    { id:'all', label:`Semua (${allWallets.length})` },
                    { id:'shared', label:`Dompet Bersama (${sharedCount})` },
                    { id:'personal', label:`Dompet Pribadi (${personalCount})` },
                  ].map(f => (
                    <button
                      key={f.id}
                      onClick={() => setWalletFilter(f.id)}
                      style={{
                        padding:'6px 12px', borderRadius:20, fontSize:11, fontWeight:700, cursor:'pointer',
                        border: walletFilter === f.id ? '1.5px solid var(--primary)' : '1px solid var(--border)',
                        background: walletFilter === f.id ? 'var(--primary)' : 'var(--bg-section)',
                        color: walletFilter === f.id ? '#111' : 'var(--text-sub)',
                      }}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                {visibleWallets.length === 0 ? (
                  <div style={{textAlign:'center',padding:'36px 16px',background:'var(--bg-section)',borderRadius:16,border:'1px dashed var(--border)',color:'var(--text-muted)',fontSize:13}}>
                    <Wallet size={30} style={{margin:'0 auto 8px',opacity:0.4}} />
                    <div style={{fontWeight:700,color:'var(--text-sub)'}}>Belum ada dompet pada kategori ini</div>
                  </div>
                ) : (
                  visibleWallets.map(w => (
                    <div key={w.id} style={{...s.userCard, flexDirection:'column', alignItems:'stretch', gap:10}}>
                      <div style={{display:'flex',justifyContent:'space-between',alignItems:'flex-start',gap:10}}>
                        <div style={{flex:1}}>
                          <div style={{display:'flex',alignItems:'center',gap:8,flexWrap:'wrap'}}>
                            <span style={{fontWeight:800,fontSize:15,color:'var(--text)'}}>{w.label}</span>
                            {w.is_shared ? (
                              <span style={s.sharedBadge}>BERSAMA</span>
                            ) : (
                              <span style={s.personalBadge}>PRIBADI</span>
                            )}
                          </div>
                          <div style={{fontSize:11,color:'var(--text-sub)',marginTop:3}}>
                            ID: {w.name} · Saldo awal: {fRp(w.initial_balance || 0)} · {w.tx_count || 0} transaksi
                          </div>
                        </div>
                        <div style={{display:'flex',gap:6,flexWrap:'wrap',justifyContent:'flex-end'}}>
                          <button style={s.btnView} onClick={()=>viewWalletAdminData(w)} title="Lihat Data">
                            <BarChart2 size={14} /> Data
                          </button>
                          <button style={s.btnEdit} onClick={()=>openEditWallet(w)} title="Ubah Dompet & Akses">
                            <Edit3 size={13} /> <span style={{marginLeft:4,fontSize:11,fontWeight:700}}>Ubah / Akses</span>
                          </button>
                          <button style={s.btnDel} onClick={()=>deleteWalletAdmin(w)} title="Hapus Dompet">
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </div>

                      <div style={{borderTop:'1px solid var(--border)',paddingTop:8}}>
                        {w.is_shared ? (
                          <>
                            <div style={{fontSize:11,fontWeight:700,color:'var(--text-sub)',marginBottom:6}}>
                              Akses Pengguna ({(w.members || []).length}):
                            </div>
                            {(w.members || []).length === 0 ? (
                              <div style={{fontSize:11,color:'var(--text-muted)',fontStyle:'italic'}}>
                                Belum ada user yang diberi akses
                              </div>
                            ) : (
                              <div style={{display:'flex',flexWrap:'wrap',gap:6}}>
                                {w.members.map(m => {
                                  const isEdit = m.role === 'edit';
                                  return (
                                    <span key={m.user_id} style={{
                                      display:'inline-flex', alignItems:'center', gap:5,
                                      fontSize:11, fontWeight:700, padding:'4px 10px', borderRadius:20,
                                      background: isEdit ? 'rgba(34,197,94,0.12)' : 'rgba(59,130,246,0.12)',
                                      color: isEdit ? '#15803d' : '#1d4ed8',
                                      border: `1px solid ${isEdit ? 'rgba(34,197,94,0.3)' : 'rgba(59,130,246,0.3)'}`,
                                    }}>
                                      {isEdit ? <Edit3 size={11} /> : <Eye size={11} />}
                                      <span>{m.display_name}</span>
                                      <span style={{opacity:0.75,fontWeight:600}}>({isEdit ? 'Edit' : 'View'})</span>
                                    </span>
                                  );
                                })}
                              </div>
                            )}
                          </>
                        ) : (
                          <div style={{fontSize:11,color:'var(--text-sub)',display:'flex',alignItems:'center',gap:6}}>
                            <UserCheck size={13} color="var(--text-muted)" />
                            <span>Pemilik: <strong>{w.owner_name || '-'}</strong> (@{w.owner_username || '-'})</span>
                          </div>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            );
          })()}

          {/* TAMBAH USER */}
          {tab==='add' && (
            <div style={s.formCard}>
              <h3 style={{marginBottom:14,fontSize:15,fontWeight:800,color:'var(--text)',display:'flex',alignItems:'center',gap:6}}>
                <UserPlus size={16} /> Tambah User Baru
              </h3>
              {[
                ['display_name','Nama Lengkap','text','contoh: Budi Santoso'],
                ['username','Username','text','contoh: budi (huruf kecil)'],
                ['password','Password','password','minimal 6 karakter'],
              ].map(([field,label,type,ph])=>(
                <div key={field} style={s.fg}>
                  <label style={s.label}>{label}</label>
                  <input style={s.input} type={type} placeholder={ph}
                    value={form[field]} onChange={e=>setForm({...form,[field]:e.target.value})}/>
                </div>
              ))}
              <div style={{...s.fg,display:'flex',alignItems:'center',gap:10}}>
                <input type="checkbox" id="isAdminCheck" checked={form.is_admin}
                  onChange={e=>setForm({...form,is_admin:e.target.checked})}
                  style={{width:16,height:16,cursor:'pointer'}}/>
                <label htmlFor="isAdminCheck" style={{fontSize:13,fontWeight:600,color:'var(--text)',cursor:'pointer'}}>Hak Akses Admin</label>
              </div>
              <button style={s.btnPrimary} onClick={addUser} disabled={loading}>
                {loading ? 'Menyimpan...' : 'Buat User'}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* EDIT USER MODAL */}
      {editUser && (
        <div style={s.overlay} onClick={()=>setEditUser(null)}>
          <div style={s.modal} onClick={e=>e.stopPropagation()}>
            <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:14}}>
              <span style={{fontWeight:700,fontSize:14,color:'var(--text)',display:'flex',alignItems:'center',gap:6}}>
                <Edit3 size={15} /> Edit: {editUser.display_name}
              </span>
              <button style={{background:'none',border:'none',color:'var(--text-muted)',cursor:'pointer'}} onClick={()=>setEditUser(null)}>
                <X size={18} />
              </button>
            </div>
            <div style={s.fg}>
              <label style={s.label}>Nama Lengkap</label>
              <input style={s.input} value={editUser.display_name} onChange={e=>setEditUser({...editUser,display_name:e.target.value})}/>
            </div>
            <div style={s.fg}>
              <label style={s.label}>Password Baru <span style={{color:'var(--text-muted)',fontWeight:400}}>(kosongkan jika tidak diganti)</span></label>
              <input style={s.input} type="password" placeholder="Password baru..." value={editUser.password} onChange={e=>setEditUser({...editUser,password:e.target.value})}/>
            </div>
            <div style={{...s.fg,display:'flex',alignItems:'center',gap:10}}>
              <input type="checkbox" id="editAdminCheck" checked={editUser.is_admin}
                onChange={e=>setEditUser({...editUser,is_admin:e.target.checked})}
                style={{width:16,height:16,cursor:'pointer'}}/>
              <label htmlFor="editAdminCheck" style={{fontSize:13,fontWeight:600,color:'var(--text)',cursor:'pointer'}}>Hak Akses Admin</label>
            </div>
            <button style={s.btnPrimary} onClick={updateUser} disabled={loading}>
              {loading ? 'Menyimpan...' : 'Simpan Perubahan'}
            </button>
          </div>
        </div>
      )}

      {/* VIEW USER DATA MODAL */}
      {viewUser && (
        <div style={s.overlay} onClick={()=>{setViewUser(null);setViewData(null);}}>
          <div style={{...s.modal,maxHeight:'90vh',overflowY:'auto'}} onClick={e=>e.stopPropagation()}>
            <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:14}}>
              <div>
                <span style={{fontWeight:800,fontSize:15,color:'var(--text)',display:'flex',alignItems:'center',gap:6}}>
                  <BarChart2 size={16} /> {viewUser.display_name}
                </span>
                <div style={{fontSize:11,color:'var(--text-sub)',marginTop:2}}>Laporan Keuangan User</div>
              </div>
              <button style={{background:'none',border:'none',color:'var(--text-muted)',cursor:'pointer'}} onClick={()=>{setViewUser(null);setViewData(null);}}>
                <X size={18} />
              </button>
            </div>
            {!viewData && <div style={{textAlign:'center',color:'var(--text-muted)',padding:40}}>Memuat data...</div>}
            {viewData && <AdminDashboardNav transactions={viewData.transactions} wallets={viewData.wallets} allData={viewData.allData||{}} realBalanceItems={viewData.realBalance||[]} prefs={viewData.prefs||{tabInCats:[],tabOutCats:[]}}/>}
          </div>
        </div>
      )}

      {/* WALLET CREATE / EDIT / ACCESS MODAL */}
      {walletModal && (
        <div style={s.overlay} onClick={()=>setWalletModal(null)}>
          <div style={{...s.modal, maxHeight:'90vh', overflowY:'auto'}} onClick={e=>e.stopPropagation()}>
            <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:14}}>
              <span style={{fontWeight:800,fontSize:15,color:'var(--text)',display:'flex',alignItems:'center',gap:6}}>
                <Wallet size={16} />
                {walletModal.mode === 'create' ? 'Buat Dompet Baru' : `Ubah Dompet: ${walletModal.label}`}
              </span>
              <button style={{background:'none',border:'none',color:'var(--text-muted)',cursor:'pointer'}} onClick={()=>setWalletModal(null)}>
                <X size={18} />
              </button>
            </div>

            <div style={s.fg}>
              <label style={s.label}>Nama Dompet</label>
              <input
                style={s.input}
                placeholder="contoh: Dompet Keluarga / Kas Kantor"
                value={walletModal.label}
                onChange={e => {
                  const val = e.target.value;
                  setWalletModal(prev => ({
                    ...prev,
                    label: val,
                    name: prev.nameEdited ? prev.name : val.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')
                  }));
                }}
              />
            </div>

            <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:10,marginBottom:13}}>
              <div>
                <label style={s.label}>ID Unik</label>
                <input
                  style={s.input}
                  placeholder="dompet-keluarga"
                  value={walletModal.name}
                  onChange={e => setWalletModal({...walletModal, name: e.target.value.toLowerCase().replace(/\s+/g,'-'), nameEdited: true})}
                />
              </div>
              <div>
                <label style={s.label}>Saldo Awal (Rp)</label>
                <input
                  style={s.input}
                  placeholder="0"
                  inputMode="numeric"
                  value={walletModal.initialBalanceStr}
                  onChange={e => setWalletModal({...walletModal, initialBalanceStr: fmtAmt(e.target.value)})}
                />
              </div>
            </div>

            {/* TIPE DOMPET TOGGLE */}
            <div style={s.fg}>
              <label style={s.label}>Tipe Dompet</label>
              <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:8}}>
                <button
                  type="button"
                  onClick={() => switchWalletType(false)}
                  style={{
                    padding:'10px 12px', borderRadius:12, cursor:'pointer', fontSize:12, fontWeight:700,
                    display:'flex', alignItems:'center', justifyContent:'center', gap:6,
                    border: !walletModal.isShared ? '2px solid var(--primary)' : '1.5px solid var(--border)',
                    background: !walletModal.isShared ? 'var(--primary-light)' : 'var(--bg-card)',
                    color: 'var(--text)'
                  }}
                >
                  <Wallet size={14} /> Dompet Pribadi
                </button>
                <button
                  type="button"
                  onClick={() => switchWalletType(true)}
                  style={{
                    padding:'10px 12px', borderRadius:12, cursor:'pointer', fontSize:12, fontWeight:700,
                    display:'flex', alignItems:'center', justifyContent:'center', gap:6,
                    border: walletModal.isShared ? '2px solid #2563eb' : '1.5px solid var(--border)',
                    background: walletModal.isShared ? 'rgba(59,130,246,0.12)' : 'var(--bg-card)',
                    color: walletModal.isShared ? '#1d4ed8' : 'var(--text)'
                  }}
                >
                  <Users size={14} /> Dompet Bersama
                </button>
              </div>
            </div>

            {!walletModal.isShared ? (
              <div style={s.fg}>
                <label style={s.label}>Pemilik Dompet</label>
                <select
                  style={s.input}
                  value={walletModal.ownerId}
                  onChange={e => setWalletModal({...walletModal, ownerId: e.target.value})}
                >
                  {users.map(u => (
                    <option key={u.id} value={u.id}>
                      {u.display_name} (@{u.username})
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div style={s.fg}>
                <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:8}}>
                  <label style={{...s.label, marginBottom:0}}>Pilih User & Hak Akses</label>
                  <div style={{display:'flex',gap:6}}>
                    <button type="button" style={s.miniBtn} onClick={()=>{
                      const m = {}; users.forEach(u => { m[u.id] = 'view'; });
                      setWalletModal(prev => ({...prev, accessMap: m}));
                    }}>Semua View</button>
                    <button type="button" style={s.miniBtn} onClick={()=>{
                      const m = {}; users.forEach(u => { m[u.id] = 'edit'; });
                      setWalletModal(prev => ({...prev, accessMap: m}));
                    }}>Semua Edit</button>
                    <button type="button" style={s.miniBtn} onClick={()=>{
                      setWalletModal(prev => ({...prev, accessMap: {}}));
                    }}>Reset</button>
                  </div>
                </div>

                <div style={{border:'1.5px solid var(--border)',borderRadius:12,overflow:'hidden',background:'var(--bg-card)'}}>
                  {users.map(u => {
                    const role = walletModal.accessMap[u.id];
                    const enabled = Boolean(role);
                    return (
                      <div key={u.id} style={{
                        display:'flex', alignItems:'center', justifyContent:'space-between', gap:10,
                        padding:'10px 12px', borderBottom:'1px solid var(--row-border)',
                        background: enabled ? 'var(--bg-section)' : 'transparent'
                      }}>
                        <label style={{display:'flex',alignItems:'center',gap:10,cursor:'pointer',flex:1}}>
                          <input
                            type="checkbox"
                            checked={enabled}
                            onChange={e => toggleMemberAccess(u.id, e.target.checked)}
                            style={{width:16,height:16,cursor:'pointer'}}
                          />
                          <div>
                            <div style={{fontSize:13,fontWeight:700,color:'var(--text)',display:'flex',alignItems:'center',gap:6}}>
                              {u.display_name}
                              {u.is_admin && <span style={s.adminBadge}>ADMIN</span>}
                            </div>
                            <div style={{fontSize:11,color:'var(--text-muted)'}}>@{u.username}</div>
                          </div>
                        </label>

                        {enabled ? (
                          <div style={{display:'flex',gap:4,background:'var(--bg-card)',padding:3,borderRadius:10,border:'1px solid var(--border)'}}>
                            <button
                              type="button"
                              onClick={() => setMemberRole(u.id, 'view')}
                              style={{
                                padding:'5px 10px', borderRadius:7, border:'none', fontSize:11, fontWeight:700, cursor:'pointer',
                                display:'flex', alignItems:'center', gap:4,
                                background: role === 'view' ? 'rgba(59,130,246,0.16)' : 'transparent',
                                color: role === 'view' ? '#1d4ed8' : 'var(--text-muted)'
                              }}
                            >
                              <Eye size={12} /> View
                            </button>
                            <button
                              type="button"
                              onClick={() => setMemberRole(u.id, 'edit')}
                              style={{
                                padding:'5px 10px', borderRadius:7, border:'none', fontSize:11, fontWeight:700, cursor:'pointer',
                                display:'flex', alignItems:'center', gap:4,
                                background: role === 'edit' ? 'rgba(34,197,94,0.18)' : 'transparent',
                                color: role === 'edit' ? '#15803d' : 'var(--text-muted)'
                              }}
                            >
                              <Edit3 size={12} /> Edit
                            </button>
                          </div>
                        ) : (
                          <span style={{fontSize:11,color:'var(--text-muted)'}}>Tidak ada akses</span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <button style={s.btnPrimary} onClick={saveWallet} disabled={loading}>
              {loading ? 'Menyimpan...' : walletModal.mode === 'create' ? 'Buat Dompet' : 'Simpan Perubahan'}
            </button>
          </div>
        </div>
      )}

      {/* VIEW WALLET DATA MODAL */}
      {viewWallet && (
        <div style={s.overlay} onClick={()=>{setViewWallet(null);setViewWalletData(null);}}>
          <div style={{...s.modal,maxHeight:'90vh',overflowY:'auto'}} onClick={e=>e.stopPropagation()}>
            <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:14}}>
              <div>
                <span style={{fontWeight:800,fontSize:15,color:'var(--text)',display:'flex',alignItems:'center',gap:6}}>
                  <Wallet size={16} /> {viewWallet.label}
                </span>
                <div style={{fontSize:11,color:'var(--text-sub)',marginTop:2}}>
                  {viewWallet.is_shared ? 'Laporan Dompet Bersama' : `Laporan Dompet Pribadi · ${viewWallet.owner_name || ''}`}
                </div>
              </div>
              <button style={{background:'none',border:'none',color:'var(--text-muted)',cursor:'pointer'}} onClick={()=>{setViewWallet(null);setViewWalletData(null);}}>
                <X size={18} />
              </button>
            </div>
            {!viewWalletData && <div style={{textAlign:'center',color:'var(--text-muted)',padding:40}}>Memuat data...</div>}
            {viewWalletData && (
              <>
                <AdminBulanan transactions={viewWalletData.transactions} wallets={viewWalletData.wallets} allData={{}} />
                {viewWalletData.transactions?.length > 0 && (
                  <div style={{marginTop:14,border:'1px solid var(--border)',borderRadius:14,padding:12,background:'var(--bg-card)'}}>
                    <div style={{fontWeight:700,fontSize:13,marginBottom:8,color:'var(--text)'}}>
                      Transaksi Terbaru ({viewWalletData.transactions.length})
                    </div>
                    {viewWalletData.transactions.slice(0, 20).map(t => (
                      <div key={t.id} style={{display:'flex',justifyContent:'space-between',alignItems:'center',padding:'7px 0',borderBottom:'1px solid var(--row-border)',fontSize:12,gap:8}}>
                        <div style={{flex:1,minWidth:0}}>
                          <div style={{fontWeight:600,color:'var(--text)',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>
                            {t.sub_category_name || t.category_name || 'Lainnya'}{t.remark ? ` · ${t.remark}` : ''}
                          </div>
                          <div style={{fontSize:10,color:'var(--text-muted)'}}>
                            {String(t.date).slice(0,10)}
                            {t.updated_by_name ? ` · Update: ${t.updated_by_name}` : ''}
                          </div>
                        </div>
                        <span style={{fontWeight:700,color:t.type==='income'?'#22c55e':'#ef4444',whiteSpace:'nowrap'}}>
                          {t.type==='income'?'+':'−'} {fRp(t.amount)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

const s = {
  container:   {maxWidth:680,margin:'0 auto',background:'var(--bg-app)',borderRadius:20,boxShadow:'var(--shadow-app)',overflow:'hidden',border:'1px solid var(--border)'},
  header:      {background:'var(--bg-section)',color:'var(--text)',padding:'16px 20px',display:'flex',justifyContent:'space-between',alignItems:'center',borderBottom:'1px solid var(--border)'},
  btn2:        {background:'var(--bg-card)',border:'1px solid var(--border)',color:'var(--text)',padding:'7px 12px',borderRadius:10,fontSize:12,fontWeight:600,cursor:'pointer',display:'flex',alignItems:'center',gap:4},
  tabBtn:      {flex:1,padding:'12px 8px',border:'none',borderBottom:'3px solid transparent',background:'var(--nav-bg)',fontSize:13,fontWeight:700,color:'var(--text-muted)',cursor:'pointer',display:'flex',alignItems:'center',justifyContent:'center',gap:6},
  tabBtnActive:{color:'var(--text)',borderBottomColor:'var(--primary)'},
  userCard:    {display:'flex',justifyContent:'space-between',alignItems:'center',padding:'14px 16px',border:'1.5px solid var(--border)',borderRadius:14,marginBottom:10,gap:12,background:'var(--bg-card)'},
  adminBadge:  {background:'rgba(245,158,11,0.15)',color:'#d97706',fontSize:10,fontWeight:800,padding:'2px 8px',borderRadius:20,border:'1px solid rgba(245,158,11,0.3)'},
  sharedBadge: {background:'rgba(59,130,246,0.14)',color:'#2563eb',fontSize:10,fontWeight:800,padding:'2px 8px',borderRadius:20,border:'1px solid rgba(59,130,246,0.3)'},
  personalBadge:{background:'var(--bg-section)',color:'var(--text-sub)',fontSize:10,fontWeight:800,padding:'2px 8px',borderRadius:20,border:'1px solid var(--border)'},
  miniBtn:     {background:'var(--bg-section)',color:'var(--text-sub)',border:'1px solid var(--border)',padding:'3px 8px',borderRadius:7,fontSize:10,fontWeight:700,cursor:'pointer'},
  btnView:     {background:'var(--primary)',color:'#111',border:'none',padding:'6px 12px',borderRadius:8,fontSize:12,fontWeight:700,cursor:'pointer',display:'flex',alignItems:'center',gap:4},
  btnEdit:     {background:'var(--bg-section)',color:'var(--text)',border:'1px solid var(--border)',padding:'6px 10px',borderRadius:8,fontSize:12,cursor:'pointer',display:'flex',alignItems:'center'},
  btnDel:      {background:'#fee2e2',color:'#dc2626',border:'none',padding:'6px 10px',borderRadius:8,fontSize:12,cursor:'pointer',display:'flex',alignItems:'center'},
  formCard:    {background:'var(--bg-section)',padding:18,borderRadius:16,border:'1px solid var(--border)'},
  fg:          {marginBottom:13},
  label:       {display:'block',marginBottom:5,fontWeight:600,fontSize:12,color:'var(--text-sub)'},
  input:       {width:'100%',padding:'11px 13px',border:'1.5px solid var(--border)',borderRadius:12,fontSize:14,background:'var(--bg-card)',color:'var(--text)',outline:'none',boxSizing:'border-box'},
  btnPrimary:  {background:'var(--primary)',color:'#111',width:'100%',padding:13,fontSize:14,fontWeight:800,border:'none',borderRadius:12,cursor:'pointer'},
  err:         {background:'#fee2e2',color:'#991b1b',padding:'10px 16px',fontSize:13,borderBottom:'1px solid #fca5a5'},
  overlay:     {position:'fixed',top:0,left:0,width:'100%',height:'100%',background:'rgba(0,0,0,.5)',zIndex:3000,display:'flex',alignItems:'flex-end',justifyContent:'center',padding:16},
  modal:       {background:'var(--bg-app)',padding:20,borderRadius:20,width:'100%',maxWidth:700,border:'1px solid var(--border)',color:'var(--text)'},
};
