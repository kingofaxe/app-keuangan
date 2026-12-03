import { swalConfirm, swalSuccess } from '../swal.js';
import React, { useState, useRef, useEffect } from 'react';
import { apiFetch, fRp } from '../api';
import { Wallet, Plus, Edit3, Trash2, GripVertical, Check, X, Users, Eye, Settings } from 'lucide-react';

export default function Dompet({ wallets, token, isAdmin = false, onRefresh }) {
  const [newName,      setNewName]      = useState('');
  const [newLabel,     setNewLabel]     = useState('');
  const [newBalance,   setNewBalance]   = useState('');
  const [editW,        setEditW]        = useState(null);
  const [adminUsers,   setAdminUsers]   = useState([]);
  const [accessModal,  setAccessModal]  = useState(null);
  const [loading,      setLoading]      = useState(false);
  const [error,        setError]        = useState('');
  const [dragIdx,      setDragIdx]      = useState(null);
  const dragOver = useRef(null);

  useEffect(() => {
    if (!isAdmin || !token) return;
    apiFetch('/admin/users', {}, token).then(setAdminUsers).catch(()=>{});
  }, [isAdmin, token]);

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

  const del = async w => {
    const r = await swalConfirm('Hapus dompet ini? Semua transaksi ikut terhapus!');
    if (!r.isConfirmed) return;
    setLoading(true);
    try {
      if (isAdmin && w.is_shared) {
        await apiFetch(`/admin/wallets/${w.id}`, { method:'DELETE' }, token);
      } else {
        await apiFetch(`/wallets/${w.id}`, { method:'DELETE' }, token);
      }
      onRefresh();
    }
    catch(e) { setError(e.message); }
    finally { setLoading(false); }
  };

  const openAccessModal = (w) => {
    setError('');
    const accessMap = {};
    (w.members || []).forEach(m => { accessMap[m.user_id] = m.role; });
    if (!w.is_shared && w.user_id && Object.keys(accessMap).length === 0) {
      accessMap[w.user_id] = 'edit';
    }
    const firstEdit = (w.members || []).find(m => m.role === 'edit') || (w.members || [])[0];
    setAccessModal({
      id: w.id,
      isShared: Boolean(w.is_shared),
      ownerId: w.user_id ? String(w.user_id) : (firstEdit ? String(firstEdit.user_id) : (adminUsers[0]?.id ? String(adminUsers[0].id) : '')),
      label: w.label,
      name: w.name,
      balanceStr: Number(w.initial_balance || 0) ? Number(w.initial_balance).toLocaleString('id-ID') : '',
      accessMap,
    });
  };

  const saveAccessModal = async () => {
    if (!accessModal) return;
    if (!accessModal.label?.trim()) { setError('Nama dompet wajib diisi'); return; }
    if (!accessModal.isShared && !accessModal.ownerId) { setError('Pemilik dompet pribadi wajib dipilih'); return; }
    setLoading(true); setError('');
    try {
      const members = Object.entries(accessModal.accessMap || {}).map(([uid, role]) => ({
        user_id: Number(uid),
        role,
      }));
      await apiFetch(`/admin/wallets/${accessModal.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          label: accessModal.label.trim(),
          name: (accessModal.name || '').trim(),
          initial_balance: Number((accessModal.balanceStr || '').replace(/\D/g, '') || 0),
          is_shared: accessModal.isShared,
          owner_id: accessModal.isShared ? null : Number(accessModal.ownerId),
          members,
        }),
      }, token);
      setAccessModal(null);
      swalSuccess('Pengaturan dompet berhasil diperbarui');
      onRefresh();
    } catch(e) { setError(e.message); }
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
                <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:8,marginBottom:8}}>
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
                <div style={{marginBottom:10}}>
                  <label style={s.label}>ID Unik</label>
                  <input style={s.input} value={editW.name}
                    onChange={e=>setEditW({...editW,name:e.target.value.toLowerCase().replace(/\s+/g,'-')})}/>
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
                <div style={{width: 38, height: 38, borderRadius: 12, background: w.is_shared ? 'rgba(59,130,246,0.1)' : 'var(--bg-section)', border: '1px solid var(--border)', display:'flex', alignItems:'center', justifyContent:'center', color: w.is_shared ? '#2563eb' : 'var(--text)'}}>
                  {w.is_shared ? <Users size={18} /> : <Wallet size={18} />}
                </div>
                <div style={{flex:1,minWidth:0}}>
                  <div style={{display:'flex',alignItems:'center',gap:6,flexWrap:'wrap'}}>
                    <span style={{fontWeight:700,fontSize:14,color:'var(--text)'}}>{textLabel}</span>
                    {w.is_shared && (
                      <span style={{
                        fontSize:10, fontWeight:800, padding:'2px 8px', borderRadius:12,
                        background: w.access_role==='view' ? 'rgba(59,130,246,0.12)' : 'rgba(34,197,94,0.12)',
                        color: w.access_role==='view' ? '#1d4ed8' : '#15803d',
                        display:'inline-flex', alignItems:'center', gap:3
                      }}>
                        {w.access_role==='view' ? <Eye size={10} /> : <Edit3 size={10} />}
                        Bersama · {w.access_role==='view' ? 'View' : 'Edit'}
                      </span>
                    )}
                  </div>
                  <div style={{fontSize:11,color:'var(--text-sub)',marginTop:2}}>
                    ID: {w.name} · Saldo awal: {fRp(w.initial_balance||0)} · No.{i+1}
                  </div>
                  {w.is_shared && w.members?.length > 0 && (
                    <div style={{fontSize:10,color:'var(--text-muted)',marginTop:2,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>
                      Anggota: {w.members.map(m => `${m.display_name} (${m.role==='edit'?'Edit':'View'})`).join(', ')}
                    </div>
                  )}
                </div>
                <div style={{display:'flex',gap:6,alignItems:'center'}}>
                  {isAdmin && (
                    <button style={s.btnEdit} onClick={()=>openAccessModal(w)} title="Ubah Tipe & Akses Dompet">
                      <Settings size={13} />
                    </button>
                  )}
                  {(!w.is_shared && w.access_role === 'owner') ? (
                    <>
                      <button style={s.btnEdit}
                        onClick={()=>setEditW({...w, labelText:w.label, balanceStr:Number(w.initial_balance||0).toLocaleString('id-ID')})} title="Edit Dompet">
                        <Edit3 size={13} />
                      </button>
                      <button style={{...s.btnDel,opacity:wallets.length<=1?0.4:1}}
                        onClick={()=>del(w)} disabled={wallets.length<=1} title="Hapus Dompet">
                        <Trash2 size={13} />
                      </button>
                    </>
                  ) : isAdmin ? (
                    <button style={{...s.btnDel,opacity:wallets.length<=1?0.4:1}}
                      onClick={()=>del(w)} disabled={wallets.length<=1} title="Hapus Dompet">
                      <Trash2 size={13} />
                    </button>
                  ) : (
                    <span style={{fontSize:10,color:'var(--text-muted)',padding:'4px 8px',background:'var(--bg-section)',borderRadius:8,border:'1px solid var(--border)',whiteSpace:'nowrap'}}>
                      Dikelola Admin
                    </span>
                  )}
                </div>
              </>
            )}
          </div>
        );
      })}

      <div style={{fontSize:12,color:'var(--text-muted)',textAlign:'center',marginTop:10}}>
        {wallets.length} dompet terdaftar · Minimal harus ada 1
      </div>

      {/* ADMIN MODAL: UBAH TIPE & AKSES DOMPET */}
      {isAdmin && accessModal && (
        <div style={s.overlay} onClick={()=>setAccessModal(null)}>
          <div style={s.modal} onClick={e=>e.stopPropagation()}>
            <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:14}}>
              <span style={{fontWeight:800,fontSize:15,color:'var(--text)',display:'flex',alignItems:'center',gap:6}}>
                <Settings size={16} /> Ubah & Atur Akses Dompet
              </span>
              <button style={{background:'none',border:'none',color:'var(--text-muted)',cursor:'pointer'}} onClick={()=>setAccessModal(null)}>
                <X size={18} />
              </button>
            </div>

            <div style={s.fg}>
              <label style={s.label}>Nama Dompet</label>
              <input style={s.input} value={accessModal.label}
                onChange={e=>setAccessModal({...accessModal, label:e.target.value})}/>
            </div>

            <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:8,marginBottom:12}}>
              <div>
                <label style={s.label}>ID Unik</label>
                <input style={s.input} value={accessModal.name}
                  onChange={e=>setAccessModal({...accessModal, name:e.target.value.toLowerCase().replace(/\s+/g,'-')})}/>
              </div>
              <div>
                <label style={s.label}>Saldo Awal (Rp)</label>
                <input style={s.input} inputMode="numeric" value={accessModal.balanceStr}
                  onChange={e=>setAccessModal({...accessModal, balanceStr:fmtAmt(e.target.value)})}/>
              </div>
            </div>

            <div style={s.fg}>
              <label style={s.label}>Tipe Dompet</label>
              <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:8}}>
                <button type="button"
                  onClick={()=>{
                    setAccessModal(prev => ({
                      ...prev,
                      isShared: false,
                      ownerId: prev.ownerId || (Object.keys(prev.accessMap||{})[0]) || (adminUsers[0]?.id ? String(adminUsers[0].id) : ''),
                    }));
                  }}
                  style={{
                    padding:'9px 10px', borderRadius:12, cursor:'pointer', fontSize:12, fontWeight:700,
                    display:'flex', alignItems:'center', justifyContent:'center', gap:6,
                    border: !accessModal.isShared ? '2px solid var(--primary)' : '1.5px solid var(--border)',
                    background: !accessModal.isShared ? 'var(--primary-light)' : 'var(--bg-card)',
                    color: 'var(--text)'
                  }}>
                  <Wallet size={14} /> Dompet Pribadi
                </button>
                <button type="button"
                  onClick={()=>{
                    setAccessModal(prev => {
                      const hasMembers = Object.keys(prev.accessMap || {}).length > 0;
                      const nextMap = (!hasMembers && prev.ownerId) ? { [Number(prev.ownerId)]: 'edit' } : prev.accessMap;
                      return { ...prev, isShared: true, accessMap: nextMap };
                    });
                  }}
                  style={{
                    padding:'9px 10px', borderRadius:12, cursor:'pointer', fontSize:12, fontWeight:700,
                    display:'flex', alignItems:'center', justifyContent:'center', gap:6,
                    border: accessModal.isShared ? '2px solid #2563eb' : '1.5px solid var(--border)',
                    background: accessModal.isShared ? 'rgba(59,130,246,0.12)' : 'var(--bg-card)',
                    color: accessModal.isShared ? '#1d4ed8' : 'var(--text)'
                  }}>
                  <Users size={14} /> Dompet Bersama
                </button>
              </div>
            </div>

            {!accessModal.isShared ? (
              <div style={s.fg}>
                <label style={s.label}>Pemilik Dompet</label>
                <select style={s.input} value={accessModal.ownerId}
                  onChange={e=>setAccessModal({...accessModal, ownerId:e.target.value})}>
                  {adminUsers.map(u => (
                    <option key={u.id} value={u.id}>{u.display_name} (@{u.username})</option>
                  ))}
                </select>
              </div>
            ) : (
              <div style={s.fg}>
                <label style={s.label}>Hak Akses User</label>
                <div style={{border:'1.5px solid var(--border)',borderRadius:12,overflow:'hidden',background:'var(--bg-card)'}}>
                  {adminUsers.map(u => {
                    const role = accessModal.accessMap[u.id];
                    const enabled = Boolean(role);
                    return (
                      <div key={u.id} style={{
                        display:'flex', alignItems:'center', justifyContent:'space-between', gap:8,
                        padding:'9px 12px', borderBottom:'1px solid var(--row-border)',
                        background: enabled ? 'var(--bg-section)' : 'transparent'
                      }}>
                        <label style={{display:'flex',alignItems:'center',gap:8,cursor:'pointer',flex:1}}>
                          <input type="checkbox" checked={enabled}
                            onChange={e => {
                              const checked = e.target.checked;
                              setAccessModal(prev => {
                                const next = { ...prev.accessMap };
                                if (checked) { if (!next[u.id]) next[u.id] = 'view'; }
                                else { delete next[u.id]; }
                                return { ...prev, accessMap: next };
                              });
                            }}
                            style={{width:15,height:15,cursor:'pointer'}}/>
                          <span style={{fontSize:13,fontWeight:700,color:'var(--text)'}}>{u.display_name}</span>
                        </label>
                        {enabled ? (
                          <div style={{display:'flex',gap:4,background:'var(--bg-card)',padding:3,borderRadius:10,border:'1px solid var(--border)'}}>
                            <button type="button"
                              onClick={()=>setAccessModal(prev=>({...prev, accessMap:{...prev.accessMap,[u.id]:'view'}}))}
                              style={{padding:'4px 9px',borderRadius:7,border:'none',fontSize:11,fontWeight:700,cursor:'pointer',
                                background:role==='view'?'rgba(59,130,246,0.16)':'transparent',
                                color:role==='view'?'#1d4ed8':'var(--text-muted)'}}>
                              View
                            </button>
                            <button type="button"
                              onClick={()=>setAccessModal(prev=>({...prev, accessMap:{...prev.accessMap,[u.id]:'edit'}}))}
                              style={{padding:'4px 9px',borderRadius:7,border:'none',fontSize:11,fontWeight:700,cursor:'pointer',
                                background:role==='edit'?'rgba(34,197,94,0.18)':'transparent',
                                color:role==='edit'?'#15803d':'var(--text-muted)'}}>
                              Edit
                            </button>
                          </div>
                        ) : (
                          <span style={{fontSize:11,color:'var(--text-muted)'}}>No access</span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <button style={s.btnAdd} onClick={saveAccessModal} disabled={loading}>
              {loading ? 'Menyimpan...' : 'Simpan Perubahan'}
            </button>
          </div>
        </div>
      )}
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
  overlay:    {position:'fixed',top:0,left:0,width:'100%',height:'100%',background:'rgba(0,0,0,.5)',zIndex:3000,display:'flex',alignItems:'flex-end',justifyContent:'center',padding:16},
  modal:      {background:'var(--bg-app)',padding:20,borderRadius:20,width:'100%',maxWidth:620,maxHeight:'90vh',overflowY:'auto',border:'1px solid var(--border)',color:'var(--text)'},
};
