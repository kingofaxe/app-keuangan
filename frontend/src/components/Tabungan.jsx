import React, { useState } from 'react';
import { apiFetch, fRp, MONTHS } from '../api';
import { Landmark, ArrowDownLeft, ArrowUpRight, Settings, ChevronDown, SlidersHorizontal, Check, Users } from 'lucide-react';

export default function Tabungan({ token, wallets, allData, prefs, onPrefsChange }) {
  const [showWalletFilter, setShowWalletFilter] = useState(false);
  const [savingFilter, setSavingFilter] = useState(false);

  const activeTabWallets = Array.isArray(prefs?.tabWallets)
    ? wallets.filter(w => prefs.tabWallets.includes(w.id))
    : wallets;

  const cleanWalletLabel = w => (w.label || '').replace(/^[\uD800-\uDBFF][\uDC00-\uDFFF]|\p{Emoji}\s*/gu, '').trim() || w.name;

  const toggleTabWallet = async (walletId) => {
    if (!token || !onPrefsChange || savingFilter) return;
    const base = Array.isArray(prefs?.tabWallets) ? prefs.tabWallets : wallets.map(w => w.id);
    const updatedIds = base.includes(walletId) ? base.filter(id => id !== walletId) : [...base, walletId];
    const nextPrefs = {
      menuOrder: prefs?.menuOrder || [],
      hiddenSections: prefs?.hiddenSections || [],
      tabInCats: prefs?.tabInCats || [],
      tabOutCats: prefs?.tabOutCats || [],
      saldoWallets: prefs?.saldoWallets ?? null,
      tabWallets: updatedIds,
    };
    setSavingFilter(true);
    try {
      await apiFetch('/preferences', { method: 'PUT', body: JSON.stringify(nextPrefs) }, token);
      onPrefsChange(nextPrefs);
    } catch {}
    finally { setSavingFilter(false); }
  };

  const resetTabWallets = async () => {
    if (!token || !onPrefsChange || savingFilter) return;
    const nextPrefs = {
      menuOrder: prefs?.menuOrder || [],
      hiddenSections: prefs?.hiddenSections || [],
      tabInCats: prefs?.tabInCats || [],
      tabOutCats: prefs?.tabOutCats || [],
      saldoWallets: prefs?.saldoWallets ?? null,
      tabWallets: null,
    };
    setSavingFilter(true);
    try {
      await apiFetch('/preferences', { method: 'PUT', body: JSON.stringify(nextPrefs) }, token);
      onPrefsChange(nextPrefs);
    } catch {}
    finally { setSavingFilter(false); }
  };

  const tabInCats  = prefs?.tabInCats  || [];
  const tabOutCats = prefs?.tabOutCats || [];
  const hasConfig  = tabInCats.length > 0 || tabOutCats.length > 0;

  const isTabIn  = t => tabInCats.some(k  => (t.sub_category_name||t.category_name||'').toLowerCase().trim()===k.toLowerCase().trim());
  const isTabOut = t => tabOutCats.some(k => (t.sub_category_name||t.category_name||'').toLowerCase().trim()===k.toLowerCase().trim());

  const allTxs = activeTabWallets.flatMap(w => {
    const txs = allData[w.id]?.transactions || [];
    return txs.map(t => ({ ...t, _walletLabel: w.label }));
  });

  const tabTxs = allTxs.filter(t => isTabIn(t) || isTabOut(t));
  let totalIn = 0, totalOut = 0;
  tabTxs.forEach(t => {
    if (isTabIn(t))  totalIn  += Number(t.amount);
    if (isTabOut(t)) totalOut += Number(t.amount);
  });
  const totalTab = totalIn - totalOut;

  const monthMap = {};
  tabTxs.forEach(t => {
    const d   = new Date(t.date);
    const key = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;
    if (!monthMap[key]) monthMap[key] = { year:d.getFullYear(), month:d.getMonth(), in:0, out:0, txs:[] };
    if (isTabIn(t))  monthMap[key].in  += Number(t.amount);
    if (isTabOut(t)) monthMap[key].out += Number(t.amount);
    monthMap[key].txs.push(t);
  });

  let cum = 0;
  const months = Object.keys(monthMap).sort().map(k => {
    const m = monthMap[k];
    cum += m.in - m.out;
    return { ...m, key: k, saldoAkhir: cum };
  }).reverse();

  const [open, setOpen] = useState({});
  const toggle = k => setOpen(prev => ({ ...prev, [k]: !prev[k] }));

  const walletNames = activeTabWallets.length
    ? activeTabWallets.map(w => cleanWalletLabel(w)).join(' + ')
    : 'Belum ada dompet dipilih';

  return (
    <div>
      {/* HERO CARD */}
      <div style={s.hero}>
        <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:4}}>
          <span style={{width:70}}/>
          <div style={s.heroLabel}>
            <Landmark size={18} color="var(--primary)" /> Tabungan Gabungan
          </div>
          {token && onPrefsChange && wallets.length > 0 ? (
            <button
              type="button"
              onClick={() => setShowWalletFilter(v => !v)}
              style={{
                background: showWalletFilter ? 'var(--primary)' : 'var(--bg-section)',
                color: showWalletFilter ? '#111' : 'var(--text-sub)',
                border:'1px solid var(--border)', borderRadius:10, padding:'4px 9px',
                fontSize:10, fontWeight:700, cursor:'pointer', display:'inline-flex', alignItems:'center', gap:4
              }}
            >
              <SlidersHorizontal size={11} /> Dompet
            </button>
          ) : <span style={{width:70}}/>}
        </div>
        <div style={{fontSize:11,color:'var(--text-sub)',marginBottom:8}}>{walletNames}</div>
        <div style={{...s.amount, color: totalTab >= 0 ? '#22c55e' : '#ef4444'}}>{fRp(totalTab)}</div>
        <div style={s.row}>
          <div style={s.item}>
            <span style={{fontSize:11,color:'var(--text-sub)',display:'flex',alignItems:'center',gap:4}}>
              <ArrowDownLeft size={13} color="#22c55e" /> Total Masuk
            </span>
            <strong style={{fontSize:14,color:'#22c55e'}}>{fRp(totalIn)}</strong>
          </div>
          <div style={{width:1,background:'var(--border)'}}/>
          <div style={s.item}>
            <span style={{fontSize:11,color:'var(--text-sub)',display:'flex',alignItems:'center',gap:4}}>
              <ArrowUpRight size={13} color="#ef4444" /> Total Keluar
            </span>
            <strong style={{fontSize:14,color:'#ef4444'}}>{fRp(totalOut)}</strong>
          </div>
        </div>
      </div>

      {showWalletFilter && (
        <div style={{background:'var(--bg-section)',border:'1px solid var(--border)',borderRadius:16,padding:12,marginBottom:14}}>
          <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:8}}>
            <span style={{fontSize:12,fontWeight:700,color:'var(--text)'}}>Dompet yang Masuk Tabungan:</span>
            <button
              type="button"
              onClick={resetTabWallets}
              disabled={savingFilter}
              style={{
                fontSize:10, fontWeight:700, padding:'3px 8px', borderRadius:8, cursor:'pointer',
                border:'1px solid var(--border)',
                background: prefs?.tabWallets == null ? 'var(--primary)' : 'var(--bg-card)',
                color: prefs?.tabWallets == null ? '#111' : 'var(--text-sub)'
              }}
            >
              Semua Dompet
            </button>
          </div>
          <div style={{display:'flex',flexWrap:'wrap',gap:6}}>
            {wallets.map(w => {
              const selected = !Array.isArray(prefs?.tabWallets) || prefs.tabWallets.includes(w.id);
              return (
                <button
                  key={`f-tab-${w.id}`}
                  type="button"
                  disabled={savingFilter}
                  onClick={() => toggleTabWallet(w.id)}
                  style={{
                    fontSize:11, fontWeight:700, padding:'5px 10px', borderRadius:16, cursor:'pointer',
                    display:'inline-flex', alignItems:'center', gap:4,
                    background: selected ? 'var(--primary-light)' : 'var(--bg-card)',
                    color: selected ? 'var(--text)' : 'var(--text-muted)',
                    border: `1.5px solid ${selected ? 'var(--primary)' : 'var(--border)'}`,
                  }}
                >
                  {selected && <Check size={12} />}
                  {w.is_shared && <Users size={11} style={{opacity:0.8}} />}
                  {cleanWalletLabel(w)}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {!hasConfig && (
        <div style={s.warning}>
          <div style={{display:'flex',justifyContent:'center',marginBottom:8}}>
            <Settings size={28} />
          </div>
          <strong>Belum ada kategori tabungan yang dipilih</strong>
          <br/>
          <small>Pergi ke menu Settings → pilih kategori mana yang masuk/keluar tabungan</small>
        </div>
      )}
      {hasConfig && !months.length && (
        <div style={s.empty}>
          Belum ada transaksi yang cocok dengan kategori tabungan yang dipilih.
        </div>
      )}

      {months.map(m => (
        <div key={m.key} style={s.monthItem}>
          <div style={s.monthHeader} onClick={()=>toggle(m.key)}>
            <div>
              <span style={{fontWeight:700,fontSize:15,color:'var(--text)'}}>{MONTHS[m.month]}</span>
              <span style={{fontSize:12,color:'var(--text-sub)',marginLeft:6}}>{m.year}</span>
            </div>
            <div style={{display:'flex',alignItems:'center',gap:8}}>
              {(m.in > 0 || m.out > 0) && (
                <span style={{fontSize:12,fontWeight:600,color:(m.in-m.out)>=0?'#22c55e':'#ef4444',background:(m.in-m.out)>=0?'rgba(34,197,94,0.12)':'rgba(239,68,68,0.12)',padding:'3px 8px',borderRadius:8}}>
                  {(m.in-m.out)>=0?'+':''}{fRp(m.in-m.out)}
                </span>
              )}
              <span style={{fontWeight:700,fontSize:13,color:m.saldoAkhir>=0?'#22c55e':'#ef4444'}}>
                = {fRp(m.saldoAkhir)}
              </span>
              <span style={{color:'var(--text-muted)',transition:'transform 0.2s',transform:open[m.key]?'rotate(180deg)':'rotate(0deg)',display:'flex',alignItems:'center'}}>
                <ChevronDown size={16} />
              </span>
            </div>
          </div>
          {open[m.key] && (
            <div style={s.detail}>
              {m.in>0  && <div style={s.row2}><span style={{display:'flex',alignItems:'center',gap:4}}><ArrowDownLeft size={13} color="#22c55e"/> Masuk</span><span style={{color:'#22c55e',fontWeight:700}}>{fRp(m.in)}</span></div>}
              {m.out>0 && <div style={s.row2}><span style={{display:'flex',alignItems:'center',gap:4}}><ArrowUpRight size={13} color="#ef4444"/> Keluar</span><span style={{color:'#ef4444',fontWeight:700}}>{fRp(m.out)}</span></div>}
              <div style={{fontSize:11,color:'var(--text-muted)',padding:'6px 0 2px'}}>Transaksi:</div>
              {m.txs.sort((a,b)=>new Date(b.date)-new Date(a.date)).map(t=>{
                const ii=isTabIn(t);
                return (
                  <div key={t.id} style={s.row2}>
                    <span style={{fontSize:12,color:'var(--text-sub)'}}>{t._walletLabel?.replace(/^[\uD800-\uDBFF][\uDC00-\uDFFF]|\p{Emoji}\s*/gu, '')} · {t.date} · {t.sub_category_name||t.category_name}</span>
                    <span style={{color:ii?'#22c55e':'#ef4444',fontWeight:700,fontSize:12}}>{ii?'+':'−'} {fRp(t.amount)}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

const s = {
  hero:       {background:'var(--bg-card)',border:'1.5px solid var(--border)',padding:20,borderRadius:20,marginBottom:16,textAlign:'center',boxShadow:'var(--shadow-sm)'},
  heroLabel:  {fontSize:16,fontWeight:800,color:'var(--text)',marginBottom:2,display:'flex',alignItems:'center',justifyContent:'center',gap:6},
  amount:     {fontSize:30,fontWeight:900,marginBottom:14,letterSpacing:'-0.5px'},
  row:        {display:'flex',background:'var(--bg-section)',borderRadius:14,overflow:'hidden',border:'1px solid var(--border)'},
  item:       {flex:1,padding:'12px 10px',display:'flex',flexDirection:'column',gap:3,alignItems:'center'},
  warning:    {background:'var(--primary-light)',color:'var(--text)',borderRadius:16,padding:18,marginBottom:14,textAlign:'center',border:'1.5px solid var(--primary)'},
  monthItem:  {background:'var(--bg-card)',borderRadius:16,boxShadow:'var(--shadow-sm)',marginBottom:10,overflow:'hidden',border:'1px solid var(--border)'},
  monthHeader:{display:'flex',justifyContent:'space-between',alignItems:'center',padding:'13px 16px',cursor:'pointer',background:'var(--bg-section)'},
  detail:     {padding:'12px 16px 14px',borderTop:'1px solid var(--border)'},
  row2:       {display:'flex',justifyContent:'space-between',padding:'6px 0',fontSize:13,borderBottom:'1px solid var(--row-border)'},
  empty:      {textAlign:'center',padding:32,color:'var(--text-muted)',fontSize:13,lineHeight:1.6},
};
