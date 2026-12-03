import { swalConfirm } from '../swal.js';
import React, { useState } from 'react';
import { apiFetch, fRp, MONTHS, NOW } from '../api';
import { 
  Search, 
  ChevronLeft, 
  ChevronRight, 
  ArrowDownLeft, 
  ArrowUpRight, 
  Scale, 
  Copy, 
  Edit3, 
  Trash2, 
  X,
  Loader2,
  Inbox,
  UserCheck,
  Paperclip
} from 'lucide-react';

function formatUpdateTime(ts) {
  if (!ts) return '';
  const d = new Date(ts);
  if (isNaN(d.getTime())) return '';
  return d.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function Riwayat({ data, token, wallet, canEdit = true, onRefresh, onEdit, onDuplicate }) {
  const allowEdit = canEdit && wallet?.access_role !== 'view';
  const [month,    setMonth]    = useState(NOW.getMonth());
  const [year,     setYear]     = useState(NOW.getFullYear());
  const [search,   setSearch]   = useState('');
  const [deleting, setDeleting] = useState(null);

  const changeMonth = d => {
    let m = month + d, y = year;
    if (m > 11) { m = 0; y++; }
    if (m < 0)  { m = 11; y--; }
    setMonth(m); setYear(y);
    setSearch('');
  };

  const isSearching = Boolean(search.trim());

  const txsInMonth = data.transactions
    .filter(t => {
      const d = new Date(t.date);
      return d.getMonth()===month && d.getFullYear()===year;
    })
    .sort((a,b) => new Date(b.date)-new Date(a.date));

  const allTxs = [...data.transactions].sort((a,b) => new Date(b.date)-new Date(a.date));

  const filtered = !isSearching
    ? txsInMonth
    : allTxs.filter(t => {
        const q = search.toLowerCase();
        return [t.sub_category_name, t.category_name, t.remark, t.date, String(t.amount), t.updated_by_name, t.created_by_name]
          .some(v => (v||'').toLowerCase().includes(q));
      });

  const deleteTx = async (id) => {
    const r = await swalConfirm('Hapus transaksi ini?');
    if (!r.isConfirmed) return;
    setDeleting(id);
    try {
      await apiFetch(`/transactions/${id}`, { method: 'DELETE' }, token);
      onRefresh();
    } catch(e) { alert('Gagal hapus: ' + e.message); }
    finally { setDeleting(null); }
  };

  /* ── Hitung total bulan ini / hasil filter ── */
  const totInc = filtered.filter(t=>t.type==='income').reduce((s,t)=>s+Number(t.amount),0);
  const totExp = filtered.filter(t=>t.type!=='income').reduce((s,t)=>s+Number(t.amount),0);

  return (
    <div>
      {/* SEARCH (DI PALING ATAS) */}
      <div style={s.searchWrap}>
        <span style={s.searchIcon}><Search size={17} color="var(--text-sub)" /></span>
        <input style={s.searchInput} type="text" placeholder="Cari transaksi, kategori, keterangan..."
          value={search} onChange={e=>setSearch(e.target.value)} autoComplete="off"/>
        {search && (
          <button style={s.clearBtn} onClick={()=>setSearch('')}>
            <X size={16} />
          </button>
        )}
      </div>
      {search && (
        <div style={{fontSize:12,color:'var(--text-muted)',marginBottom:10,marginTop:-4}}>
          Ditemukan {filtered.length} dari {data.transactions.length} total transaksi
        </div>
      )}

      {/* MONTH NAV */}
      <div style={s.nav}>
        <button style={s.arrow} onClick={()=>changeMonth(-1)}>
          <ChevronLeft size={18} />
        </button>
        <div style={{textAlign:'center'}}>
          <div style={{fontSize:18,fontWeight:800,color:'var(--text)',letterSpacing:'-0.3px'}}>
            {MONTHS[month]}
          </div>
          <div style={{fontSize:12,color:'var(--text-sub)',marginTop:2}}>{year}</div>
        </div>
        <button style={s.arrow} onClick={()=>changeMonth(1)}>
          <ChevronRight size={18} />
        </button>
      </div>

      {/* SUMMARY STRIP */}
      <div style={s.strip}>
        <div style={s.stripItem}>
          <span style={{fontSize:11,color:'var(--text-sub)',display:'flex',alignItems:'center',justifyContent:'center',gap:4,marginBottom:2}}>
            <ArrowDownLeft size={13} color="#22c55e" /> Pemasukan
          </span>
          <strong style={{fontSize:13,color:'#22c55e'}}>{fRp(totInc)}</strong>
        </div>
        <div style={{width:1,background:'var(--border)'}}/>
        <div style={s.stripItem}>
          <span style={{fontSize:11,color:'var(--text-sub)',display:'flex',alignItems:'center',justifyContent:'center',gap:4,marginBottom:2}}>
            <ArrowUpRight size={13} color="#ef4444" /> Pengeluaran
          </span>
          <strong style={{fontSize:13,color:'#ef4444'}}>{fRp(totExp)}</strong>
        </div>
        <div style={{width:1,background:'var(--border)'}}/>
        <div style={s.stripItem}>
          <span style={{fontSize:11,color:'var(--text-sub)',display:'flex',alignItems:'center',justifyContent:'center',gap:4,marginBottom:2}}>
            <Scale size={13} color={(totInc-totExp)>=0?'#22c55e':'#ef4444'} /> Selisih
          </span>
          <strong style={{fontSize:13,color:(totInc-totExp)>=0?'#22c55e':'#ef4444'}}>{fRp(totInc-totExp)}</strong>
        </div>
      </div>

      {!filtered.length && (
        <div style={s.empty}>
          <Inbox size={32} style={{margin:'0 auto 8px',opacity:0.4}} />
          <div>{search ? 'Tidak ada transaksi yang cocok di seluruh data.' : `Belum ada transaksi di ${MONTHS[month]} ${year}`}</div>
        </div>
      )}

      {filtered.map(t => {
        const display = t.sub_category_name || t.remark || t.category_name;
        const isInc   = t.type === 'income';
        const accentColor = isInc ? '#22c55e' : '#ef4444';
        const dotBg       = isInc ? 'rgba(34,197,94,0.12)' : 'rgba(239,68,68,0.12)';
        const catColor    = t.category_color || data.categories?.find(c => c.id === t.category_id)?.color || null;
        /* Format tanggal */
        const dateObj = new Date(t.date);
        const day     = dateObj.getDate();
        const mon     = MONTHS[dateObj.getMonth()].slice(0,3);
        const updaterName = t.updated_by_name || t.created_by_name;
        const wasEdited = Boolean(
          t.updated_at && t.created_at &&
          (new Date(t.updated_at).getTime() - new Date(t.created_at).getTime() > 2000)
        );
        const timeStr = formatUpdateTime(t.updated_at || t.created_at);
        return (
          <div key={t.id} style={{...s.txItem, borderLeft: catColor ? `4px solid ${catColor}` : '1px solid var(--border)'}}>
            {/* DATE BADGE */}
            <div style={{...s.dateBadge, background: dotBg, color: accentColor}}>
              <span style={{fontSize:18,fontWeight:900,lineHeight:1}}>{day}</span>
              <span style={{fontSize:10,fontWeight:700,textTransform:'uppercase',letterSpacing:'0.5px'}}>{mon}</span>
            </div>

            {/* INFO */}
            <div style={{flex:1,minWidth:0}}>
              <div style={{fontSize:14,fontWeight:700,color:'var(--text)',whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}}>
                {display}
              </div>
              <div style={{display:'flex',alignItems:'center',flexWrap:'wrap',gap:6,marginTop:4}}>
                {t.category_name && (
                  <span style={{
                    display:'inline-flex', alignItems:'center', gap:5,
                    padding:'2px 8px', borderRadius:8, fontSize:10, fontWeight:700,
                    background: catColor ? `${catColor}1F` : 'var(--bg-section)',
                    color: catColor || 'var(--text-sub)',
                    border: catColor ? `1px solid ${catColor}45` : '1px solid var(--border)',
                    whiteSpace:'nowrap'
                  }}>
                    {catColor && <span style={{width:7,height:7,borderRadius:'50%',background:catColor,flexShrink:0}} />}
                    {t.category_name}
                  </span>
                )}
                {t.remark && t.remark!==display && (
                  <span style={{fontSize:11,color:'var(--text-sub)',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>
                    {t.remark}
                  </span>
                )}
              </div>
              {(updaterName || t.file_path) && (
                <div style={{display:'flex',alignItems:'center',flexWrap:'wrap',gap:8,marginTop:4}}>
                  {updaterName && (
                    <span style={{fontSize:10,color:'var(--text-muted)',display:'inline-flex',alignItems:'center',gap:3}}>
                      <UserCheck size={11} />
                      {wasEdited ? `Diupdate: ${updaterName}` : `Oleh: ${updaterName}`}
                      {timeStr ? ` · ${timeStr}` : ''}
                    </span>
                  )}
                  {t.file_path && (
                    <a
                      href={t.file_path}
                      target="_blank"
                      rel="noreferrer"
                      style={{fontSize:10,color:'var(--primary)',fontWeight:700,display:'inline-flex',alignItems:'center',gap:3,textDecoration:'none'}}
                      title={t.file_name || 'Lihat Lampiran'}
                    >
                      <Paperclip size={11} /> Lampiran
                    </a>
                  )}
                </div>
              )}
            </div>

            {/* AMOUNT + ACTIONS */}
            <div style={s.txRight}>
              <span style={{fontWeight:800,fontSize:14,color:accentColor,whiteSpace:'nowrap'}}>
                {isInc?'+':'−'} {fRp(t.amount)}
              </span>
              {allowEdit && (
                <div style={{display:'flex',gap:6,marginTop:4}}>
                  <button style={s.dupBtn} onClick={()=>onDuplicate(t)} title="Salin / Buat Transaksi Serupa">
                    <Copy size={13} />
                  </button>
                  <button style={s.editBtn} onClick={()=>onEdit(t)} title="Edit Transaksi">
                    <Edit3 size={13} />
                  </button>
                  <button style={s.delBtn}  onClick={()=>deleteTx(t.id)} disabled={deleting===t.id} title="Hapus Transaksi">
                    {deleting===t.id ? <Loader2 size={13} className="animate-spin" /> : <Trash2 size={13} />}
                  </button>
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

const s = {
  nav:         {display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:14,padding:'12px 18px',background:'var(--bg-section)',borderRadius:18,border:'1px solid var(--border)'},
  arrow:       {width:38,height:38,border:'1.5px solid var(--border)',background:'var(--bg-card)',borderRadius:12,display:'flex',alignItems:'center',justifyContent:'center',color:'var(--text)',cursor:'pointer'},
  strip:       {display:'flex',background:'var(--bg-card)',borderRadius:16,border:'1px solid var(--border)',marginBottom:14,overflow:'hidden'},
  stripItem:   {flex:1,padding:'12px 10px',textAlign:'center'},
  searchWrap:  {position:'relative',marginBottom:12},
  searchIcon:  {position:'absolute',left:14,top:'50%',transform:'translateY(-50%)',pointerEvents:'none',display:'flex',alignItems:'center'},
  searchInput: {width:'100%',padding:'12px 40px 12px 42px',border:'1.5px solid var(--border)',borderRadius:14,fontSize:14,background:'var(--bg-card)',outline:'none',color:'var(--text)',boxSizing:'border-box'},
  clearBtn:    {position:'absolute',right:12,top:'50%',transform:'translateY(-50%)',background:'none',border:'none',color:'var(--text-muted)',cursor:'pointer',display:'flex',alignItems:'center',justifyContent:'center',padding:4},
  txItem:      {background:'var(--bg-card)',padding:'12px 14px',borderRadius:16,marginBottom:8,display:'flex',alignItems:'center',gap:12,boxShadow:'0 1px 4px rgba(0,0,0,.04)',border:'1px solid var(--border)'},
  dateBadge:   {width:46,minWidth:46,height:52,borderRadius:12,display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',gap:2},
  txRight:     {display:'flex',flexDirection:'column',alignItems:'flex-end',gap:2,marginLeft:4},
  dupBtn:      {background:'var(--bg-section)',color:'var(--text)',padding:'5px 8px',borderRadius:8,border:'1px solid var(--border)',cursor:'pointer',display:'flex',alignItems:'center',justifyContent:'center'},
  editBtn:     {background:'var(--bg-section)',color:'var(--text)',padding:'5px 8px',borderRadius:8,border:'1px solid var(--border)',cursor:'pointer',display:'flex',alignItems:'center',justifyContent:'center'},
  delBtn:      {background:'#fee2e2',color:'#dc2626',padding:'5px 8px',borderRadius:8,border:'none',cursor:'pointer',display:'flex',alignItems:'center',justifyContent:'center'},
  empty:       {textAlign:'center',padding:'40px 20px',color:'var(--text-muted)',fontSize:13},
};
