import React, { useState, useRef } from 'react';
import { apiFetch } from '../api';
import {
  Settings as SettingsIcon,
  GripVertical,
  Eye,
  EyeOff,
  ShieldCheck,
  ShieldAlert,
  KeyRound,
  Check,
  ArrowDownLeft,
  ArrowUpRight,
  BarChart3,
  Calendar,
  CalendarDays,
  Wallet,
  Landmark,
  PlusCircle,
  Zap,
  History,
  Tag,
  Lock,
  Trash2,
  X,
  TrendingUp,
  Users
} from 'lucide-react';

const MENU_DEFS = {
  dashboard:    { label: 'Tahunan', icon: BarChart3 },
  mingguan:     { label: 'Mingguan', icon: CalendarDays },
  real:         { label: 'Saldo Real', icon: Wallet },
  tabungan:     { label: 'Tabungan', icon: Landmark },
  bulanan:      { label: 'Bulanan', icon: Calendar },
  perbandingan: { label: 'Tren', icon: TrendingUp },
  tambah:       { label: 'Tambah', icon: PlusCircle },
  cepat:        { label: 'Transaksi Cepat', icon: Zap },
  riwayat:      { label: 'Riwayat', icon: History },
  kategori:     { label: 'Kategori', icon: Tag },
  dompet:       { label: 'Dompet', icon: Wallet },
  settings:     { label: 'Pengaturan', icon: SettingsIcon },
};
const NON_HIDEABLE = ['tambah','settings'];

export default function Settings({ token, wallets = [], allCategories, prefs, onPrefsChange }) {
  const [saving,  setSaving]  = useState(false);
  const [msg,     setMsg]     = useState('');
  const [dragIdx, setDragIdx] = useState(null);
  const dragOver = useRef(null);

  // PIN states
  const [hasPinSet, setHasPinSet] = useState(localStorage.getItem('hasPinSet') === 'true');
  const [showPinModal, setShowPinModal] = useState(false);
  const [modalStep, setModalStep] = useState(1); // 1 = Enter PIN, 2 = Confirm PIN
  const [modalDigits, setModalDigits] = useState([]);
  const [firstPin, setFirstPin] = useState('');
  const [modalErr, setModalErr] = useState('');

  const openPinSetup = () => {
    setModalDigits([]);
    setFirstPin('');
    setModalErr('');
    setModalStep(1);
    setShowPinModal(true);
  };

  const handleModalKey = (num) => {
    if (modalDigits.length < 6) {
      const updated = [...modalDigits, num];
      setModalDigits(updated);
      if (updated.length === 6) {
        if (modalStep === 1) {
          setFirstPin(updated.join(''));
          setModalDigits([]);
          setModalStep(2);
          setModalErr('');
        } else {
          const secondPin = updated.join('');
          if (secondPin === firstPin) {
            savePin(secondPin);
          } else {
            setModalErr('PIN tidak cocok! Silakan coba lagi.');
            setModalDigits([]);
            setModalStep(1);
            setFirstPin('');
          }
        }
      }
    }
  };

  const savePin = async (pinValue) => {
    setSaving(true);
    setMsg('');
    try {
      await apiFetch('/user/pin', {
        method: 'PUT',
        body: JSON.stringify({ pin: pinValue })
      }, token);
      localStorage.setItem('hasPinSet', 'true');
      setHasPinSet(true);
      setShowPinModal(false);
      setMsg('PIN Login berhasil disimpan!');
      setTimeout(() => setMsg(''), 3000);
    } catch(e) {
      setModalErr(e.message || 'Gagal menyimpan PIN');
      setModalDigits([]);
    } finally {
      setSaving(false);
    }
  };

  const deletePin = async () => {
    if (!window.confirm('Apakah Anda yakin ingin menghapus PIN login?')) return;
    setSaving(true);
    setMsg('');
    try {
      await apiFetch('/user/pin', {
        method: 'PUT',
        body: JSON.stringify({ pin: null })
      }, token);
      localStorage.setItem('hasPinSet', 'false');
      setHasPinSet(false);
      setMsg('PIN Login berhasil dihapus!');
      setTimeout(() => setMsg(''), 3000);
    } catch(e) {
      setMsg('Gagal menghapus PIN: ' + e.message);
    } finally {
      setSaving(false);
    }
  };

  const menuOrder      = prefs?.menuOrder      || ['dashboard','real','tabungan','bulanan','tambah','riwayat','kategori','dompet','settings'];
  const hiddenSections = prefs?.hiddenSections || [];
  const tabInCats      = prefs?.tabInCats      || [];
  const tabOutCats     = prefs?.tabOutCats     || [];
  const saldoWallets   = prefs?.saldoWallets   ?? null;
  const tabWallets     = prefs?.tabWallets     ?? null;

  const savePrefs = async (updated) => {
    setSaving(true); setMsg('');
    try {
      await apiFetch('/preferences', { method:'PUT', body: JSON.stringify(updated) }, token);
      onPrefsChange(updated);
      setMsg('Pengaturan tersimpan!');
      setTimeout(() => setMsg(''), 2000);
    } catch(e) { setMsg('Gagal: ' + e.message); }
    finally { setSaving(false); }
  };

  const updatePrefs = (patch) => savePrefs({
    menuOrder,
    hiddenSections,
    tabInCats,
    tabOutCats,
    saldoWallets,
    tabWallets,
    ...patch,
  });

  // Drag & drop menu
  const onDragStart = i => setDragIdx(i);
  const onDragEnter = i => { dragOver.current = i; };
  const onDragEnd   = () => {
    const from = dragIdx; const to = dragOver.current;
    setDragIdx(null); dragOver.current = null;
    if (from===null || to===null || from===to) return;
    const newOrder = [...menuOrder];
    const [moved]  = newOrder.splice(from, 1);
    newOrder.splice(to, 0, moved);
    updatePrefs({ menuOrder: newOrder });
  };

  const toggleHidden = id => {
    if (NON_HIDEABLE.includes(id)) return;
    const updated = hiddenSections.includes(id)
      ? hiddenSections.filter(x=>x!==id)
      : [...hiddenSections, id];
    updatePrefs({ hiddenSections: updated });
  };

  // Toggle kategori tabungan - multi select
  const toggleTabCat = (name, key) => {
    const list    = key==='tabInCats' ? tabInCats : tabOutCats;
    const updated = list.includes(name) ? list.filter(x=>x!==name) : [...list, name];
    updatePrefs({ [key]: updated });
  };

  // Toggle dompet untuk Saldo Real / Tabungan
  const toggleWalletPref = (walletId, key) => {
    const cur = key === 'saldoWallets' ? saldoWallets : tabWallets;
    const baseList = Array.isArray(cur) ? cur : wallets.map(w => w.id);
    const updated = baseList.includes(walletId)
      ? baseList.filter(id => id !== walletId)
      : [...baseList, walletId];
    updatePrefs({ [key]: updated });
  };

  const cleanWalletLabel = w => (w.label || '').replace(/^[\uD800-\uDBFF][\uDC00-\uDFFF]|\p{Emoji}\s*/gu, '').trim() || w.name;

  const incCats = allCategories.filter(c => c.type==='income');
  const expCats = allCategories.filter(c => c.type==='expense');
  const uniqueInc = [...new Map(incCats.map(c=>[c.name,c])).values()];
  const uniqueExp = [...new Map(expCats.map(c=>[c.name,c])).values()];

  return (
    <div>
      <h3 style={{marginBottom:4,fontSize:16,fontWeight:800,color:'var(--text)',display:'flex',alignItems:'center',gap:8}}>
        <SettingsIcon size={18} /> Pengaturan
      </h3>
      <p style={{fontSize:12,color:'var(--text-sub)',marginBottom:16}}>Kustomisasi tampilan dan keamanan aplikasi</p>

      {msg && (
        <div style={{padding:'10px 14px',borderRadius:12,marginBottom:14,fontSize:13,
          background:msg.includes('berhasil') || msg.includes('tersimpan') ? 'rgba(34,197,94,0.12)' : '#fee2e2',
          color:msg.includes('berhasil') || msg.includes('tersimpan') ? '#166534' : '#991b1b',
          border:'1px solid var(--border)'}}>
          {msg}
        </div>
      )}

      {/* URUTAN MENU */}
      <div style={s.section}>
        <div style={s.secTitle}>
          <GripVertical size={16} /> Urutan & Visibilitas Menu
        </div>
        <div style={{fontSize:12,color:'var(--text-sub)',marginBottom:12}}>
          Tarik untuk mengatur posisi menu bar bawah
        </div>
        {menuOrder.map((id, i) => {
          const isHidden   = hiddenSections.includes(id);
          const isDragging = dragIdx === i;
          
          const menuDef = MENU_DEFS[id] || { label: id, icon: SettingsIcon };
          const IconComponent = menuDef.icon;
          
          return (
            <div key={id}
              draggable
              onDragStart={() => onDragStart(i)}
              onDragEnter={() => onDragEnter(i)}
              onDragEnd={onDragEnd}
              onDragOver={e => e.preventDefault()}
              className="settings-item"
              style={{
                opacity: isDragging ? 0.4 : 1,
                borderLeft: isDragging ? '4px solid var(--primary)' : '1px solid var(--border)',
                cursor: 'grab'
              }}>
              <div style={{ display: 'flex', alignItems: 'center', flex: 1, gap: 12 }}>
                <span style={{color:'var(--text-muted)',display:'flex',alignItems:'center'}}>
                  <GripVertical size={16} />
                </span>
                <div style={{width: 36, height: 36, borderRadius: 10, background: 'var(--bg-section)', border: '1px solid var(--border)', display:'flex', alignItems:'center', justifyContent:'center'}}>
                  <IconComponent size={18} />
                </div>
                <span style={{fontSize:13,fontWeight:700,color:isHidden?'var(--text-muted)':'var(--text)'}}>
                  {menuDef.label}
                </span>
              </div>
              {NON_HIDEABLE.includes(id) ? (
                <span style={{fontSize:10,color:'var(--text-sub)',padding:'4px 8px',background:'var(--bg-input)',borderRadius:12,fontWeight:600}}>Wajib</span>
              ) : (
                <button style={{
                  background:isHidden?'var(--bg-input)':'var(--primary)',
                  color:isHidden?'var(--text-sub)':'#111',
                  border:'none',borderRadius:12,padding:'6px 12px',cursor:'pointer',fontSize:11,fontWeight:700,
                  display:'flex',alignItems:'center',gap:4
                }} onClick={()=>toggleHidden(id)}>
                  {isHidden ? <><EyeOff size={13} /> Sembunyi</> : <><Eye size={13} /> Tampil</>}
                </button>
              )}
            </div>
          );
        })}
      </div>

      {/* DOMPET UNTUK SALDO REAL */}
      {wallets.length > 0 && (
        <div style={s.section}>
          <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',gap:8,marginBottom:6}}>
            <div style={{...s.secTitle, marginBottom:0, display:'flex', alignItems:'center', gap:6}}>
              <Wallet size={16} /> Dompet Masuk Saldo Real
            </div>
            <button
              type="button"
              onClick={() => updatePrefs({ saldoWallets: null })}
              style={{
                fontSize:11, fontWeight:700, padding:'4px 10px', borderRadius:10, cursor:'pointer',
                border:'1px solid var(--border)',
                background: saldoWallets === null ? 'var(--primary)' : 'var(--bg-card)',
                color: saldoWallets === null ? '#111' : 'var(--text-sub)'
              }}
            >
              Semua Dompet
            </button>
          </div>
          <div style={{fontSize:12,color:'var(--text-sub)',marginBottom:12}}>
            Pilih dompet mana saja yang dihitung ke dalam total catatan di menu <strong>Saldo</strong>.
            {' '}({Array.isArray(saldoWallets) ? `${wallets.filter(w=>saldoWallets.includes(w.id)).length}/${wallets.length} dipilih` : 'Semua dompet aktif'})
          </div>
          <div style={s.dropGrid}>
            {wallets.map(w => {
              const selected = !Array.isArray(saldoWallets) || saldoWallets.includes(w.id);
              return (
                <button
                  key={`saldo-${w.id}`}
                  type="button"
                  onClick={() => toggleWalletPref(w.id, 'saldoWallets')}
                  style={{
                    ...s.catChip,
                    background: selected ? 'var(--primary-light)' : 'var(--bg-card)',
                    color: selected ? 'var(--text)' : 'var(--text-muted)',
                    border: `1.5px solid ${selected ? 'var(--primary)' : 'var(--border)'}`,
                  }}
                >
                  {selected && <Check size={13} style={{marginRight:4}} />}
                  {w.is_shared && <Users size={12} style={{marginRight:4, opacity:0.8}} />}
                  {cleanWalletLabel(w)}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* KATEGORI & DOMPET TABUNGAN */}
      <div style={s.section}>
        <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',gap:8,marginBottom:6}}>
          <div style={{...s.secTitle, marginBottom:0, display:'flex', alignItems:'center', gap:6}}>
            <Landmark size={16} /> Pengaturan Tabungan
          </div>
          {wallets.length > 0 && (
            <button
              type="button"
              onClick={() => updatePrefs({ tabWallets: null })}
              style={{
                fontSize:11, fontWeight:700, padding:'4px 10px', borderRadius:10, cursor:'pointer',
                border:'1px solid var(--border)',
                background: tabWallets === null ? 'var(--primary)' : 'var(--bg-card)',
                color: tabWallets === null ? '#111' : 'var(--text-sub)'
              }}
            >
              Semua Dompet
            </button>
          )}
        </div>
        <div style={{fontSize:12,color:'var(--text-sub)',marginBottom:14}}>
          Pilih dompet dan kategori yang dihitung sebagai transaksi masuk/keluar tabungan.
        </div>

        {wallets.length > 0 && (
          <div style={{marginBottom:16}}>
            <div style={s.tabLabel}>
              <Wallet size={14} color="var(--primary)" /> Dompet Masuk Tabungan
              <span style={{fontSize:11,fontWeight:400,color:'var(--text-sub)',marginLeft:8}}>
                ({Array.isArray(tabWallets) ? `${wallets.filter(w=>tabWallets.includes(w.id)).length}/${wallets.length} dipilih` : 'Semua dompet'})
              </span>
            </div>
            <div style={s.dropGrid}>
              {wallets.map(w => {
                const selected = !Array.isArray(tabWallets) || tabWallets.includes(w.id);
                return (
                  <button
                    key={`tabw-${w.id}`}
                    type="button"
                    onClick={() => toggleWalletPref(w.id, 'tabWallets')}
                    style={{
                      ...s.catChip,
                      background: selected ? 'var(--primary-light)' : 'var(--bg-card)',
                      color: selected ? 'var(--text)' : 'var(--text-muted)',
                      border: `1.5px solid ${selected ? 'var(--primary)' : 'var(--border)'}`,
                    }}
                  >
                    {selected && <Check size={13} style={{marginRight:4}} />}
                    {w.is_shared && <Users size={12} style={{marginRight:4, opacity:0.8}} />}
                    {cleanWalletLabel(w)}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {allCategories.length === 0 && (
          <div style={{textAlign:'center',color:'var(--text-muted)',fontSize:13,padding:16,background:'var(--bg-card)',borderRadius:12}}>
            Belum ada kategori. Tambahkan di menu Kategori dulu.
          </div>
        )}

        {/* TABUNGAN MASUK */}
        {(uniqueInc.length > 0 || uniqueExp.length > 0) && (
          <>
            <div style={s.tabLabel}>
              <ArrowDownLeft size={14} color="#22c55e" /> Tabungan Masuk
              <span style={{fontSize:11,fontWeight:400,color:'var(--text-sub)',marginLeft:8}}>
                ({tabInCats.length} dipilih)
              </span>
            </div>
            <div style={s.dropGrid}>
              {[...uniqueInc, ...uniqueExp].map(cat => {
                const selected = tabInCats.includes(cat.name);
                return (
                  <button key={`in-${cat.name}`}
                    style={{...s.catChip, background:selected?'rgba(34,197,94,0.15)':'var(--bg-card)', color:selected?'#15803d':'var(--text)',
                      border:`1.5px solid ${selected?'#22c55e':'var(--border)'}`}}
                    onClick={() => toggleTabCat(cat.name,'tabInCats')}>
                    {selected && <Check size={13} style={{marginRight:4}} />}
                    {cat.name}
                  </button>
                );
              })}
            </div>

            {/* TABUNGAN KELUAR */}
            <div style={{...s.tabLabel,marginTop:16}}>
              <ArrowUpRight size={14} color="#ef4444" /> Tabungan Keluar
              <span style={{fontSize:11,fontWeight:400,color:'var(--text-sub)',marginLeft:8}}>
                ({tabOutCats.length} dipilih)
              </span>
            </div>
            <div style={s.dropGrid}>
              {[...uniqueInc, ...uniqueExp].map(cat => {
                const selected = tabOutCats.includes(cat.name);
                return (
                  <button key={`out-${cat.name}`}
                    style={{...s.catChip, background:selected?'rgba(239,68,68,0.15)':'var(--bg-card)', color:selected?'#b91c1c':'var(--text)',
                      border:`1.5px solid ${selected?'#ef4444':'var(--border)'}`}}
                    onClick={() => toggleTabCat(cat.name,'tabOutCats')}>
                    {selected && <Check size={13} style={{marginRight:4}} />}
                    {cat.name}
                  </button>
                );
              })}
            </div>
          </>
        )}
      </div>

      {/* KEAMANAN / PIN LOGIN */}
      <div style={s.section}>
        <div style={s.secTitle}>
          <Lock size={16} /> Keamanan & PIN Login
        </div>
        <div style={{fontSize:12,color:'var(--text-sub)',marginBottom:14}}>
          Gunakan PIN 6-digit untuk masuk ke aplikasi dengan cepat di perangkat ini.
        </div>

        <div style={{display:'flex', alignItems:'center', justifyContent:'space-between', padding:'14px 16px', background:'var(--bg-card)', borderRadius:16, border:'1px solid var(--border)'}}>
          <div style={{display:'flex', alignItems:'center', gap:10}}>
            {hasPinSet ? <ShieldCheck size={24} color="#22c55e" /> : <ShieldAlert size={24} color="var(--text-muted)" />}
            <div>
              <div style={{fontSize:13, fontWeight:700, color: hasPinSet ? '#166534' : 'var(--text)'}}>
                {hasPinSet ? 'PIN Login Aktif' : 'PIN Belum Diatur'}
              </div>
              <div style={{fontSize:11, color:'var(--text-sub)', marginTop:2}}>
                {hasPinSet ? 'Login cepat dengan PIN aktif' : 'Atur PIN Anda sekarang'}
              </div>
            </div>
          </div>

          <div style={{display:'flex', gap:8}}>
            {hasPinSet && (
              <button 
                style={{background:'#fee2e2', color:'#ef4444', border:'none', borderRadius:10, padding:'7px 12px', cursor:'pointer', fontSize:12, fontWeight:600, display:'flex', alignItems:'center', gap:4}}
                onClick={deletePin}
                disabled={saving}
              >
                <Trash2 size={13} /> Hapus
              </button>
            )}
            <button 
              style={{background:hasPinSet?'var(--bg-input)':'var(--primary)', color:hasPinSet?'var(--text)':'#111', border:'1px solid var(--border)', borderRadius:10, padding:'7px 14px', cursor:'pointer', fontSize:12, fontWeight:700, display:'flex', alignItems:'center', gap:4}}
              onClick={openPinSetup}
              disabled={saving}
            >
              <KeyRound size={13} /> {hasPinSet ? 'Ubah PIN' : 'Atur PIN'}
            </button>
          </div>
        </div>
      </div>

      {/* PIN SETUP MODAL OVERLAY */}
      {showPinModal && (
        <div style={ms.overlay}>
          <div style={ms.modal}>
            <div style={{textAlign:'right'}}>
              <button style={ms.closeBtn} onClick={() => setShowPinModal(false)}>✕</button>
            </div>
            
            <h4 style={{fontSize:16, fontWeight:700, textAlign:'center', marginBottom:4}}>
              {modalStep === 1 ? 'Atur PIN 6-Digit Baru' : 'Konfirmasi PIN Anda'}
            </h4>
            <p style={{fontSize:12, color:'#9ca3af', textAlign:'center', marginBottom:16}}>
              {modalStep === 1 ? 'Masukkan 6 digit angka untuk PIN Anda' : 'Masukkan kembali PIN yang Anda buat'}
            </p>

            {modalErr && <div style={{...s.err, textAlign:'center', padding:'6px 10px', fontSize:12, borderRadius:6}}>{modalErr}</div>}

            <div className="pin-dots" style={{justifyContent:'center', margin:'16px 0'}}>
              {[0, 1, 2, 3, 4, 5].map((idx) => (
                <div 
                  key={idx} 
                  className={`pin-dot ${idx < modalDigits.length ? 'active' : ''}`}
                />
              ))}
            </div>

            <div className="pin-pad-container" style={{maxWidth:240}}>
              <div className="pin-grid" style={{gap:10}}>
                {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((num) => (
                  <button 
                    key={num} 
                    className="pin-btn" 
                    style={{width:50, height:50, fontSize:'1.2rem'}}
                    onClick={() => handleModalKey(num)}
                  >
                    {num}
                  </button>
                ))}
                <button 
                  className="pin-btn action" 
                  style={{width:50, height:50}}
                  onClick={() => setModalDigits([])}
                >
                  C
                </button>
                <button 
                  className="pin-btn" 
                  style={{width:50, height:50, fontSize:'1.2rem'}}
                  onClick={() => handleModalKey(0)}
                >
                  0
                </button>
                <button 
                  className="pin-btn action" 
                  style={{width:50, height:50}}
                  onClick={() => setModalDigits(modalDigits.slice(0, -1))}
                >
                  ⌫
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const ms = {
  overlay: { position:'fixed', top:0, left:0, right:0, bottom:0, background:'rgba(0,0,0,.6)', display:'flex', alignItems:'center', justifyContent:'center', zIndex:9999, padding:16 },
  modal: { background:'var(--bg-app)', color:'var(--text)', padding:20, borderRadius:16, width:'100%', maxWidth:320, boxShadow:'var(--shadow-app)' },
  closeBtn: { background:'none', border:'none', color:'var(--text-muted)', fontSize:16, cursor:'pointer' }
};

const s = {
  section:  {background:'#f8f9fa',borderRadius:12,padding:14,marginBottom:14},
  secTitle: {fontWeight:700,fontSize:14,marginBottom:10,color:'#1f2937'},
  menuRow:  {display:'flex',alignItems:'center',padding:'10px 12px',borderRadius:9,marginBottom:6,
             boxShadow:'0 1px 3px rgba(0,0,0,.06)',userSelect:'none'},
  tabLabel: {fontSize:13,fontWeight:700,color:'#374151',marginBottom:8},
  dropGrid: {display:'flex',flexWrap:'wrap',gap:8,marginBottom:4},
  catChip:  {fontSize:12,fontWeight:600,padding:'6px 12px',borderRadius:20,cursor:'pointer',
             transition:'all .15s',display:'flex',alignItems:'center'},
};
