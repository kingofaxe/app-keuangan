import { swalConfirm } from '../swal.js';
import React, { useState, useRef } from 'react';
import { apiFetch, fRp } from '../api';
import { Wallet, Plus, Edit3, Trash2, GripVertical, Check, X } from 'lucide-react';

export default function Dompet({ wallets, token, onRefresh }) {
  const [newName,      setNewName]      = useState('');
  const [newLabel,     setNewLabel]     = useState('');
  const [newBalance,   setNewBalance]   = useState('');
  const [editW,        setEditW]        = useState(null);
  const [loading,      setLoading]      = useState(false);
  const [error,        setError]        = useState('');
  const [dragIdx,      setDragIdx]      = useState(null);
  const dragOver = useRef(null);

  const fmtAmt = v => {
    const r = v.replace(/\D/g,'');
    return r ? Number(r).toLocaleString('id-ID') : '';
  };

  const add = async () => {
    if (!newName.trim()) { setError('ID dompet wajib diisi'); return; }
    const displayLabel = (newLabel||newName).trim();
    setLoading(true); setError('');
    try {
      await apiFetch('/wallets', { method:'POST', body: JSON.stringify({
        name: newName.trim().toLowerCase().replace(/\s+/g,'-'),
        label: displayLabel,
        initial_balance: Number(newBalance.replace(/\D/g,'')||0),
      })}, token);
      setNewName(''); setNewLabel(''); setNewBalance('');
      onRefresh();
    } catch(e) { setError(e.message); }
    finally { setLoading(false); }
  };

  const save = async () => {
    if (!editW) return;
    const displayLabel = editW.labelText.trim();
    setLoading(true);
    try {
      await apiFetch(`/wallets/${editW.id}`, { method:'PUT', body: JSON.stringify({
        name: editW.name,
        label: displayLabel,
        initial_balance: Number((editW.balanceStr||'').replace(/\D/g,'')||0),
      })}, token);
      setEditW(null); onRefresh();
    } catch(e) { setError(e.message); }
    finally { setLoading(false); }
  };

  const del = async id => {
    const r = await swalConfirm('Hapus dompet ini? Semua transaksi ikut terhapus!');
    if (!r.isConfirmed) return;
    setLoading(true);
    try { await apiFetch(`/wallets/${id}`, { method:'DELETE' }, token); onRefresh(); }
    catch(e) { setError(e.message); }
    finally { setLoading(false); }
  };

  const cleanLabel = label => {
    return (label || '').replace(/^[\uD800-\uDBFF][\uDC00-\uDFFF]|\p{Emoji}\s*/gu, '').trim() || label;
  };

  const onDragStart = i => { setDragIdx(i); };
  const onDragEnter = i => { dragOver.current = i; };
  const onDragOver  = e => e.preventDefault();
  const onDragEnd   = async () => {
    const from = dragIdx;
    const to   = dragOver.current;
    setDragIdx(null); dragOver.current = null;
    if (from===null || to===null || from===to) return;
    const newOrder = [...wallets];
    const [moved]  = newOrder.splice(from, 1);
    newOrder.splice(to, 0, moved);
    try {
      await apiFetch('/wallets/reorder', { method:'PUT', body: JSON.stringify({ order: newOrder.map(w=>w.id) }) }, token);
      onRefresh();
    } catch(e) { setError(e.message); }
  };

  return (
    <div>
      <h3 style={{marginBottom:4,fontSize:16,fontWeight:800,color:'var(--text)',display:'flex',alignItems:'center',gap:8}}>
        <Wallet size={18} /> Kelola Dompet
      </h3>
      <p style={{fontSize:12,color:'var(--text-sub)',marginBottom:16}}>Tambah, edit, dan atur urutan dompet Anda</p>

      {error && <div style={s.err}>{error}</div>}

      {/* FORM TAMBAH */}
      <div style={s.card}>
        <div style={{fontWeight:700,fontSize:13,marginBottom:14,color:'var(--text)',display:'flex',alignItems:'center',gap:6}}>
          <Plus size={15} /> Tambah Dompet Baru
        </div>

        <div style={s.fg}>
          <label style={s.label}>Nama Dompet (tampil di menu)</label>
          <input style={s.input} placeholder="contoh: Pribadi / Operasional" value={newLabel}
            onChange={e=>setNewLabel(e.target.value)}/>
        </div>

        <div style={s.fg}>
          <label style={s.label}>ID Unik (huruf kecil, tanpa spasi)</label>
          <input style={s.input} placeholder="contoh: pribadi" value={newName}
            onChange={e=>setNewName(e.target.value.toLowerCase().replace(/\s+/g,'-'))}/>
        </div>

        <div style={s.fg}>
          <label style={s.label}>Saldo Awal (Rp) <span style={{color:'var(--text-muted)',fontWeight:400}}>(opsional)</span></label>
          <input style={s.input} placeholder="0" inputMode="numeric" value={newBalance}
            onChange={e=>setNewBalance(fmtAmt(e.target.value))}/>
          <div style={{fontSize:11,color:'var(--text-muted)',marginTop:4}}>Saldo sebelum mulai mencatat di app ini</div>
        </div>

        {/* PREVIEW */}
        <div style={s.preview}>
          <span style={{fontSize:12,color:'var(--text-sub)'}}>Preview: </span>
          <strong style={{fontSize:14,color:'var(--text)',display:'inline-flex',alignItems:'center',gap:6}}>
            <Wallet size={16} /> {newLabel||newName||'Nama Dompet'}
          </strong>
        </div>

        <button style={s.btnAdd} onClick={add} disabled={loading}>
          {loading ? 'Menyimpan...' : 'Tambah Dompet'}
        </button>
      </div>

      {/* LIST DOMPET */}
      <div style={{fontSize:12,color:'var(--text-muted)',marginBottom:10,display:'flex',alignItems:'center',gap:6}}>
        <GripVertical size={14} /> <span>Drag untuk ubah urutan</span>
      </div>

      {wallets.map((w, i) => {
        const textLabel  = cleanLabel(w.label);
        const isDragging = dragIdx === i;
        return (
          <div key={w.id}
            draggable
            onDragStart={()=>onDragStart(i)}
            onDragEnter={()=>onDragEnter(i)}
            onDragOver={onDragOver}
            onDragEnd={onDragEnd}
            style={{
              ...s.walletItem,
              opacity:   isDragging ? 0.4 : 1,
              background:isDragging ? 'var(--primary-light)' : 'var(--bg-card)',
              transform: isDragging ? 'scale(0.98)' : 'scale(1)',
            }}>

            {editW?.id === w.id ? (
              <div style={{flex:1,padding:'4px 0'}}>
                <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:8,marginBottom:10}}>
                  <div>
                    <label style={s.label}>Nama Dompet</label>
                    <input style={s.input} value={editW.labelText}
                      onChange={e=>setEditW({...editW,labelText:e.target.value})}/>
                  </div>
                  <div>
                    <label style={s.label}>Saldo Awal (Rp)</label>
                    <input style={s.input} value={editW.balanceStr} inputMode="numeric"
                      onChange={e=>setEditW({...editW,balanceStr:fmtAmt(e.target.value)})}/>
                  </div>
                </div>
                <div style={{display:'flex',gap:8}}>
                  <button style={s.btnSave} onClick={save}>
                    <Check size={14} style={{marginRight:4}} /> Simpan
                  </button>
                  <button style={s.btnCancel} onClick={()=>setEditW(null)}>
                    <X size={14} style={{marginRight:4}} /> Batal
                  </button>
                </div>
              </div>
            ) : (
              <>
                <span style={{cursor:'grab',marginRight:4,color:'var(--text-muted)',display:'flex',alignItems:'center'}}>
                  <GripVertical size={18} />
                </span>
                <div style={{width: 38, height: 38, borderRadius: 12, background: 'var(--bg-section)', border: '1px solid var(--border)', display:'flex', alignItems:'center', justifyContent:'center'}}>
                  <Wallet size={18} />
                </div>
                <div style={{flex:1}}>
                  <div style={{fontWeight:700,fontSize:14,color:'var(--text)'}}>{textLabel}</div>
                  <div style={{fontSize:11,color:'var(--text-sub)',marginTop:2}}>
                    ID: {w.name} · Saldo awal: {fRp(w.initial_balance||0)} · No.{i+1}
                  </div>
                </div>
                <div style={{display:'flex',gap:6}}>
                  <button style={s.btnEdit}
                    onClick={()=>setEditW({...w, labelText:cleanLabel(w.label), balanceStr:Number(w.initial_balance||0).toLocaleString('id-ID')})}>
                    <Edit3 size={13} />
                  </button>
                  <button style={{...s.btnDel,opacity:wallets.length<=1?0.4:1}}
                    onClick={()=>del(w.id)} disabled={wallets.length<=1}>
                    <Trash2 size={13} />
                  </button>
                </div>
              </>
            )}
          </div>
        );
      })}

      <div style={{fontSize:12,color:'var(--text-muted)',textAlign:'center',marginTop:10}}>
        {wallets.length} dompet terdaftar · Minimal harus ada 1
      </div>
    </div>
  );
}

const s = {
  card:       {background:'var(--bg-section)',padding:16,borderRadius:18,marginBottom:18,border:'1px solid var(--border)'},
  fg:         {marginBottom:12},
  label:      {display:'block',marginBottom:4,fontWeight:600,fontSize:12,color:'var(--text-sub)'},
  input:      {width:'100%',padding:'11px 13px',border:'1.5px solid var(--border)',borderRadius:12,fontSize:14,background:'var(--bg-card)',outline:'none',boxSizing:'border-box',color:'var(--text)'},
  preview:    {background:'var(--primary-light)',border:'1.5px solid var(--primary)',padding:'10px 14px',borderRadius:12,marginBottom:12},
  btnAdd:     {width:'100%',background:'var(--primary)',color:'#111',border:'none',padding:'12px',borderRadius:12,fontSize:14,fontWeight:700,cursor:'pointer'},
  walletItem: {border:'1.5px solid var(--border)',borderRadius:16,padding:'12px 14px',marginBottom:10,display:'flex',alignItems:'center',gap:10,cursor:'default',transition:'all .15s'},
  btnEdit:    {background:'var(--bg-section)',color:'var(--text)',border:'1.5px solid var(--border)',padding:'6px 10px',borderRadius:8,fontSize:13,cursor:'pointer',display:'flex',alignItems:'center'},
  btnDel:     {background:'#fee2e2',color:'#dc2626',border:'none',padding:'6px 10px',borderRadius:8,fontSize:13,cursor:'pointer',display:'flex',alignItems:'center'},
  btnSave:    {background:'var(--primary)',color:'#111',border:'none',padding:'8px 16px',borderRadius:10,fontSize:13,fontWeight:700,cursor:'pointer',display:'inline-flex',alignItems:'center'},
  btnCancel:  {background:'var(--bg-section)',color:'var(--text-sub)',border:'1.5px solid var(--border)',padding:'8px 16px',borderRadius:10,fontSize:13,cursor:'pointer',display:'inline-flex',alignItems:'center'},
  err:        {background:'#fee2e2',color:'#991b1b',padding:'10px 14px',borderRadius:12,fontSize:13,marginBottom:14},
};
