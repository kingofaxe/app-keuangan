import { swalConfirm } from '../swal.js';
import React, { useState, useEffect, useMemo } from 'react';
import { apiFetch, CATEGORY_COLORS } from '../api';
import { Tag, Plus, ArrowDownLeft, ArrowUpRight, Check, X, Edit3, Trash2, Loader2, Eye, Palette } from 'lucide-react';

export default function Kategori({ data, token, wallet, canEdit = true, onRefresh }) {
  const allowEdit = canEdit && wallet?.access_role !== 'view';
  const [newCatName, setNewCatName]   = useState('');
  const [newCatType, setNewCatType]   = useState('expense');
  const [newCatColor, setNewCatColor] = useState('');
  const [newSubName, setNewSubName]   = useState({});   // catId -> string
  const [editCat,    setEditCat]      = useState(null); // { id, name, type, color }
  const [colorCatId, setColorCatId]   = useState(null); // catId with open quick color picker
  const [editSub,    setEditSub]      = useState(null); // { id, name }
  const [loading,    setLoading]      = useState(false);
  const [error,      setError]        = useState('');

  const usedColorMap = useMemo(() => {
    const map = {};
    (data.categories || []).forEach(c => {
      if (c.color) map[c.color.toLowerCase()] = c;
    });
    return map;
  }, [data.categories]);

  const getNextUnusedColor = () => {
    for (const c of CATEGORY_COLORS) {
      if (!usedColorMap[c.toLowerCase()]) return c.toLowerCase();
    }
    return CATEGORY_COLORS[0];
  };

  useEffect(() => {
    if (!newCatColor || usedColorMap[newCatColor.toLowerCase()]) {
      setNewCatColor(getNextUnusedColor());
    }
  }, [usedColorMap]);

  const incCats = data.categories.filter(c => c.type==='income');
  const expCats = data.categories.filter(c => c.type==='expense');

  const addCat = async () => {
    if (!newCatName.trim()) return;
    const chosenColor = (newCatColor || getNextUnusedColor()).toLowerCase();
    if (usedColorMap[chosenColor]) {
      setError(`Warna sudah dipakai kategori "${usedColorMap[chosenColor].name}"`);
      return;
    }
    setLoading(true); setError('');
    try {
      await apiFetch('/categories', {
        method:'POST',
        body: JSON.stringify({ wallet_id: wallet.id, name: newCatName.trim(), type: newCatType, color: chosenColor })
      }, token);
      setNewCatName('');
      setNewCatColor('');
      onRefresh();
    } catch(e) { setError(e.message); }
    finally { setLoading(false); }
  };

  const deleteCat = async (id) => {
    const r = await swalConfirm('Hapus kategori ini? Semua sub kategori ikut terhapus.');
    if (!r.isConfirmed) return;
    setLoading(true);
    try { await apiFetch(`/categories/${id}`, { method:'DELETE' }, token); onRefresh(); }
    catch(e) { setError(e.message); }
    finally { setLoading(false); }
  };

  const saveEditCat = async () => {
    if (!editCat?.name?.trim()) return;
    const chosenColor = editCat.color ? editCat.color.toLowerCase() : null;
    if (chosenColor && usedColorMap[chosenColor] && usedColorMap[chosenColor].id !== editCat.id) {
      setError(`Warna sudah dipakai kategori "${usedColorMap[chosenColor].name}"`);
      return;
    }
    setLoading(true); setError('');
    try {
      await apiFetch(`/categories/${editCat.id}`, {
        method:'PUT',
        body: JSON.stringify({ name: editCat.name, type: editCat.type, color: chosenColor })
      }, token);
      setEditCat(null); onRefresh();
    } catch(e) { setError(e.message); }
    finally { setLoading(false); }
  };

  const saveQuickColor = async (cat, color) => {
    const normalized = String(color || '').toLowerCase();
    if (!/^#[0-9a-f]{6}$/i.test(normalized)) return;
    const usedBy = usedColorMap[normalized];
    if (usedBy && usedBy.id !== cat.id) {
      setError(`Warna sudah dipakai kategori "${usedBy.name}"`);
      return;
    }
    setLoading(true); setError('');
    try {
      await apiFetch(`/categories/${cat.id}`, {
        method:'PUT',
        body: JSON.stringify({ name: cat.name, type: cat.type, color: normalized })
      }, token);
      setColorCatId(null);
      onRefresh();
    } catch(e) { setError(e.message); }
    finally { setLoading(false); }
  };

  const addSub = async (catId) => {
    const name = (newSubName[catId]||'').trim();
    if (!name) return;
    setLoading(true);
    try {
      await apiFetch('/sub-categories', { method:'POST', body: JSON.stringify({ category_id: catId, name }) }, token);
      setNewSubName(prev => ({ ...prev, [catId]: '' })); onRefresh();
    } catch(e) { setError(e.message); }
    finally { setLoading(false); }
  };

  const deleteSub = async (id) => {
    const r = await swalConfirm('Hapus sub kategori ini?');
    if (!r.isConfirmed) return;
    setLoading(true);
    try { await apiFetch(`/sub-categories/${id}`, { method:'DELETE' }, token); onRefresh(); }
    catch(e) { setError(e.message); }
    finally { setLoading(false); }
  };

  const saveEditSub = async () => {
    if (!editSub?.name?.trim()) return;
    setLoading(true);
    try {
      await apiFetch(`/sub-categories/${editSub.id}`, { method:'PUT', body: JSON.stringify({ name: editSub.name }) }, token);
      setEditSub(null); onRefresh();
    } catch(e) { setError(e.message); }
    finally { setLoading(false); }
  };

  return (
    <div>
      <h3 style={{marginBottom:16,fontSize:16,fontWeight:800,color:'var(--text)',display:'flex',alignItems:'center',gap:8}}>
        <Tag size={18} /> Kelola Kategori
      </h3>

      {error && <div style={s.err}>{error}</div>}

      {!allowEdit && (
        <div style={{display:'flex',alignItems:'center',gap:8,padding:'10px 14px',borderRadius:12,background:'rgba(59,130,246,0.1)',color:'#1d4ed8',border:'1px solid rgba(59,130,246,0.25)',fontSize:12,fontWeight:600,marginBottom:14}}>
          <Eye size={15} />
          <span>Mode Lihat Saja — Anda tidak memiliki izin untuk mengubah kategori pada dompet ini.</span>
        </div>
      )}

      {/* TAMBAH KATEGORI BARU */}
      {allowEdit && (
        <div style={s.addCard}>
          <div style={{fontWeight:700,fontSize:13,marginBottom:12,color:'var(--text)',display:'flex',alignItems:'center',gap:6}}>
            <Plus size={15} /> Tambah Kategori Baru
          </div>
          <div style={{display:'flex',gap:8,marginBottom:10}}>
            <input style={{...s.input,flex:1}} placeholder="Nama kategori" value={newCatName}
              onChange={e=>setNewCatName(e.target.value)}
              onKeyDown={e=>e.key==='Enter'&&addCat()}/>
            <select style={{...s.input,width:140}} value={newCatType} onChange={e=>setNewCatType(e.target.value)}>
              <option value="expense">Pengeluaran</option>
              <option value="income">Pemasukan</option>
            </select>
          </div>
          <div style={{marginBottom:12}}>
            <div style={{fontSize:11,fontWeight:700,color:'var(--text-sub)',marginBottom:6,display:'flex',alignItems:'center',justifyContent:'space-between'}}>
              <span>Warna Kategori (harus unik)</span>
              <span style={{display:'inline-flex',alignItems:'center',gap:5,fontSize:10,color:'var(--text-muted)'}}>
                <span style={{width:10,height:10,borderRadius:'50%',background:newCatColor||'#3b82f6',display:'inline-block'}}/>
                {newCatColor}
              </span>
            </div>
            <ColorSwatchGrid
              selectedColor={newCatColor}
              usedColorMap={usedColorMap}
              excludeCatId={null}
              onSelect={(col) => {
                setError('');
                setNewCatColor(col);
              }}
              onConflict={(conflictCat) => setError(`Warna sudah dipakai kategori "${conflictCat.name}"`)}
            />
          </div>
          <button style={s.btnAdd} onClick={addCat} disabled={loading || !newCatName.trim()}>
            {loading ? 'Menyimpan...' : 'Tambah Kategori'}
          </button>
        </div>
      )}

      {/* LIST KATEGORI */}
      {[
        {label:'Pemasukan', list: incCats, type:'income', icon: ArrowDownLeft, color:'#166534', bg:'rgba(34,197,94,0.12)'}, 
        {label:'Pengeluaran', list: expCats, type:'expense', icon: ArrowUpRight, color:'#991b1b', bg:'rgba(239,68,68,0.12)'}
      ].map(({ label, list, type, icon: Icon, color, bg }) => (
        <div key={type} style={{marginBottom:20}}>
          <div style={{
            ...s.secLabel,
            background: bg,
            color: color,
          }}>
            <span style={{display:'flex',alignItems:'center',gap:6}}>
              <Icon size={14} /> {label}
            </span>
            <span style={{marginLeft:'auto',fontSize:11,fontWeight:500,opacity:0.8}}>{list.length} kategori</span>
          </div>
          {!list.length && <div style={s.empty}>Belum ada kategori</div>}
          {list.map(cat => (
            <div key={cat.id} style={{...s.catBox, borderLeft: cat.color ? `4px solid ${cat.color}` : '1px solid var(--border)'}}>
              {/* Kategori header */}
              <div style={s.catHeader}>
                {editCat?.id === cat.id ? (
                  <div style={{display:'flex',gap:6,flex:1}}>
                    <input style={{...s.input,flex:1,padding:'7px 11px'}} value={editCat.name}
                      onChange={e=>setEditCat({...editCat,name:e.target.value})}
                      onKeyDown={e=>e.key==='Enter'&&saveEditCat()}/>
                    <button style={s.btnSave} onClick={saveEditCat}>
                      <Check size={14} />
                    </button>
                    <button style={s.btnCancel} onClick={()=>setEditCat(null)}>
                      <X size={14} />
                    </button>
                  </div>
                ) : (
                  <>
                    <div style={{display:'flex',alignItems:'center',gap:8}}>
                      <span style={{
                        width:12, height:12, borderRadius:'50%', flexShrink:0,
                        background: cat.color || 'var(--border)',
                        border: '1.5px solid rgba(0,0,0,0.12)'
                      }}/>
                      <span style={{fontWeight:700,fontSize:14,color:'var(--text)'}}>{cat.name}</span>
                    </div>
                    {allowEdit && (
                      <div style={{display:'flex',gap:6}}>
                        <button
                          style={{
                            ...s.btnEdit,
                            gap:4,
                            background: colorCatId === cat.id ? 'var(--primary-light)' : 'var(--bg-section)',
                            borderColor: colorCatId === cat.id ? 'var(--primary)' : 'var(--border)',
                          }}
                          onClick={()=>setColorCatId(prev => prev === cat.id ? null : cat.id)}
                          title="Pilih / Buat Warna Kategori"
                        >
                          <Palette size={13} color={cat.color || 'var(--text)'} />
                          <span style={{fontSize:11,fontWeight:700}}>Warna</span>
                        </button>
                        <button style={s.btnEdit} onClick={()=>setEditCat({id:cat.id,name:cat.name,type:cat.type,color:cat.color})}>
                          <Edit3 size={13} />
                        </button>
                        <button style={s.btnDel} onClick={()=>deleteCat(cat.id)}>
                          <Trash2 size={13} />
                        </button>
                      </div>
                    )}
                  </>
                )}
              </div>

              {/* Quick color picker panel */}
              {allowEdit && colorCatId === cat.id && (
                <div style={{padding:'10px 14px',background:'var(--bg-card)',borderBottom:'1px solid var(--border)'}}>
                  <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:8}}>
                    <span style={{fontSize:11,fontWeight:700,color:'var(--text-sub)'}}>
                      Pilih Warna untuk "{cat.name}" (warna terpakai dinonaktifkan)
                    </span>
                    <button style={{background:'none',border:'none',color:'var(--text-muted)',cursor:'pointer'}} onClick={()=>setColorCatId(null)}>
                      <X size={14} />
                    </button>
                  </div>
                  <ColorSwatchGrid
                    selectedColor={cat.color}
                    usedColorMap={usedColorMap}
                    excludeCatId={cat.id}
                    onSelect={(col) => saveQuickColor(cat, col)}
                    onConflict={(conflictCat) => setError(`Warna sudah dipakai kategori "${conflictCat.name}"`)}
                  />
                </div>
              )}

              {/* Sub categories */}
              <div style={{padding:'8px 14px 14px'}}>
                {(cat.sub_categories||[]).map(sc => (
                  <div key={sc.id} style={s.subRow}>
                    {editSub?.id === sc.id ? (
                      <div style={{display:'flex',gap:6,flex:1}}>
                        <input style={{...s.input,flex:1,padding:'5px 9px',fontSize:12}} value={editSub.name}
                          onChange={e=>setEditSub({...editSub,name:e.target.value})}
                          onKeyDown={e=>e.key==='Enter'&&saveEditSub()}/>
                        <button style={s.btnSave} onClick={saveEditSub}>
                          <Check size={13} />
                        </button>
                        <button style={s.btnCancel} onClick={()=>setEditSub(null)}>
                          <X size={13} />
                        </button>
                      </div>
                    ) : (
                      <>
                        <span style={{fontSize:13,color:'var(--text-sub)'}}>• {sc.name}</span>
                        {allowEdit && (
                          <div style={{display:'flex',gap:4}}>
                            <button style={s.btnEditSm} onClick={()=>setEditSub({id:sc.id,name:sc.name})}>
                              <Edit3 size={11} />
                            </button>
                            <button style={s.btnDelSm} onClick={()=>deleteSub(sc.id)}>
                              <Trash2 size={11} />
                            </button>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                ))}

                {/* Tambah sub kategori */}
                {allowEdit && (
                  <div style={{display:'flex',gap:6,marginTop:8}}>
                    <input style={{...s.input,flex:1,padding:'7px 10px',fontSize:12}} placeholder="+ Sub kategori baru"
                      value={newSubName[cat.id]||''} onChange={e=>setNewSubName(prev=>({...prev,[cat.id]:e.target.value}))}
                      onKeyDown={e=>e.key==='Enter'&&addSub(cat.id)}/>
                    <button style={s.btnAddSm} onClick={()=>addSub(cat.id)} disabled={!(newSubName[cat.id]||'').trim()}>
                      <Plus size={14} />
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

function ColorSwatchGrid({ selectedColor, usedColorMap, excludeCatId, onSelect, onConflict }) {
  const [customHex, setCustomHex] = useState(selectedColor || '#3b82f6');
  const normSel = (selectedColor || '').toLowerCase();

  return (
    <div style={{display:'flex',flexWrap:'wrap',gap:7,alignItems:'center'}}>
      {CATEGORY_COLORS.map(col => {
        const norm = col.toLowerCase();
        const usedBy = usedColorMap[norm];
        const isUsedByOther = Boolean(usedBy && usedBy.id !== excludeCatId);
        const isSelected = normSel === norm;
        return (
          <button
            key={col}
            type="button"
            disabled={isUsedByOther}
            onClick={() => onSelect(norm)}
            title={isUsedByOther ? `Sudah dipakai: ${usedBy.name}` : col}
            style={{
              width: 26,
              height: 26,
              borderRadius: '50%',
              background: col,
              border: isSelected ? '2.5px solid var(--text)' : '2px solid rgba(0,0,0,0.12)',
              opacity: isUsedByOther ? 0.25 : 1,
              cursor: isUsedByOther ? 'not-allowed' : 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: 0,
              boxShadow: isSelected ? '0 0 0 2px var(--bg-card)' : 'none',
              position: 'relative',
            }}
          >
            {isSelected && <Check size={13} color="#fff" strokeWidth={3} />}
            {isUsedByOther && <X size={12} color="#fff" strokeWidth={2.5} />}
          </button>
        );
      })}

      {/* Tombol Buat Warna Kustom */}
      <label
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 5,
          padding: '4px 10px',
          borderRadius: 16,
          border: '1.5px dashed var(--border)',
          background: 'var(--bg-section)',
          color: 'var(--text)',
          fontSize: 11,
          fontWeight: 700,
          cursor: 'pointer',
        }}
        title="Buat warna kustom sendiri"
      >
        <Palette size={12} />
        <span>Buat Warna</span>
        <input
          type="color"
          value={customHex}
          onChange={e => {
            const val = e.target.value.toLowerCase();
            setCustomHex(val);
            const usedBy = usedColorMap[val];
            if (usedBy && usedBy.id !== excludeCatId) {
              onConflict(usedBy);
            } else {
              onSelect(val);
            }
          }}
          style={{width: 0, height: 0, opacity: 0, position: 'absolute', pointerEvents: 'none'}}
        />
      </label>
    </div>
  );
}

const s = {
  addCard:    {background:'var(--bg-section)',padding:16,borderRadius:18,marginBottom:20,border:'1px solid var(--border)'},
  input:      {padding:'10px 13px',border:'1.5px solid var(--border)',borderRadius:10,fontSize:14,background:'var(--bg-card)',outline:'none',color:'var(--text)'},
  btnAdd:     {background:'var(--primary)',color:'#111',border:'none',padding:'11px 18px',borderRadius:12,fontSize:13,fontWeight:700,width:'100%',cursor:'pointer'},
  secLabel:   {fontSize:12,fontWeight:700,padding:'8px 14px',borderRadius:12,margin:'0 0 10px',display:'flex',alignItems:'center'},
  catBox:     {background:'var(--bg-card)',borderRadius:14,boxShadow:'0 1px 4px rgba(0,0,0,.04)',marginBottom:10,overflow:'hidden',border:'1px solid var(--border)'},
  catHeader:  {display:'flex',justifyContent:'space-between',alignItems:'center',padding:'11px 14px',background:'var(--bg-section)',borderBottom:'1px solid var(--border)'},
  subRow:     {display:'flex',justifyContent:'space-between',alignItems:'center',padding:'6px 0',borderBottom:'1px solid var(--row-border)'},
  btnEdit:    {background:'var(--bg-section)',color:'var(--text)',border:'1px solid var(--border)',padding:'5px 8px',borderRadius:7,fontSize:12,cursor:'pointer',display:'flex',alignItems:'center'},
  btnDel:     {background:'#fee2e2',color:'#dc2626',border:'none',padding:'5px 8px',borderRadius:7,fontSize:12,cursor:'pointer',display:'flex',alignItems:'center'},
  btnEditSm:  {background:'var(--bg-section)',color:'var(--text)',border:'1px solid var(--border)',padding:'4px 6px',borderRadius:6,fontSize:11,cursor:'pointer',display:'flex',alignItems:'center'},
  btnDelSm:   {background:'#fee2e2',color:'#dc2626',border:'none',padding:'4px 6px',borderRadius:6,fontSize:11,cursor:'pointer',display:'flex',alignItems:'center'},
  btnAddSm:   {background:'var(--primary)',color:'#111',border:'none',padding:'7px 12px',borderRadius:10,fontSize:13,fontWeight:700,cursor:'pointer',display:'flex',alignItems:'center',justifyContent:'center'},
  btnSave:    {background:'var(--primary)',color:'#111',border:'none',padding:'6px 10px',borderRadius:8,fontSize:13,fontWeight:600,cursor:'pointer',display:'flex',alignItems:'center'},
  btnCancel:  {background:'var(--bg-section)',color:'var(--text-sub)',border:'1px solid var(--border)',padding:'6px 10px',borderRadius:8,fontSize:13,cursor:'pointer',display:'flex',alignItems:'center'},
  err:        {background:'#fee2e2',color:'#991b1b',padding:'10px 14px',borderRadius:10,fontSize:13,marginBottom:14},
  empty:      {textAlign:'center',color:'var(--text-muted)',fontSize:13,padding:10},
};
