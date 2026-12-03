import { swalConfirm } from '../swal.js';
import React, { useState, useEffect, useRef } from 'react';
import { apiFetch, fRp } from '../api';
import { 
  Wallet, 
  Smartphone, 
  Briefcase, 
  Scale, 
  CheckCircle2, 
  AlertTriangle, 
  Landmark, 
  GripVertical, 
  Plus, 
  Edit3, 
  Trash2, 
  Check, 
  X,
  TrendingUp,
  TrendingDown,
  SlidersHorizontal,
  Users
} from 'lucide-react';

export default function DashboardReal({ token, wallets, allData, prefs, readOnlyItems, onPrefsChange }) {
  const isReadOnly = readOnlyItems !== undefined;
  const [items,    setItems]    = useState(readOnlyItems || []);
  const [newLabel, setNewLabel] = useState('');
  const [newAmt,   setNewAmt]   = useState('');
  const [newType,  setNewType]  = useState('asset');
  const [editId,   setEditId]   = useState(null);
  const [editRow,  setEditRow]  = useState({});
  const [loading,  setLoading]  = useState(false);
  const [error,    setError]    = useState('');
  const [dragIdx,  setDragIdx]  = useState(null);
  const [showWalletFilter, setShowWalletFilter] = useState(false);
  const [savingFilter,     setSavingFilter]     = useState(false);
  const dragOver = useRef(null);

  useEffect(() => {
    if (isReadOnly) {
      setItems(readOnlyItems.filter(i => i.type==='asset' || i.type==='debt'));
      return;
    }
    apiFetch('/real-balance', {}, token)
      .then(data => setItems(data.filter(i => i.type==='asset' || i.type==='debt')))
      .catch(e => setError(e.message));
  }, [token, isReadOnly]);

  const walletSaldo = w => {
    const txs = allData[w.id]?.transactions || [];
    let total = Number(w.initial_balance || 0);
    txs.forEach(t => { total += t.type==='income' ? Number(t.amount) : -Number(t.amount); });
    return total;
  };

  const activeSaldoWallets = Array.isArray(prefs?.saldoWallets)
    ? wallets.filter(w => prefs.saldoWallets.includes(w.id))
    : wallets;
  const activeTabWallets = Array.isArray(prefs?.tabWallets)
    ? wallets.filter(w => prefs.tabWallets.includes(w.id))
    : wallets;

  const cleanWalletLabel = w => (w.label || '').replace(/^[\uD800-\uDBFF][\uDC00-\uDFFF]|\p{Emoji}\s*/gu, '').trim() || w.name;

  const toggleSaldoWallet = async (walletId) => {
    if (!token || !onPrefsChange || savingFilter) return;
    const base = Array.isArray(prefs?.saldoWallets) ? prefs.saldoWallets : wallets.map(w => w.id);
    const updatedIds = base.includes(walletId) ? base.filter(id => id !== walletId) : [...base, walletId];
    const nextPrefs = {
      menuOrder: prefs?.menuOrder || [],
      hiddenSections: prefs?.hiddenSections || [],
      tabInCats: prefs?.tabInCats || [],
      tabOutCats: prefs?.tabOutCats || [],
      saldoWallets: updatedIds,
      tabWallets: prefs?.tabWallets ?? null,
    };
    setSavingFilter(true);
    try {
      await apiFetch('/preferences', { method: 'PUT', body: JSON.stringify(nextPrefs) }, token);
      onPrefsChange(nextPrefs);
    } catch(e) { setError(e.message); }
    finally { setSavingFilter(false); }
  };

  const resetSaldoWallets = async () => {
    if (!token || !onPrefsChange || savingFilter) return;
    const nextPrefs = {
      menuOrder: prefs?.menuOrder || [],
      hiddenSections: prefs?.hiddenSections || [],
      tabInCats: prefs?.tabInCats || [],
      tabOutCats: prefs?.tabOutCats || [],
      saldoWallets: null,
      tabWallets: prefs?.tabWallets ?? null,
    };
    setSavingFilter(true);
    try {
      await apiFetch('/preferences', { method: 'PUT', body: JSON.stringify(nextPrefs) }, token);
      onPrefsChange(nextPrefs);
    } catch(e) { setError(e.message); }
    finally { setSavingFilter(false); }
  };

  const tabInCats  = prefs?.tabInCats  || [];
  const tabOutCats = prefs?.tabOutCats || [];
  const hasTabConfig = tabInCats.length > 0 || tabOutCats.length > 0;

  const totalTabungan = (() => {
    if (!hasTabConfig) return 0;
    let tin = 0, tout = 0;
    activeTabWallets.forEach(w => {
      (allData[w.id]?.transactions || []).forEach(t => {
        const name = (t.sub_category_name || t.category_name || '').toLowerCase().trim();
        if (tabInCats.some(k  => name === k.toLowerCase().trim())) tin  += Number(t.amount);
        if (tabOutCats.some(k => name === k.toLowerCase().trim())) tout += Number(t.amount);
      });
    });
    return tin - tout;
  })();

  const totalDompet = activeSaldoWallets.reduce((sum, w) => sum + walletSaldo(w), 0);
  const totalCatatan = totalDompet + (hasTabConfig ? totalTabungan : 0);

  const totalAsset      = items.filter(i => i.type==='asset').reduce((s,i) => s+Number(i.amount), 0);
  const totalDebt       = items.filter(i => i.type==='debt').reduce((s,i)  => s+Number(i.amount), 0);
  const totalAsetHutang = totalAsset - totalDebt;

  const selisih = totalAsetHutang - totalCatatan;

  const fmtInput = v => { const r=v.replace(/\D/g,''); return r?Number(r).toLocaleString('id-ID'):''; };

  const addItem = async () => {
    if (!newLabel.trim()||!newAmt){setError('Isi keterangan dan nominal');return;}
    setLoading(true);setError('');
    try {
      const item = await apiFetch('/real-balance',{method:'POST',body:JSON.stringify({label:newLabel.trim(),amount:Number(newAmt.replace(/\D/g,'')),type:newType})},token);
      setItems(prev=>[...prev,item]);setNewLabel('');setNewAmt('');
    } catch(e){setError(e.message);}
    finally{setLoading(false);}
  };

  const saveEdit = async () => {
    setLoading(true);
    try {
      const updated = await apiFetch(`/real-balance/${editId}`,{method:'PUT',body:JSON.stringify({label:editRow.label,amount:Number((editRow.amtStr||'').replace(/\D/g,'')||0),type:editRow.type})},token);
      setItems(prev=>prev.map(i=>i.id===editId?updated:i));setEditId(null);
    } catch(e){setError(e.message);}
    finally{setLoading(false);}
  };

  const delItem = async id => {
    const r = await swalConfirm('Hapus baris ini?');
    if (!r.isConfirmed) return;
    try{await apiFetch(`/real-balance/${id}`,{method:'DELETE'},token);setItems(prev=>prev.filter(i=>i.id!==id));}
    catch(e){setError(e.message);}
  };

  /* ── DRAG & DROP REORDER ── */
  const onDragStart = i => { setDragIdx(i); };
  const onDragEnter = i => { dragOver.current = i; };
  const onDragOver  = e => e.preventDefault();
  const onDragEnd   = async () => {
    const from = dragIdx;
    const to   = dragOver.current;
    setDragIdx(null); dragOver.current = null;
    if (from === null || to === null || from === to) return;
    const newOrder = [...items];
    const [moved]  = newOrder.splice(from, 1);
    newOrder.splice(to, 0, moved);
    setItems(newOrder);
    try {
      await apiFetch('/real-balance/reorder', { method:'PUT', body: JSON.stringify({ order: newOrder.map(i=>i.id) }) }, token);
    } catch(e) { setError(e.message); }
  };

  const selisihAbs   = Math.abs(selisih);
  const isBalance    = selisihAbs < 1000;
  const selisihColor = isBalance ? '#22c55e' : selisih>0 ? '#eab308' : '#ef4444';
  const selisihLabel = isBalance ? 'Seimbang'
    : selisih>0 ? 'Aset lebih besar dari catatan'
    : 'Catatan lebih besar dari aset';

  return (
    <div>
      <div style={{display:'flex',justifyContent:'space-between',alignItems:'flex-start',gap:8,marginBottom:12}}>
        <div>
          <h3 style={{marginBottom:4,fontSize:16,color:'var(--text)',fontWeight:800,display:'flex',alignItems:'center',gap:8}}>
            <Wallet size={18} /> Saldo Real
          </h3>
          <p style={{fontSize:12,color:'var(--text-sub)',margin:0}}>
            Ringkasan keuangan ({activeSaldoWallets.length}/{wallets.length} dompet masuk saldo)
          </p>
        </div>
        {!isReadOnly && token && onPrefsChange && wallets.length > 0 && (
          <button
            type="button"
            onClick={() => setShowWalletFilter(v => !v)}
            style={{
              background: showWalletFilter ? 'var(--primary)' : 'var(--bg-section)',
              color: showWalletFilter ? '#111' : 'var(--text)',
              border:'1px solid var(--border)', borderRadius:10, padding:'6px 10px',
              fontSize:11, fontWeight:700, cursor:'pointer', display:'flex', alignItems:'center', gap:5
            }}
          >
            <SlidersHorizontal size={13} /> Atur Dompet
          </button>
        )}
      </div>

      {!isReadOnly && showWalletFilter && (
        <div style={{...s.section, marginBottom:14, padding:12}}>
          <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:8}}>
            <span style={{fontSize:12,fontWeight:700,color:'var(--text)'}}>Dompet yang Masuk Saldo:</span>
            <button
              type="button"
              onClick={resetSaldoWallets}
              disabled={savingFilter}
              style={{
                fontSize:10, fontWeight:700, padding:'3px 8px', borderRadius:8, cursor:'pointer',
                border:'1px solid var(--border)',
                background: prefs?.saldoWallets == null ? 'var(--primary)' : 'var(--bg-card)',
                color: prefs?.saldoWallets == null ? '#111' : 'var(--text-sub)'
              }}
            >
              Semua Dompet
            </button>
          </div>
          <div style={{display:'flex',flexWrap:'wrap',gap:6}}>
            {wallets.map(w => {
              const selected = !Array.isArray(prefs?.saldoWallets) || prefs.saldoWallets.includes(w.id);
              return (
                <button
                  key={`f-saldo-${w.id}`}
                  type="button"
                  disabled={savingFilter}
                  onClick={() => toggleSaldoWallet(w.id)}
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

      {error && <div style={s.err}>{error}</div>}

      {/* ══ PERHITUNGAN TOTAL ══ */}
      <div style={s.summaryCard}>
        <div style={{fontSize:11,fontWeight:700,opacity:.7,marginBottom:12,letterSpacing:1.5,display:'flex',alignItems:'center',gap:6}}>
          <Scale size={14} /> PERHITUNGAN TOTAL
        </div>

        {/* Total Catatan */}
        <div style={s.sumBlock}>
          <div style={{fontSize:11,opacity:.7,marginBottom:4,display:'flex',alignItems:'center',gap:6}}>
            <Smartphone size={13} /> Total Catatan
          </div>
          <div style={{fontSize:11,opacity:.85,marginBottom:6,lineHeight:1.6}}>
            {activeSaldoWallets.map(w=>(
              <span key={w.id} style={{marginRight:10,display:'inline-block'}}>
                {cleanWalletLabel(w)}: <span style={{color:walletSaldo(w)>=0?'#86efac':'#fca5a5',fontWeight:600}}>{fRp(walletSaldo(w))}</span>
              </span>
            ))}
            {activeSaldoWallets.length === 0 && (
              <span style={{marginRight:10,opacity:.7}}>Belum ada dompet dipilih</span>
            )}
            {hasTabConfig && (
              <span style={{display:'inline-block'}}>
                Tabungan: <span style={{color:'#93c5fd',fontWeight:600}}>{fRp(totalTabungan)}</span>
              </span>
            )}
          </div>
          <div style={{fontSize:20,fontWeight:800,color:'#fff'}}>{fRp(totalCatatan)}</div>
        </div>

        <div style={{textAlign:'center',fontSize:18,opacity:.4,margin:'2px 0'}}>−</div>

        {/* Total Aset & Hutang */}
        <div style={s.sumBlock}>
          <div style={{fontSize:11,opacity:.7,marginBottom:4,display:'flex',alignItems:'center',gap:6}}>
            <Briefcase size={13} /> Total Aset & Hutang
          </div>
          <div style={{fontSize:11,opacity:.85,marginBottom:6}}>
            Aset <span style={{color:'#86efac',fontWeight:600}}>{fRp(totalAsset)}</span>
            {' − '}
            Hutang <span style={{color:'#fca5a5',fontWeight:600}}>{fRp(totalDebt)}</span>
          </div>
          <div style={{fontSize:20,fontWeight:800,color:totalAsetHutang>=0?'#6ee7b7':'#fca5a5'}}>{fRp(totalAsetHutang)}</div>
        </div>

        <div style={{borderTop:'1px dashed rgba(255,255,255,.15)',margin:'12px 0'}}/>

        {/* SELISIH */}
        <div style={{textAlign:'center'}}>
          <div style={{fontSize:11,opacity:.6,marginBottom:8}}>
            Selisih = Total Aset & Hutang − Total Catatan
            <span style={{marginLeft:6,opacity:.8}}>({fRp(totalAsetHutang)} − {fRp(totalCatatan)})</span>
          </div>
          <div style={{
            display:'inline-block',padding:'14px 28px',borderRadius:16,
            background:'rgba(255,255,255,.05)',border:`1.5px solid ${selisihColor}`,minWidth:200,
          }}>
            <div style={{fontSize:28,fontWeight:900,color:selisihColor,letterSpacing:-.5}}>
              {selisih>=0?'+':''}{fRp(selisih)}
            </div>
            <div style={{fontSize:12,color:selisihColor,marginTop:6,fontWeight:700,display:'flex',alignItems:'center',justifyContent:'center',gap:6}}>
              {isBalance ? <CheckCircle2 size={15} /> : <AlertTriangle size={15} />}
              <span>{selisihLabel}</span>
            </div>
          </div>
        </div>
      </div>

      {/* ══ SALDO DARI APP ══ */}
      <div style={s.section}>
        <div style={s.secTitle}>
          <Smartphone size={15} color="var(--primary)" /> Total dari Catatan App
        </div>
        {activeSaldoWallets.map(w => {
          const sd = walletSaldo(w);
          const cleanName = cleanWalletLabel(w);
          return (
            <div key={w.id} style={s.row}>
              <span style={{fontSize:13}}>{cleanName}</span>
              <span style={{fontWeight:700,color:sd>=0?'#22c55e':'#ef4444'}}>{fRp(sd)}</span>
            </div>
          );
        })}
        {activeSaldoWallets.length === 0 && (
          <div style={{fontSize:12,color:'var(--text-muted)',padding:'8px 4px'}}>Belum ada dompet dipilih untuk Saldo</div>
        )}
        {hasTabConfig && (
          <div style={{...s.row,background:'rgba(34,197,94,0.06)',borderRadius:12,padding:'8px 12px',margin:'6px 0',border:'1px solid rgba(34,197,94,0.15)'}}>
            <span style={{fontSize:13,color:'var(--text)',fontWeight:600,display:'flex',alignItems:'center',gap:6}}>
              <Landmark size={14} color="#22c55e" /> Saldo Tabungan
            </span>
            <span style={{fontWeight:700,color:totalTabungan>=0?'#22c55e':'#ef4444'}}>{fRp(totalTabungan)}</span>
          </div>
        )}
        <div style={s.totalRow}>
          <span>Total Catatan</span>
          <span style={{color:'var(--text)',fontWeight:800}}>{fRp(totalCatatan)}</span>
        </div>
      </div>

      {/* ══ ASET & HUTANG MANUAL ══ */}
      <div style={s.section}>
        <div style={s.secTitle}>
          <Briefcase size={15} color="var(--primary)" /> Aset & Hutang Lainnya
        </div>
        <div style={{fontSize:12,color:'var(--text-sub)',marginBottom:8}}>Rekening bank, e-wallet, cash, hutang, dll</div>
        {!isReadOnly && items.length > 1 && (
          <div style={{fontSize:11,color:'var(--text-muted)',marginBottom:10,display:'flex',alignItems:'center',gap:6}}>
            <GripVertical size={13} /> <span>Drag untuk ubah urutan</span>
          </div>
        )}

        {items.map((item, idx) => {
          const isDragging = dragIdx === idx;
          return (
          <div key={item.id}
            draggable={!isReadOnly && editId !== item.id}
            onDragStart={()=>onDragStart(idx)}
            onDragEnter={()=>onDragEnter(idx)}
            onDragOver={onDragOver}
            onDragEnd={onDragEnd}
            style={{
              ...s.itemRow,
              borderLeft:`4px solid ${item.type==='asset'?'#22c55e':'#ef4444'}`,
              opacity: isDragging ? 0.4 : 1,
              background: isDragging ? 'var(--primary-light)' : 'var(--bg-card)',
              transform: isDragging ? 'scale(0.97)' : 'scale(1)',
              transition: 'all .15s',
            }}>
            {!isReadOnly && editId===item.id ? (
              <div style={{flex:1}}>
                <div style={{display:'flex',gap:6,marginBottom:6,flexWrap:'wrap'}}>
                  <input style={{...s.input,flex:2,minWidth:100}} value={editRow.label} onChange={e=>setEditRow({...editRow,label:e.target.value})} placeholder="Keterangan"/>
                  <input style={{...s.input,flex:1,minWidth:80}} value={editRow.amtStr} onChange={e=>setEditRow({...editRow,amtStr:fmtInput(e.target.value)})} placeholder="Nominal"/>
                  <select style={{...s.input,minWidth:100}} value={editRow.type} onChange={e=>setEditRow({...editRow,type:e.target.value})}>
                    <option value="asset">Aset</option>
                    <option value="debt">Hutang</option>
                  </select>
                </div>
                <div style={{display:'flex',gap:6}}>
                  <button style={s.btnSave} onClick={saveEdit}>
                    <Check size={14} />
                  </button>
                  <button style={s.btnCancel} onClick={()=>setEditId(null)}>
                    <X size={14} />
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div style={{flex:1}}>
                  <div style={{fontSize:13,fontWeight:600}}>{item.label}</div>
                  <div style={{fontSize:11,color:'var(--text-sub)'}}>{item.type==='asset'?'Aset':'Hutang'}</div>
                </div>
                <span style={{fontWeight:700,fontSize:13,color:item.type==='asset'?'#22c55e':'#ef4444',marginRight:8,whiteSpace:'nowrap'}}>
                  {item.type==='asset'?'+':'−'} {fRp(item.amount)}
                </span>
                {!isReadOnly && <span style={{cursor:'grab',color:'var(--text-muted)',userSelect:'none',display:'flex',alignItems:'center'}}><GripVertical size={16}/></span>}
                {!isReadOnly && (
                  <button style={s.btnEdit} onClick={()=>{setEditId(item.id);setEditRow({label:item.label,amtStr:Number(item.amount).toLocaleString('id-ID'),type:item.type});}}>
                    <Edit3 size={13} />
                  </button>
                )}
                {!isReadOnly && (
                  <button style={s.btnDel} onClick={()=>delItem(item.id)}>
                    <Trash2 size={13} />
                  </button>
                )}
              </>
            )}
          </div>
          );
        })}

        {items.length > 0 && (
          <div style={{margin:'8px 0 4px'}}>
            <div style={{display:'flex',justifyContent:'space-between',padding:'8px 12px',background:'rgba(34,197,94,0.06)',border:'1px solid rgba(34,197,94,0.1)',borderRadius:12,fontSize:13,marginBottom:6}}>
              <span style={{display:'flex',alignItems:'center',gap:4}}><TrendingUp size={14} color="#22c55e"/> Total Aset</span>
              <span style={{color:'#22c55e',fontWeight:700}}>{fRp(totalAsset)}</span>
            </div>
            <div style={{display:'flex',justifyContent:'space-between',padding:'8px 12px',background:'rgba(239,68,68,0.06)',border:'1px solid rgba(239,68,68,0.1)',borderRadius:12,fontSize:13}}>
              <span style={{display:'flex',alignItems:'center',gap:4}}><TrendingDown size={14} color="#ef4444"/> Total Hutang</span>
              <span style={{color:'#ef4444',fontWeight:700}}>{fRp(totalDebt)}</span>
            </div>
          </div>
        )}

        <div style={{marginTop:12,paddingTop:12,borderTop:'1px dashed var(--border)'}}>
          {!isReadOnly && (
            <>
              <div style={{fontSize:11,fontWeight:700,color:'var(--text-sub)',marginBottom:8,display:'flex',alignItems:'center',gap:6}}>
                <Plus size={14} /> Tambah rekening / hutang
              </div>
              <div style={{display:'flex',gap:6,flexWrap:'wrap',marginBottom:8}}>
                <input style={{...s.input,flex:2,minWidth:120}} placeholder="Contoh: Mandiri, BCA..." value={newLabel} onChange={e=>setNewLabel(e.target.value)}/>
                <input style={{...s.input,flex:1,minWidth:90}} placeholder="Nominal" inputMode="numeric" value={newAmt} onChange={e=>setNewAmt(fmtInput(e.target.value))}/>
                <select style={{...s.input,minWidth:110}} value={newType} onChange={e=>setNewType(e.target.value)}>
                  <option value="asset">Aset</option>
                  <option value="debt">Hutang</option>
                </select>
              </div>
              <button style={s.btnAdd} onClick={addItem} disabled={loading}>{loading?'Menyimpan...':'Tambah Baris'}</button>
            </>
          )}
          {isReadOnly && items.length === 0 && (
            <div style={{textAlign:'center',color:'var(--text-sub)',fontSize:13,padding:12}}>Belum ada aset & hutang</div>
          )}
        </div>

        <div style={s.totalRow}>
          <span>Total Aset & Hutang</span>
          <span style={{color:totalAsetHutang>=0?'#22c55e':'#ef4444',fontWeight:800}}>{fRp(totalAsetHutang)}</span>
        </div>
      </div>
    </div>
  );
}

const s = {
  section:   {background:'var(--bg-section)',borderRadius:18,padding:16,marginBottom:12,border:'1px solid var(--border)'},
  secTitle:  {fontWeight:700,fontSize:14,marginBottom:8,color:'var(--text)',display:'flex',alignItems:'center',gap:6},
  row:       {display:'flex',justifyContent:'space-between',alignItems:'center',padding:'8px 4px',borderBottom:'1px solid var(--row-border)',fontSize:13,color:'var(--text)'},
  totalRow:  {display:'flex',justifyContent:'space-between',alignItems:'center',padding:'10px 4px',marginTop:8,borderTop:'2px solid var(--border)',fontWeight:700,fontSize:13,color:'var(--text)'},
  itemRow:   {display:'flex',alignItems:'center',gap:8,padding:'10px 12px',background:'var(--bg-card)',borderRadius:14,marginBottom:7,boxShadow:'var(--shadow-sm)',border:'1px solid var(--border)',color:'var(--text)'},
  input:     {padding:'9px 11px',border:'1px solid var(--border)',borderRadius:12,fontSize:13,background:'var(--bg-input)',color:'var(--text)',outline:'none'},
  btnAdd:    {width:'100%',background:'var(--primary)',color:'#111',border:'none',padding:'11px',borderRadius:14,fontSize:13,fontWeight:700,cursor:'pointer'},
  btnEdit:   {background:'var(--bg-section)',color:'var(--text)',border:'1px solid var(--border)',padding:'5px 8px',borderRadius:7,fontSize:12,cursor:'pointer',display:'flex',alignItems:'center'},
  btnDel:    {background:'rgba(239,68,68,0.1)',color:'#ef4444',border:'none',padding:'5px 8px',borderRadius:7,fontSize:12,cursor:'pointer',display:'flex',alignItems:'center'},
  btnSave:   {background:'var(--primary)',color:'#111',border:'none',padding:'7px 14px',borderRadius:10,fontSize:13,cursor:'pointer',fontWeight:700,display:'flex',alignItems:'center'},
  btnCancel: {background:'var(--border)',color:'var(--text)',border:'none',padding:'7px 14px',borderRadius:10,fontSize:13,cursor:'pointer',display:'flex',alignItems:'center'},
  err:       {background:'#fee2e2',color:'#991b1b',padding:'9px 12px',borderRadius:12,fontSize:13,marginBottom:12},
  summaryCard:{background:'#0f1115',padding:20,borderRadius:24,marginBottom:16,color:'#fff',boxShadow:'0 16px 36px rgba(0,0,0,0.18)',position:'relative',overflow:'hidden',border:'1px solid rgba(255,255,255,0.08)'},
  sumBlock:  {background:'rgba(255,255,255,.05)',borderRadius:16,padding:'12px 14px',marginBottom:10,border:'1px solid rgba(255,255,255,.03)'},
};
