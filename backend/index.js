require('dotenv').config();
const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { Pool } = require('pg');

const app = express();
const pool = new Pool({
  host: process.env.DB_HOST || 'db',
  port: process.env.DB_PORT || 5432,
  database: process.env.DB_NAME || 'catatan',
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || 'postgres',
});

const JWT_SECRET = process.env.JWT_SECRET || 'catatan-secret-ganti-ini';
const UPLOAD_DIR = process.env.UPLOAD_DIR || '/uploads';

if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });

app.use(cors());
app.use(express.json());
app.use('/uploads', express.static(UPLOAD_DIR));

// ─── MULTER ───────────────────────────────────
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) => cb(null, Date.now() + '-' + Math.round(Math.random() * 1e6) + path.extname(file.originalname))
});
const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const ok = ['image/jpeg', 'image/png', 'image/jpg', 'application/pdf'];
    ok.includes(file.mimetype) ? cb(null, true) : cb(new Error('Format tidak didukung'));
  }
});

// ─── AUTH MIDDLEWARE ──────────────────────────
function auth(req, res, next) {
  const h = req.headers.authorization;
  if (!h) return res.status(401).json({ error: 'No token' });
  try { req.user = jwt.verify(h.split(' ')[1], JWT_SECRET); next(); }
  catch { res.status(401).json({ error: 'Invalid token' }); }
}
function adminOnly(req, res, next) {
  if (!req.user?.isAdmin) return res.status(403).json({ error: 'Admin only' });
  next();
}

// ─── WALLET ACCESS HELPER ─────────────────────
async function getWalletAccess(walletId, userId) {
  if (!walletId || !userId) return null;
  const r = await pool.query(`
    SELECT w.*,
      CASE
        WHEN w.user_id = $2 AND COALESCE(w.is_shared, FALSE) = FALSE THEN 'owner'
        ELSE wa.role
      END AS access_role
    FROM wallets w
    LEFT JOIN wallet_access wa ON wa.wallet_id = w.id AND wa.user_id = $2
    WHERE w.id = $1
      AND ((w.user_id = $2 AND COALESCE(w.is_shared, FALSE) = FALSE) OR wa.user_id = $2)
  `, [walletId, userId]);
  return r.rows[0] || null;
}
function canEditWalletContent(access) {
  return Boolean(access && (access.access_role === 'owner' || access.access_role === 'edit'));
}

// ─── LOGIN ────────────────────────────────────
app.post('/api/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    const r = await pool.query('SELECT * FROM users WHERE username=$1', [username.toLowerCase()]);
    const u = r.rows[0];
    if (!u || !await bcrypt.compare(password, u.password_hash))
      return res.status(401).json({ error: 'Username atau password salah' });
    const token = jwt.sign(
      { id: u.id, username: u.username, displayName: u.display_name, isAdmin: u.is_admin },
      JWT_SECRET, { expiresIn: '30d' }
    );
    res.json({ token, displayName: u.display_name, isAdmin: u.is_admin });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ─── ADMIN: USERS ─────────────────────────────
app.get('/api/admin/users', auth, adminOnly, async (req, res) => {
  try {
    const r = await pool.query(`
      SELECT u.id, u.username, u.display_name, u.is_admin, u.created_at,
        (SELECT COUNT(*) FROM wallets w LEFT JOIN wallet_access wa ON wa.wallet_id=w.id AND wa.user_id=u.id
         WHERE (w.user_id=u.id AND COALESCE(w.is_shared,FALSE)=FALSE) OR wa.user_id=u.id) AS wallet_count,
        (SELECT COUNT(*) FROM transactions t JOIN wallets w ON w.id=t.wallet_id LEFT JOIN wallet_access wa ON wa.wallet_id=w.id AND wa.user_id=u.id
         WHERE (w.user_id=u.id AND COALESCE(w.is_shared,FALSE)=FALSE) OR wa.user_id=u.id) AS tx_count
      FROM users u ORDER BY u.created_at
    `);
    res.json(r.rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/admin/users', auth, adminOnly, async (req, res) => {
  try {
    const { username, password, display_name, is_admin } = req.body;
    if (!username || !password || !display_name)
      return res.status(400).json({ error: 'Username, password, dan nama wajib diisi' });
    const hash = await bcrypt.hash(password, 10);
    const r = await pool.query(
      'INSERT INTO users (username,password_hash,display_name,is_admin) VALUES ($1,$2,$3,$4) RETURNING id,username,display_name,is_admin',
      [username.toLowerCase(), hash, display_name, is_admin || false]
    );
    res.json(r.rows[0]);
  } catch (e) {
    if (e.code === '23505') return res.status(400).json({ error: 'Username sudah dipakai' });
    res.status(500).json({ error: e.message });
  }
});

app.put('/api/admin/users/:id', auth, adminOnly, async (req, res) => {
  try {
    const { password, display_name, is_admin } = req.body;
    const sets = []; const params = []; let i = 1;
    if (password) { sets.push(`password_hash=$${i++}`); params.push(await bcrypt.hash(password, 10)); }
    if (display_name) { sets.push(`display_name=$${i++}`); params.push(display_name); }
    if (is_admin !== undefined) { sets.push(`is_admin=$${i++}`); params.push(is_admin); }
    if (!sets.length) return res.status(400).json({ error: 'Tidak ada yang diupdate' });
    params.push(req.params.id);
    const r = await pool.query(`UPDATE users SET ${sets.join(',')} WHERE id=$${i} RETURNING id,username,display_name,is_admin`, params);
    res.json(r.rows[0]);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.delete('/api/admin/users/:id', auth, adminOnly, async (req, res) => {
  try {
    if (String(req.params.id) === String(req.user.id))
      return res.status(400).json({ error: 'Tidak bisa hapus akun sendiri' });
    await pool.query('DELETE FROM users WHERE id=$1', [req.params.id]);
    res.json({ success: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/admin/users/:id/data', auth, adminOnly, async (req, res) => {
  try {
    const wallets = await pool.query(`
      SELECT w.*,
        CASE WHEN w.user_id=$1 AND COALESCE(w.is_shared,FALSE)=FALSE THEN 'owner' ELSE wa.role END AS access_role
      FROM wallets w
      LEFT JOIN wallet_access wa ON wa.wallet_id=w.id AND wa.user_id=$1
      WHERE (w.user_id=$1 AND COALESCE(w.is_shared,FALSE)=FALSE) OR wa.user_id=$1
      ORDER BY COALESCE(wa.sort_order, w.sort_order), w.id
    `, [req.params.id]);
    const txs = await pool.query(`
      SELECT t.*, c.name AS category_name, c.type AS category_type,
             sc.name AS sub_category_name, w.label AS wallet_label,
             cu.display_name AS created_by_name, uu.display_name AS updated_by_name
      FROM transactions t
      LEFT JOIN categories c ON c.id=t.category_id
      LEFT JOIN sub_categories sc ON sc.id=t.sub_category_id
      LEFT JOIN users cu ON cu.id=t.created_by
      LEFT JOIN users uu ON uu.id=t.updated_by
      JOIN wallets w ON w.id=t.wallet_id
      LEFT JOIN wallet_access wa ON wa.wallet_id=w.id AND wa.user_id=$1
      WHERE (w.user_id=$1 AND COALESCE(w.is_shared,FALSE)=FALSE) OR wa.user_id=$1
      ORDER BY t.date DESC LIMIT 500
    `, [req.params.id]);
    const realBalance = await pool.query(
      'SELECT * FROM real_balance_items WHERE user_id=$1 ORDER BY sort_order, id',
      [req.params.id]
    );
    let prefsRow = await pool.query('SELECT * FROM user_preferences WHERE user_id=$1', [req.params.id]);
    const prefs = prefsRow.rows.length ? {
      tabInCats: JSON.parse(prefsRow.rows[0].tab_in_cats),
      tabOutCats: JSON.parse(prefsRow.rows[0].tab_out_cats),
      saldoWallets: prefsRow.rows[0].saldo_wallets ? JSON.parse(prefsRow.rows[0].saldo_wallets) : null,
      tabWallets: prefsRow.rows[0].tab_wallets ? JSON.parse(prefsRow.rows[0].tab_wallets) : null,
    } : { tabInCats: [], tabOutCats: [], saldoWallets: null, tabWallets: null };
    res.json({ wallets: wallets.rows, transactions: txs.rows, realBalance: realBalance.rows, prefs });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ─── ADMIN: ALL WALLETS (UNIFIED PERSONAL & SHARED) ───
const adminWalletSelect = `
  SELECT w.*,
    u.username AS owner_username,
    u.display_name AS owner_name,
    (SELECT COUNT(*)::int FROM transactions t WHERE t.wallet_id = w.id) AS tx_count,
    COALESCE(
      (SELECT json_agg(json_build_object(
        'user_id', mu.id,
        'username', mu.username,
        'display_name', mu.display_name,
        'role', wa.role
      ) ORDER BY mu.display_name)
      FROM wallet_access wa JOIN users mu ON mu.id = wa.user_id
      WHERE wa.wallet_id = w.id),
      '[]'
    ) AS members
  FROM wallets w
  LEFT JOIN users u ON u.id = w.user_id
`;

app.get('/api/admin/wallets', auth, adminOnly, async (req, res) => {
  try {
    const r = await pool.query(`${adminWalletSelect} ORDER BY COALESCE(w.is_shared, FALSE) DESC, w.id ASC`);
    res.json(r.rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/admin/wallets', auth, adminOnly, async (req, res) => {
  const client = await pool.connect();
  try {
    const { name, label, initial_balance, is_shared, owner_id, members } = req.body;
    if (!label || !label.trim()) return res.status(400).json({ error: 'Nama dompet wajib diisi' });
    const shared = Boolean(is_shared);
    if (!shared && !owner_id) return res.status(400).json({ error: 'Pemilik dompet pribadi wajib dipilih' });
    const slug = (name && name.trim())
      ? name.trim().toLowerCase().replace(/\s+/g, '-')
      : label.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'dompet';

    await client.query('BEGIN');
    const wRes = await client.query(
      'INSERT INTO wallets (user_id, name, label, sort_order, initial_balance, is_shared) VALUES ($1, $2, $3, 0, $4, $5) RETURNING *',
      [shared ? null : Number(owner_id), slug, label.trim(), Number(initial_balance || 0), shared]
    );
    const wallet = wRes.rows[0];
    if (shared) {
      await syncWalletMembers(client, wallet.id, members);
    }
    await client.query('COMMIT');

    const full = await pool.query(`${adminWalletSelect} WHERE w.id = $1`, [wallet.id]);
    res.json(full.rows[0]);
  } catch (e) {
    await client.query('ROLLBACK').catch(() => { });
    res.status(500).json({ error: e.message });
  } finally {
    client.release();
  }
});

app.put('/api/admin/wallets/:id', auth, adminOnly, async (req, res) => {
  const client = await pool.connect();
  try {
    const { name, label, initial_balance, is_shared, owner_id, members } = req.body;
    if (!label || !label.trim()) return res.status(400).json({ error: 'Nama dompet wajib diisi' });

    await client.query('BEGIN');
    const existing = await client.query('SELECT * FROM wallets WHERE id=$1', [req.params.id]);
    if (!existing.rows.length) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Dompet tidak ditemukan' });
    }
    const cur = existing.rows[0];
    const shared = is_shared !== undefined ? Boolean(is_shared) : Boolean(cur.is_shared);
    const slug = (name && name.trim()) ? name.trim().toLowerCase().replace(/\s+/g, '-') : cur.name;

    if (shared) {
      await client.query(
        'UPDATE wallets SET name=$1, label=$2, initial_balance=$3, is_shared=TRUE, user_id=NULL WHERE id=$4',
        [slug, label.trim(), Number(initial_balance ?? cur.initial_balance ?? 0), req.params.id]
      );
      if (Array.isArray(members)) {
        await syncWalletMembers(client, req.params.id, members);
      } else if (!cur.is_shared && cur.user_id) {
        await syncWalletMembers(client, req.params.id, [{ user_id: cur.user_id, role: 'edit' }]);
      }
    } else {
      const targetOwnerId = owner_id || cur.user_id;
      if (!targetOwnerId) {
        await client.query('ROLLBACK');
        return res.status(400).json({ error: 'Pilih pemilik untuk dompet pribadi' });
      }
      await client.query(
        'UPDATE wallets SET name=$1, label=$2, initial_balance=$3, is_shared=FALSE, user_id=$4 WHERE id=$5',
        [slug, label.trim(), Number(initial_balance ?? cur.initial_balance ?? 0), Number(targetOwnerId), req.params.id]
      );
      await client.query('DELETE FROM wallet_access WHERE wallet_id=$1', [req.params.id]);
    }
    await client.query('COMMIT');

    const full = await pool.query(`${adminWalletSelect} WHERE w.id = $1`, [req.params.id]);
    res.json(full.rows[0]);
  } catch (e) {
    await client.query('ROLLBACK').catch(() => { });
    res.status(500).json({ error: e.message });
  } finally {
    client.release();
  }
});

app.delete('/api/admin/wallets/:id', auth, adminOnly, async (req, res) => {
  try {
    const r = await pool.query('DELETE FROM wallets WHERE id=$1 RETURNING id', [req.params.id]);
    if (!r.rows.length) return res.status(404).json({ error: 'Dompet tidak ditemukan' });
    res.json({ success: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/admin/wallets/:id/data', auth, adminOnly, async (req, res) => {
  try {
    const w = await pool.query('SELECT * FROM wallets WHERE id=$1', [req.params.id]);
    if (!w.rows.length) return res.status(404).json({ error: 'Dompet tidak ditemukan' });
    const txs = await pool.query(`
      SELECT t.*, c.name AS category_name, c.type AS category_type,
             sc.name AS sub_category_name, w.label AS wallet_label,
             cu.display_name AS created_by_name, uu.display_name AS updated_by_name
      FROM transactions t
      LEFT JOIN categories c ON c.id=t.category_id
      LEFT JOIN sub_categories sc ON sc.id=t.sub_category_id
      LEFT JOIN users cu ON cu.id=t.created_by
      LEFT JOIN users uu ON uu.id=t.updated_by
      JOIN wallets w ON w.id=t.wallet_id
      WHERE t.wallet_id=$1
      ORDER BY t.date DESC, t.id DESC LIMIT 500
    `, [req.params.id]);
    res.json({ wallets: w.rows, transactions: txs.rows });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ─── ADMIN: SHARED WALLETS (DOMPET BERSAMA) ───
async function syncWalletMembers(client, walletId, members = []) {
  const validMembers = (Array.isArray(members) ? members : [])
    .filter(m => m && m.user_id && (m.role === 'view' || m.role === 'edit'));
  const userIds = validMembers.map(m => Number(m.user_id));

  if (userIds.length > 0) {
    await client.query(
      'DELETE FROM wallet_access WHERE wallet_id=$1 AND NOT (user_id = ANY($2::int[]))',
      [walletId, userIds]
    );
  } else {
    await client.query('DELETE FROM wallet_access WHERE wallet_id=$1', [walletId]);
  }

  for (const m of validMembers) {
    await client.query(`
      INSERT INTO wallet_access (wallet_id, user_id, role)
      VALUES ($1, $2, $3)
      ON CONFLICT (wallet_id, user_id) DO UPDATE SET role = EXCLUDED.role
    `, [walletId, Number(m.user_id), m.role]);
  }
}

app.get('/api/admin/shared-wallets', auth, adminOnly, async (req, res) => {
  try {
    const r = await pool.query(`
      SELECT w.*,
        (SELECT COUNT(*)::int FROM transactions t WHERE t.wallet_id = w.id) AS tx_count,
        COALESCE(
          (SELECT json_agg(json_build_object(
            'user_id', u.id,
            'username', u.username,
            'display_name', u.display_name,
            'role', wa.role
          ) ORDER BY u.display_name)
          FROM wallet_access wa JOIN users u ON u.id = wa.user_id
          WHERE wa.wallet_id = w.id),
          '[]'
        ) AS members
      FROM wallets w
      WHERE COALESCE(w.is_shared, FALSE) = TRUE
      ORDER BY w.created_at DESC, w.id DESC
    `);
    res.json(r.rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/admin/personal-wallets', auth, adminOnly, async (req, res) => {
  try {
    const r = await pool.query(`
      SELECT w.*, u.username AS owner_username, u.display_name AS owner_name,
        (SELECT COUNT(*)::int FROM transactions t WHERE t.wallet_id = w.id) AS tx_count
      FROM wallets w
      JOIN users u ON u.id = w.user_id
      WHERE COALESCE(w.is_shared, FALSE) = FALSE
      ORDER BY u.display_name, w.sort_order, w.id
    `);
    res.json(r.rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/admin/shared-wallets', auth, adminOnly, async (req, res) => {
  const client = await pool.connect();
  try {
    const { name, label, initial_balance, members } = req.body;
    if (!label || !label.trim()) return res.status(400).json({ error: 'Nama dompet wajib diisi' });
    const slug = (name && name.trim())
      ? name.trim().toLowerCase().replace(/\s+/g, '-')
      : label.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'dompet-bersama';

    await client.query('BEGIN');
    const wRes = await client.query(
      'INSERT INTO wallets (user_id, name, label, sort_order, initial_balance, is_shared) VALUES (NULL, $1, $2, 0, $3, TRUE) RETURNING *',
      [slug, label.trim(), Number(initial_balance || 0)]
    );
    const wallet = wRes.rows[0];
    await syncWalletMembers(client, wallet.id, members);
    await client.query('COMMIT');

    const full = await pool.query(`
      SELECT w.*, 0::int AS tx_count,
        COALESCE(
          (SELECT json_agg(json_build_object('user_id', u.id, 'username', u.username, 'display_name', u.display_name, 'role', wa.role) ORDER BY u.display_name)
           FROM wallet_access wa JOIN users u ON u.id = wa.user_id WHERE wa.wallet_id = w.id),
          '[]'
        ) AS members
      FROM wallets w WHERE w.id = $1
    `, [wallet.id]);
    res.json(full.rows[0]);
  } catch (e) {
    await client.query('ROLLBACK').catch(() => { });
    res.status(500).json({ error: e.message });
  } finally {
    client.release();
  }
});

app.put('/api/admin/shared-wallets/:id', auth, adminOnly, async (req, res) => {
  const client = await pool.connect();
  try {
    const { name, label, initial_balance, members } = req.body;
    if (!label || !label.trim()) return res.status(400).json({ error: 'Nama dompet wajib diisi' });

    await client.query('BEGIN');
    const check = await client.query('SELECT * FROM wallets WHERE id=$1 AND COALESCE(is_shared,FALSE)=TRUE', [req.params.id]);
    if (!check.rows.length) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Dompet bersama tidak ditemukan' });
    }
    const slug = (name && name.trim()) ? name.trim().toLowerCase().replace(/\s+/g, '-') : check.rows[0].name;
    await client.query(
      'UPDATE wallets SET name=$1, label=$2, initial_balance=$3 WHERE id=$4',
      [slug, label.trim(), Number(initial_balance || 0), req.params.id]
    );
    if (Array.isArray(members)) {
      await syncWalletMembers(client, req.params.id, members);
    }
    await client.query('COMMIT');

    const full = await pool.query(`
      SELECT w.*,
        (SELECT COUNT(*)::int FROM transactions t WHERE t.wallet_id = w.id) AS tx_count,
        COALESCE(
          (SELECT json_agg(json_build_object('user_id', u.id, 'username', u.username, 'display_name', u.display_name, 'role', wa.role) ORDER BY u.display_name)
           FROM wallet_access wa JOIN users u ON u.id = wa.user_id WHERE wa.wallet_id = w.id),
          '[]'
        ) AS members
      FROM wallets w WHERE w.id = $1
    `, [req.params.id]);
    res.json(full.rows[0]);
  } catch (e) {
    await client.query('ROLLBACK').catch(() => { });
    res.status(500).json({ error: e.message });
  } finally {
    client.release();
  }
});

app.post('/api/admin/shared-wallets/convert/:walletId', auth, adminOnly, async (req, res) => {
  const client = await pool.connect();
  try {
    const { members } = req.body;
    await client.query('BEGIN');
    const wRes = await client.query('SELECT * FROM wallets WHERE id=$1 AND COALESCE(is_shared,FALSE)=FALSE', [req.params.walletId]);
    if (!wRes.rows.length) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Dompet personal tidak ditemukan' });
    }
    const origOwnerId = wRes.rows[0].user_id;
    await client.query('UPDATE wallets SET is_shared=TRUE, user_id=NULL WHERE id=$1', [req.params.walletId]);
    const list = Array.isArray(members) ? [...members] : [];
    if (origOwnerId && !list.some(m => Number(m.user_id) === Number(origOwnerId))) {
      list.push({ user_id: origOwnerId, role: 'edit' });
    }
    await syncWalletMembers(client, req.params.walletId, list);
    await client.query('COMMIT');

    const full = await pool.query(`
      SELECT w.*,
        (SELECT COUNT(*)::int FROM transactions t WHERE t.wallet_id = w.id) AS tx_count,
        COALESCE(
          (SELECT json_agg(json_build_object('user_id', u.id, 'username', u.username, 'display_name', u.display_name, 'role', wa.role) ORDER BY u.display_name)
           FROM wallet_access wa JOIN users u ON u.id = wa.user_id WHERE wa.wallet_id = w.id),
          '[]'
        ) AS members
      FROM wallets w WHERE w.id = $1
    `, [req.params.walletId]);
    res.json(full.rows[0]);
  } catch (e) {
    await client.query('ROLLBACK').catch(() => { });
    res.status(500).json({ error: e.message });
  } finally {
    client.release();
  }
});

app.delete('/api/admin/shared-wallets/:id', auth, adminOnly, async (req, res) => {
  try {
    const r = await pool.query('DELETE FROM wallets WHERE id=$1 AND COALESCE(is_shared,FALSE)=TRUE RETURNING id', [req.params.id]);
    if (!r.rows.length) return res.status(404).json({ error: 'Dompet bersama tidak ditemukan' });
    res.json({ success: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/admin/shared-wallets/:id/data', auth, adminOnly, async (req, res) => {
  try {
    const w = await pool.query('SELECT * FROM wallets WHERE id=$1 AND COALESCE(is_shared,FALSE)=TRUE', [req.params.id]);
    if (!w.rows.length) return res.status(404).json({ error: 'Dompet bersama tidak ditemukan' });
    const txs = await pool.query(`
      SELECT t.*, c.name AS category_name, c.type AS category_type,
             sc.name AS sub_category_name, w.label AS wallet_label,
             cu.display_name AS created_by_name, uu.display_name AS updated_by_name
      FROM transactions t
      LEFT JOIN categories c ON c.id=t.category_id
      LEFT JOIN sub_categories sc ON sc.id=t.sub_category_id
      LEFT JOIN users cu ON cu.id=t.created_by
      LEFT JOIN users uu ON uu.id=t.updated_by
      JOIN wallets w ON w.id=t.wallet_id
      WHERE t.wallet_id=$1
      ORDER BY t.date DESC, t.id DESC LIMIT 500
    `, [req.params.id]);
    res.json({ wallets: w.rows, transactions: txs.rows });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ─── WALLETS ──────────────────────────────────
app.get('/api/wallets', auth, async (req, res) => {
  try {
    const r = await pool.query(`
      SELECT w.*,
        CASE
          WHEN w.user_id = $1 AND COALESCE(w.is_shared, FALSE) = FALSE THEN 'owner'
          ELSE wa.role
        END AS access_role,
        COALESCE(
          (SELECT json_agg(json_build_object(
            'user_id', u.id,
            'username', u.username,
            'display_name', u.display_name,
            'role', wa2.role
          ) ORDER BY u.display_name)
          FROM wallet_access wa2 JOIN users u ON u.id = wa2.user_id
          WHERE wa2.wallet_id = w.id),
          '[]'
        ) AS members
      FROM wallets w
      LEFT JOIN wallet_access wa ON wa.wallet_id = w.id AND wa.user_id = $1
      WHERE (w.user_id = $1 AND COALESCE(w.is_shared, FALSE) = FALSE)
         OR wa.user_id = $1
      ORDER BY COALESCE(wa.sort_order, w.sort_order), w.id
    `, [req.user.id]);
    res.json(r.rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/wallets', auth, async (req, res) => {
  try {
    const { name, label, initial_balance } = req.body;
    if (!name || !label) return res.status(400).json({ error: 'Nama dan label wajib' });
    const cnt = await pool.query('SELECT COUNT(*) FROM wallets WHERE user_id=$1 AND COALESCE(is_shared,FALSE)=FALSE', [req.user.id]);
    const r = await pool.query(
      'INSERT INTO wallets (user_id,name,label,sort_order,initial_balance,is_shared) VALUES ($1,$2,$3,$4,$5,FALSE) RETURNING *',
      [req.user.id, name, label, parseInt(cnt.rows[0].count), initial_balance || 0]
    );
    res.json({ ...r.rows[0], access_role: 'owner', members: [] });
  } catch (e) { res.status(500).json({ error: e.message }); }
});


// ─── WALLET REORDER ───────────────────────────
app.put('/api/wallets/reorder', auth, async (req, res) => {
  try {
    const { order } = req.body; // array of wallet ids in new order
    for (let i = 0; i < order.length; i++) {
      const access = await getWalletAccess(order[i], req.user.id);
      if (access?.access_role === 'owner') {
        await pool.query('UPDATE wallets SET sort_order=$1 WHERE id=$2 AND user_id=$3', [i, order[i], req.user.id]);
      } else if (access) {
        await pool.query('UPDATE wallet_access SET sort_order=$1 WHERE wallet_id=$2 AND user_id=$3', [i, order[i], req.user.id]);
      }
    }
    res.json({ success: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});
app.put('/api/wallets/:id', auth, async (req, res) => {
  try {
    const { name, label, initial_balance } = req.body;
    const r = await pool.query(
      'UPDATE wallets SET name=$1,label=$2,initial_balance=$3 WHERE id=$4 AND user_id=$5 AND COALESCE(is_shared,FALSE)=FALSE RETURNING *',
      [name, label, initial_balance || 0, req.params.id, req.user.id]
    );
    if (!r.rows.length) return res.status(403).json({ error: 'Hanya pemilik dompet personal yang dapat mengubah info dompet' });
    res.json({ ...r.rows[0], access_role: 'owner' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.delete('/api/wallets/:id', auth, async (req, res) => {
  try {
    const check = await pool.query('SELECT id FROM wallets WHERE id=$1 AND user_id=$2 AND COALESCE(is_shared,FALSE)=FALSE', [req.params.id, req.user.id]);
    if (!check.rows.length) return res.status(403).json({ error: 'Hanya pemilik dompet personal yang dapat menghapus dompet' });
    const cnt = await pool.query(`
      SELECT COUNT(*) FROM wallets w
      LEFT JOIN wallet_access wa ON wa.wallet_id=w.id AND wa.user_id=$1
      WHERE (w.user_id=$1 AND COALESCE(w.is_shared,FALSE)=FALSE) OR wa.user_id=$1
    `, [req.user.id]);
    if (parseInt(cnt.rows[0].count) <= 1)
      return res.status(400).json({ error: 'Minimal harus ada 1 dompet' });
    await pool.query('DELETE FROM wallets WHERE id=$1 AND user_id=$2 AND COALESCE(is_shared,FALSE)=FALSE', [req.params.id, req.user.id]);
    res.json({ success: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ─── CATEGORY COLOR HELPERS ──────────────────
const CATEGORY_COLORS = [
  '#3b82f6', '#ef4444', '#10b981', '#f59e0b', '#8b5cf6',
  '#ec4899', '#06b6d4', '#f97316', '#84cc16', '#6366f1',
  '#14b8a6', '#eab308', '#d946ef', '#0ea5e9', '#e11d48',
  '#22c55e', '#a855f7', '#78716c', '#0284c7', '#b45309'
];

function hslToHex(h, s, l) {
  s /= 100; l /= 100;
  const a = s * Math.min(l, 1 - l);
  const f = n => {
    const k = (n + h / 30) % 12;
    const color = l - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
    return Math.round(255 * color).toString(16).padStart(2, '0');
  };
  return `#${f(0)}${f(8)}${f(4)}`;
}

async function pickUnusedCategoryColor(walletId, excludeCatId = null) {
  const r = await pool.query(
    'SELECT LOWER(color) AS color FROM categories WHERE wallet_id=$1 AND color IS NOT NULL' + (excludeCatId ? ' AND id<>$2' : ''),
    excludeCatId ? [walletId, excludeCatId] : [walletId]
  );
  const used = new Set(r.rows.map(x => x.color));
  for (const c of CATEGORY_COLORS) {
    if (!used.has(c.toLowerCase())) return c.toLowerCase();
  }
  for (let i = 0; i < 360; i++) {
    const hex = hslToHex((i * 137.508) % 360, 70, 50).toLowerCase();
    if (!used.has(hex)) return hex;
  }
  return '#3b82f6';
}

// ─── CATEGORIES ───────────────────────────────
app.get('/api/categories', auth, async (req, res) => {
  try {
    const access = await getWalletAccess(req.query.wallet_id, req.user.id);
    if (!access) return res.status(403).json({ error: 'Forbidden' });
    const r = await pool.query(`
      SELECT c.*, COALESCE(json_agg(json_build_object('id',sc.id,'name',sc.name) ORDER BY sc.name) FILTER (WHERE sc.id IS NOT NULL),'[]') AS sub_categories
      FROM categories c LEFT JOIN sub_categories sc ON sc.category_id=c.id
      WHERE c.wallet_id=$1 GROUP BY c.id ORDER BY c.type,c.name
    `, [req.query.wallet_id]);
    res.json(r.rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/categories', auth, async (req, res) => {
  try {
    const { wallet_id, name, type, color } = req.body;
    const access = await getWalletAccess(wallet_id, req.user.id);
    if (!canEditWalletContent(access)) return res.status(403).json({ error: 'Akses ditolak: Anda hanya memiliki akses lihat untuk dompet ini' });

    let finalColor = color ? String(color).trim().toLowerCase() : null;
    if (finalColor) {
      if (!/^#[0-9a-f]{6}$/i.test(finalColor)) return res.status(400).json({ error: 'Format warna harus hex, misal #3b82f6' });
      const dup = await pool.query('SELECT id, name FROM categories WHERE wallet_id=$1 AND LOWER(color)=LOWER($2)', [wallet_id, finalColor]);
      if (dup.rows.length) return res.status(400).json({ error: `Warna sudah dipakai kategori "${dup.rows[0].name}"` });
    } else {
      finalColor = await pickUnusedCategoryColor(wallet_id);
    }

    const r = await pool.query('INSERT INTO categories (wallet_id,name,type,color) VALUES ($1,$2,$3,$4) RETURNING *', [wallet_id, name, type, finalColor]);
    res.json(r.rows[0]);
  } catch (e) {
    if (e.code === '23505') return res.status(400).json({ error: 'Warna sudah dipakai kategori lain di dompet ini' });
    res.status(500).json({ error: e.message });
  }
});

app.put('/api/categories/:id', auth, async (req, res) => {
  try {
    const { name, type, color } = req.body;
    const cat = await pool.query('SELECT * FROM categories WHERE id=$1', [req.params.id]);
    if (!cat.rows.length) return res.status(404).json({ error: 'Not found' });
    const cur = cat.rows[0];
    const access = await getWalletAccess(cur.wallet_id, req.user.id);
    if (!canEditWalletContent(access)) return res.status(403).json({ error: 'Akses ditolak: Anda hanya memiliki akses lihat untuk dompet ini' });

    let finalColor = cur.color;
    if (color !== undefined) {
      const normalized = color ? String(color).trim().toLowerCase() : null;
      if (normalized) {
        if (!/^#[0-9a-f]{6}$/i.test(normalized)) return res.status(400).json({ error: 'Format warna harus hex, misal #3b82f6' });
        const dup = await pool.query('SELECT id, name FROM categories WHERE wallet_id=$1 AND LOWER(color)=LOWER($2) AND id<>$3', [cur.wallet_id, normalized, req.params.id]);
        if (dup.rows.length) return res.status(400).json({ error: `Warna sudah dipakai kategori "${dup.rows[0].name}"` });
        finalColor = normalized;
      } else {
        finalColor = await pickUnusedCategoryColor(cur.wallet_id, req.params.id);
      }
    }

    const r = await pool.query(
      'UPDATE categories SET name=$1,type=$2,color=$3 WHERE id=$4 RETURNING *',
      [name ?? cur.name, type ?? cur.type, finalColor, req.params.id]
    );
    res.json(r.rows[0]);
  } catch (e) {
    if (e.code === '23505') return res.status(400).json({ error: 'Warna sudah dipakai kategori lain di dompet ini' });
    res.status(500).json({ error: e.message });
  }
});

app.delete('/api/categories/:id', auth, async (req, res) => {
  try {
    const cat = await pool.query('SELECT wallet_id FROM categories WHERE id=$1', [req.params.id]);
    if (!cat.rows.length) return res.status(404).json({ error: 'Not found' });
    const access = await getWalletAccess(cat.rows[0].wallet_id, req.user.id);
    if (!canEditWalletContent(access)) return res.status(403).json({ error: 'Akses ditolak: Anda hanya memiliki akses lihat untuk dompet ini' });
    await pool.query('DELETE FROM categories WHERE id=$1', [req.params.id]);
    res.json({ success: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ─── SUB CATEGORIES ───────────────────────────
app.post('/api/sub-categories', auth, async (req, res) => {
  try {
    const { category_id, name } = req.body;
    const c = await pool.query('SELECT wallet_id FROM categories WHERE id=$1', [category_id]);
    if (!c.rows.length) return res.status(404).json({ error: 'Kategori tidak ditemukan' });
    const access = await getWalletAccess(c.rows[0].wallet_id, req.user.id);
    if (!canEditWalletContent(access)) return res.status(403).json({ error: 'Akses ditolak: Anda hanya memiliki akses lihat untuk dompet ini' });
    const r = await pool.query('INSERT INTO sub_categories (category_id,name) VALUES ($1,$2) RETURNING *', [category_id, name]);
    res.json(r.rows[0]);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.put('/api/sub-categories/:id', auth, async (req, res) => {
  try {
    const { name } = req.body;
    const sc = await pool.query('SELECT c.wallet_id FROM sub_categories sc JOIN categories c ON c.id=sc.category_id WHERE sc.id=$1', [req.params.id]);
    if (!sc.rows.length) return res.status(404).json({ error: 'Not found' });
    const access = await getWalletAccess(sc.rows[0].wallet_id, req.user.id);
    if (!canEditWalletContent(access)) return res.status(403).json({ error: 'Akses ditolak: Anda hanya memiliki akses lihat untuk dompet ini' });
    const r = await pool.query('UPDATE sub_categories SET name=$1 WHERE id=$2 RETURNING *', [name, req.params.id]);
    res.json(r.rows[0]);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.delete('/api/sub-categories/:id', auth, async (req, res) => {
  try {
    const sc = await pool.query('SELECT c.wallet_id FROM sub_categories sc JOIN categories c ON c.id=sc.category_id WHERE sc.id=$1', [req.params.id]);
    if (!sc.rows.length) return res.status(404).json({ error: 'Not found' });
    const access = await getWalletAccess(sc.rows[0].wallet_id, req.user.id);
    if (!canEditWalletContent(access)) return res.status(403).json({ error: 'Akses ditolak: Anda hanya memiliki akses lihat untuk dompet ini' });
    await pool.query('DELETE FROM sub_categories WHERE id=$1', [req.params.id]);
    res.json({ success: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ─── TRANSACTIONS ─────────────────────────────
const txSel = `SELECT t.*, c.name AS category_name, c.type AS category_type, c.color AS category_color, sc.name AS sub_category_name,
                      cu.display_name AS created_by_name, cu.username AS created_by_username,
                      uu.display_name AS updated_by_name, uu.username AS updated_by_username
               FROM transactions t
               LEFT JOIN categories c ON c.id=t.category_id
               LEFT JOIN sub_categories sc ON sc.id=t.sub_category_id
               LEFT JOIN users cu ON cu.id=t.created_by
               LEFT JOIN users uu ON uu.id=t.updated_by`;

app.get('/api/transactions', auth, async (req, res) => {
  try {
    const { wallet_id, month, year } = req.query;
    const access = await getWalletAccess(wallet_id, req.user.id);
    if (!access) return res.status(403).json({ error: 'Forbidden' });
    let q = txSel + ' WHERE t.wallet_id=$1';
    const p = [wallet_id];
    if (month && year) { q += ` AND EXTRACT(MONTH FROM t.date)=$2 AND EXTRACT(YEAR FROM t.date)=$3`; p.push(month, year); }
    q += ' ORDER BY t.date DESC, t.id DESC';
    res.json((await pool.query(q, p)).rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/transactions/all', auth, async (req, res) => {
  try {
    const { wallet_id, year } = req.query;
    if (wallet_id) {
      const access = await getWalletAccess(wallet_id, req.user.id);
      if (!access) return res.status(403).json({ error: 'Forbidden' });
      let q = txSel + ' WHERE t.wallet_id=$1';
      const p = [wallet_id];
      if (year) { p.push(year); q += ` AND EXTRACT(YEAR FROM t.date)=$${p.length}`; }
      q += ' ORDER BY t.date DESC, t.id DESC';
      return res.json((await pool.query(q, p)).rows);
    }
    let q = txSel + ` WHERE t.wallet_id IN (
      SELECT w.id FROM wallets w LEFT JOIN wallet_access wa ON wa.wallet_id=w.id AND wa.user_id=$1
      WHERE (w.user_id=$1 AND COALESCE(w.is_shared,FALSE)=FALSE) OR wa.user_id=$1
    )`;
    const p = [req.user.id];
    if (year) { p.push(year); q += ` AND EXTRACT(YEAR FROM t.date)=$${p.length}`; }
    q += ' ORDER BY t.date DESC, t.id DESC';
    res.json((await pool.query(q, p)).rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/transactions', auth, async (req, res) => {
  try {
    const { wallet_id, category_id, sub_category_id, type, amount, date, remark } = req.body;
    const access = await getWalletAccess(wallet_id, req.user.id);
    if (!canEditWalletContent(access)) return res.status(403).json({ error: 'Akses ditolak: Anda hanya memiliki akses lihat untuk dompet ini' });

    const cleanCatId = category_id && category_id !== 'null' ? parseInt(category_id, 10) : null;
    const cleanSubCatId = sub_category_id && sub_category_id !== 'null' ? parseInt(sub_category_id, 10) : null;

    const r = await pool.query(
      'INSERT INTO transactions (wallet_id,category_id,sub_category_id,type,amount,date,remark,created_by,updated_by,updated_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$8,NOW()) RETURNING id',
      [wallet_id, cleanCatId, cleanSubCatId, type, amount, date, remark || '', req.user.id]
    );
    const full = await pool.query(txSel + ' WHERE t.id=$1', [r.rows[0].id]);
    res.json(full.rows[0]);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.put('/api/transactions/:id', auth, async (req, res) => {
  try {
    const { category_id, sub_category_id, type, amount, date, remark } = req.body;
    const existing = await pool.query('SELECT * FROM transactions WHERE id=$1', [req.params.id]);
    if (!existing.rows.length) return res.status(404).json({ error: 'Not found' });
    const access = await getWalletAccess(existing.rows[0].wallet_id, req.user.id);
    if (!canEditWalletContent(access)) return res.status(403).json({ error: 'Akses ditolak: Anda hanya memiliki akses lihat untuk dompet ini' });

    const cleanCatId = category_id && category_id !== 'null' ? parseInt(category_id, 10) : null;
    const cleanSubCatId = sub_category_id && sub_category_id !== 'null' ? parseInt(sub_category_id, 10) : null;

    const r = await pool.query(
      `UPDATE transactions SET category_id=$1,sub_category_id=$2,type=$3,amount=$4,date=$5,remark=$6,updated_by=$7,updated_at=NOW()
       WHERE id=$8 RETURNING *`,
      [cleanCatId, cleanSubCatId, type, amount, date, remark || '', req.user.id, req.params.id]
    );

    // Auto-rename file_name if transaction has attachment
    const tx = r.rows[0];
    if (tx.file_path) {
      const d = new Date(date);
      const dd = String(d.getDate()).padStart(2, '0');
      const mm = String(d.getMonth() + 1).padStart(2, '0');
      const yy = String(d.getFullYear()).slice(-2);
      const remarkPart = (remark || '').trim() || 'lampiran';
      const nominalPart = Number(amount).toLocaleString('id-ID');
      const ext = path.extname(tx.file_path);
      const newName = `${dd}${mm}${yy} ${remarkPart} ${nominalPart}${ext}`;
      await pool.query('UPDATE transactions SET file_name=$1 WHERE id=$2', [newName, tx.id]);
    }

    const full = await pool.query(txSel + ' WHERE t.id=$1', [tx.id]);
    res.json(full.rows[0]);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.delete('/api/transactions/:id', auth, async (req, res) => {
  try {
    const tx = await pool.query('SELECT wallet_id, file_path FROM transactions WHERE id=$1', [req.params.id]);
    if (!tx.rows.length) return res.status(404).json({ error: 'Not found' });
    const access = await getWalletAccess(tx.rows[0].wallet_id, req.user.id);
    if (!canEditWalletContent(access)) return res.status(403).json({ error: 'Akses ditolak: Anda hanya memiliki akses lihat untuk dompet ini' });

    if (tx.rows[0]?.file_path) {
      const fp = path.join(UPLOAD_DIR, path.basename(tx.rows[0].file_path));
      if (fs.existsSync(fp)) fs.unlinkSync(fp);
    }
    await pool.query('DELETE FROM transactions WHERE id=$1', [req.params.id]);
    res.json({ success: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ─── FILE UPLOAD ──────────────────────────────
app.post('/api/transactions/:id/upload', auth, upload.single('file'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'File tidak ditemukan' });
    const old = await pool.query('SELECT wallet_id, file_path FROM transactions WHERE id=$1', [req.params.id]);
    if (!old.rows.length) { fs.unlinkSync(req.file.path); return res.status(404).json({ error: 'Not found' }); }
    const access = await getWalletAccess(old.rows[0].wallet_id, req.user.id);
    if (!canEditWalletContent(access)) { fs.unlinkSync(req.file.path); return res.status(403).json({ error: 'Akses ditolak: Anda hanya memiliki akses lihat untuk dompet ini' }); }

    if (old.rows[0]?.file_path) {
      const fp = path.join(UPLOAD_DIR, path.basename(old.rows[0].file_path));
      if (fs.existsSync(fp)) fs.unlinkSync(fp);
    }
    const filePath = `/uploads/${req.file.filename}`;
    await pool.query(
      'UPDATE transactions SET file_path=$1,file_name=$2,updated_by=$3,updated_at=NOW() WHERE id=$4',
      [filePath, req.file.originalname, req.user.id, req.params.id]
    );
    res.json({ file_path: filePath, file_name: req.file.originalname });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.delete('/api/transactions/:id/upload', auth, async (req, res) => {
  try {
    const tx = await pool.query('SELECT wallet_id, file_path FROM transactions WHERE id=$1', [req.params.id]);
    if (!tx.rows.length) return res.status(404).json({ error: 'Not found' });
    const access = await getWalletAccess(tx.rows[0].wallet_id, req.user.id);
    if (!canEditWalletContent(access)) return res.status(403).json({ error: 'Akses ditolak: Anda hanya memiliki akses lihat untuk dompet ini' });

    if (tx.rows[0]?.file_path) {
      const fp = path.join(UPLOAD_DIR, path.basename(tx.rows[0].file_path));
      if (fs.existsSync(fp)) fs.unlinkSync(fp);
    }
    await pool.query('UPDATE transactions SET file_path=NULL,file_name=NULL,updated_by=$1,updated_at=NOW() WHERE id=$2', [req.user.id, req.params.id]);
    res.json({ success: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ─── SEARCH ───────────────────────────────────
app.get('/api/search', auth, async (req, res) => {
  try {
    const { q, wallet_id } = req.query;
    const s = `%${q}%`;
    const p = [req.user.id, s];
    let wf = wallet_id ? `AND t.wallet_id=$3` : '';
    if (wallet_id) p.push(wallet_id);
    const r = await pool.query(
      `${txSel} WHERE t.wallet_id IN (
        SELECT w.id FROM wallets w LEFT JOIN wallet_access wa ON wa.wallet_id=w.id AND wa.user_id=$1
        WHERE (w.user_id=$1 AND COALESCE(w.is_shared,FALSE)=FALSE) OR wa.user_id=$1
      ) ${wf}
       AND (c.name ILIKE $2 OR sc.name ILIKE $2 OR t.remark ILIKE $2 OR CAST(t.amount AS TEXT) ILIKE $2 OR uu.display_name ILIKE $2)
       ORDER BY t.date DESC LIMIT 100`, p
    );
    res.json(r.rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ─── REPORTS / COMPARISON ─────────────────────
app.get('/api/reports/comparison', auth, async (req, res) => {
  try {
    const { granularity = 'month', type = 'expense', start, end, wallet_id } = req.query;
    const txType = type === 'income' ? 'income' : 'expense';

    // 1. Get user wallets filter (personal + shared access)
    let walletClause = `WHERE ((w.user_id = $1 AND COALESCE(w.is_shared, FALSE) = FALSE) OR EXISTS (SELECT 1 FROM wallet_access wa WHERE wa.wallet_id = w.id AND wa.user_id = $1))`;
    const params = [req.user.id];
    if (wallet_id) {
      params.push(wallet_id);
      walletClause += ` AND w.id = $${params.length}`;
    }

    // 2. Fetch categories for user/wallet
    const catQuery = `
      SELECT DISTINCT c.id, c.name, c.color
      FROM categories c
      JOIN wallets w ON w.id = c.wallet_id
      ${walletClause} AND c.type = $${params.length + 1}
      ORDER BY c.name
    `;
    const catsRes = await pool.query(catQuery, [...params, txType]);

    // Color palette mapping helper
    const COLOR_PALETTE = [
      '#3b82f6', '#ef4444', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899',
      '#06b6d4', '#f97316', '#84cc16', '#6366f1', '#14b8a6', '#d97706'
    ];

    // Helper to generate period labels
    const periods = [];
    if (granularity === 'year') {
      const sYear = start ? parseInt(start, 10) : new Date().getFullYear() - 2;
      const eYear = end ? parseInt(end, 10) : new Date().getFullYear();
      for (let y = sYear; y <= eYear; y++) {
        periods.push(String(y));
      }
    } else {
      // month granularity (Format: YYYY-MM)
      let sDate = start ? new Date(start + '-01') : new Date();
      if (!start) sDate.setMonth(sDate.getMonth() - 5); // default last 6 months
      let eDate = end ? new Date(end + '-01') : new Date();

      let curr = new Date(sDate.getFullYear(), sDate.getMonth(), 1);
      const targetEnd = new Date(eDate.getFullYear(), eDate.getMonth(), 1);
      while (curr <= targetEnd) {
        const m = String(curr.getMonth() + 1).padStart(2, '0');
        periods.push(`${curr.getFullYear()}-${m}`);
        curr.setMonth(curr.getMonth() + 1);
      }
    }

    // 3. Query transactions
    let txQuery = `
      SELECT 
        c.id as category_id,
        c.name as category_name,
        t.amount,
        t.date
      FROM transactions t
      JOIN categories c ON c.id = t.category_id
      JOIN wallets w ON w.id = t.wallet_id
      ${walletClause} AND t.type = $${params.length + 1}
    `;

    if (granularity === 'year' && periods.length) {
      txQuery += ` AND EXTRACT(YEAR FROM t.date) >= ${periods[0]} AND EXTRACT(YEAR FROM t.date) <= ${periods[periods.length - 1]}`;
    } else if (granularity === 'month' && periods.length) {
      const startDateStr = `${periods[0]}-01`;
      const endYearMonth = periods[periods.length - 1].split('-');
      const lastDay = new Date(parseInt(endYearMonth[0], 10), parseInt(endYearMonth[1], 10), 0).getDate();
      const endDateStr = `${periods[periods.length - 1]}-${String(lastDay).padStart(2, '0')}`;
      txQuery += ` AND t.date >= '${startDateStr}' AND t.date <= '${endDateStr}'`;
    }

    const txRes = await pool.query(txQuery, [...params, txType]);

    // Grouping totals by period and category
    // key: category_id or name -> { period: totalAmount }
    const catMap = {};
    catsRes.rows.forEach((cat, idx) => {
      catMap[cat.name] = {
        id: String(cat.id),
        name: cat.name,
        color: cat.color || COLOR_PALETTE[idx % COLOR_PALETTE.length],
        totals: {}
      };
      periods.forEach(p => { catMap[cat.name].totals[p] = 0; });
    });

    txRes.rows.forEach(row => {
      const d = new Date(row.date);
      let pKey = '';
      if (granularity === 'year') {
        pKey = String(d.getFullYear());
      } else {
        const m = String(d.getMonth() + 1).padStart(2, '0');
        pKey = `${d.getFullYear()}-${m}`;
      }

      const catName = row.category_name || 'Lainnya';
      if (!catMap[catName]) {
        // If category is not in initial list but has tx
        catMap[catName] = {
          id: String(row.category_id || 'other'),
          name: catName,
          color: COLOR_PALETTE[Object.keys(catMap).length % COLOR_PALETTE.length],
          totals: {}
        };
        periods.forEach(p => { catMap[catName].totals[p] = 0; });
      }

      if (catMap[catName].totals[pKey] !== undefined) {
        catMap[catName].totals[pKey] += Number(row.amount);
      }
    });

    const categories = Object.values(catMap).map(c => ({
      id: c.id,
      name: c.name,
      color: c.color,
      data: periods.map(p => c.totals[p] || 0)
    }));

    res.json({
      granularity,
      periods,
      categories
    });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ─── TRANSACTION TEMPLATES ────────────────────
app.get('/api/templates', auth, async (req, res) => {
  try {
    const { wallet_id } = req.query;
    if (!wallet_id) return res.status(400).json({ error: 'wallet_id wajib diisi' });

    const access = await getWalletAccess(wallet_id, req.user.id);
    if (!access) return res.status(403).json({ error: 'Forbidden' });

    const r = await pool.query(`
      SELECT t.*, c.name AS category_name, sc.name AS sub_category_name
      FROM transaction_templates t
      LEFT JOIN categories c ON c.id = t.category_id
      LEFT JOIN sub_categories sc ON sc.id = t.sub_category_id
      WHERE t.wallet_id = $1
      ORDER BY t.usage_count DESC, t.id DESC
    `, [wallet_id]);
    res.json(r.rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/templates', auth, async (req, res) => {
  try {
    const { wallet_id, category_id, sub_category_id, name, icon, type, amount, remark } = req.body;
    if (!wallet_id || !category_id || !name || !type || amount === undefined) {
      return res.status(400).json({ error: 'Field wajib diisi: wallet_id, category_id, name, type, amount' });
    }
    const access = await getWalletAccess(wallet_id, req.user.id);
    if (!canEditWalletContent(access)) return res.status(403).json({ error: 'Akses ditolak: Anda hanya memiliki akses lihat untuk dompet ini' });

    const r = await pool.query(`
      INSERT INTO transaction_templates (wallet_id, category_id, sub_category_id, name, icon, type, amount, remark)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      RETURNING *
    `, [wallet_id, category_id, sub_category_id || null, name, icon || '📋', type, amount, remark || '']);
    res.json(r.rows[0]);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.put('/api/templates/:id', auth, async (req, res) => {
  try {
    const { id } = req.params;
    const { name, icon, category_id, sub_category_id, type, amount, remark } = req.body;

    const check = await pool.query('SELECT wallet_id FROM transaction_templates WHERE id = $1', [id]);
    if (!check.rows.length) return res.status(404).json({ error: 'Template tidak ditemukan' });
    const access = await getWalletAccess(check.rows[0].wallet_id, req.user.id);
    if (!canEditWalletContent(access)) return res.status(403).json({ error: 'Akses ditolak: Anda hanya memiliki akses lihat untuk dompet ini' });

    const r = await pool.query(`
      UPDATE transaction_templates 
      SET name = $1, icon = $2, category_id = $3, sub_category_id = $4, type = $5, amount = $6, remark = $7
      WHERE id = $8
      RETURNING *
    `, [name, icon || '📋', category_id, sub_category_id || null, type, amount, remark || '', id]);
    res.json(r.rows[0]);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.delete('/api/templates/:id', auth, async (req, res) => {
  try {
    const { id } = req.params;
    const check = await pool.query('SELECT wallet_id FROM transaction_templates WHERE id = $1', [id]);
    if (!check.rows.length) return res.status(404).json({ error: 'Template tidak ditemukan' });
    const access = await getWalletAccess(check.rows[0].wallet_id, req.user.id);
    if (!canEditWalletContent(access)) return res.status(403).json({ error: 'Akses ditolak: Anda hanya memiliki akses lihat untuk dompet ini' });

    await pool.query('DELETE FROM transaction_templates WHERE id = $1', [id]);
    res.json({ success: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/templates/:id/use', auth, async (req, res) => {
  try {
    const { id } = req.params;
    const { date } = req.body;
    if (!date) return res.status(400).json({ error: 'Tanggal wajib diisi' });

    const rTemp = await pool.query('SELECT * FROM transaction_templates WHERE id = $1', [id]);
    if (!rTemp.rows.length) return res.status(404).json({ error: 'Template tidak ditemukan' });

    const t = rTemp.rows[0];
    const access = await getWalletAccess(t.wallet_id, req.user.id);
    if (!canEditWalletContent(access)) return res.status(403).json({ error: 'Akses ditolak: Anda hanya memiliki akses lihat untuk dompet ini' });

    const tx = await pool.query(`
      INSERT INTO transactions (wallet_id, category_id, sub_category_id, type, amount, date, remark, created_by, updated_by, updated_at)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $8, NOW())
      RETURNING id
    `, [t.wallet_id, t.category_id, t.sub_category_id, t.type, t.amount, date, t.remark, req.user.id]);

    await pool.query(`
      UPDATE transaction_templates 
      SET usage_count = usage_count + 1, last_used_at = NOW() 
      WHERE id = $1
    `, [id]);

    const full = await pool.query(txSel + ' WHERE t.id=$1', [tx.rows[0].id]);
    res.json(full.rows[0]);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

const PORT = process.env.PORT || 3001;
app.listen(PORT, async () => {
  console.log(`Backend v2 running on port ${PORT}`);
  // Migration: update type constraint for real_balance_items to support tab_in/tab_out
  try {
    await pool.query(`
      ALTER TABLE real_balance_items DROP CONSTRAINT IF EXISTS real_balance_items_type_check;
    `);
    await pool.query(`
      ALTER TABLE real_balance_items ADD CONSTRAINT real_balance_items_type_check
        CHECK (type IN ('asset','debt','tab_in','tab_out'));
    `);
    console.log('Migration: real_balance type constraint updated');
  } catch (e) {
    console.log('Migration note:', e.message);
  }
  // Migration: add pin_hash column if not exists
  try {
    await pool.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS pin_hash VARCHAR(255) DEFAULT NULL;`);
    console.log('Migration: pin_hash column ready');
  } catch (e) {
    console.log('Migration note (pin_hash):', e.message);
  }
  // Migration: create transaction_templates table and index if not exists
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS transaction_templates (
        id              SERIAL PRIMARY KEY,
        wallet_id       INTEGER REFERENCES wallets(id) ON DELETE CASCADE,
        category_id     INTEGER REFERENCES categories(id) ON DELETE SET NULL,
        sub_category_id INTEGER REFERENCES sub_categories(id) ON DELETE SET NULL,
        name            VARCHAR(100) NOT NULL,
        icon            VARCHAR(10) DEFAULT '📋',
        type            VARCHAR(10) NOT NULL CHECK (type IN ('income','expense')),
        amount          NUMERIC(15,2) NOT NULL,
        remark          TEXT DEFAULT '',
        usage_count     INTEGER DEFAULT 0,
        last_used_at    TIMESTAMP DEFAULT NULL,
        sort_order      INTEGER DEFAULT 0,
        created_at      TIMESTAMP DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS idx_templates_wallet ON transaction_templates(wallet_id);
    `);
    console.log('Migration: transaction_templates table and index ready');
  } catch (e) {
    console.log('Migration note (transaction_templates):', e.message);
  }
  // Migration: shared wallets (is_shared, wallet_access) & transaction user tracking (created_by, updated_by)
  try {
    await pool.query(`
      ALTER TABLE wallets ADD COLUMN IF NOT EXISTS is_shared BOOLEAN DEFAULT FALSE;
      ALTER TABLE transactions ADD COLUMN IF NOT EXISTS created_by INTEGER REFERENCES users(id) ON DELETE SET NULL;
      ALTER TABLE transactions ADD COLUMN IF NOT EXISTS updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL;
      CREATE TABLE IF NOT EXISTS wallet_access (
        id         SERIAL PRIMARY KEY,
        wallet_id  INTEGER NOT NULL REFERENCES wallets(id) ON DELETE CASCADE,
        user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        role       VARCHAR(10) NOT NULL CHECK (role IN ('view', 'edit')),
        sort_order INTEGER DEFAULT 0,
        created_at TIMESTAMP DEFAULT NOW(),
        UNIQUE (wallet_id, user_id)
      );
      CREATE INDEX IF NOT EXISTS idx_wallet_access_wallet ON wallet_access(wallet_id);
      CREATE INDEX IF NOT EXISTS idx_wallet_access_user   ON wallet_access(user_id);
      UPDATE transactions t
      SET created_by = w.user_id,
          updated_by = COALESCE(t.updated_by, w.user_id)
      FROM wallets w
      WHERE t.wallet_id = w.id
        AND t.created_by IS NULL
        AND w.user_id IS NOT NULL;
      ALTER TABLE user_preferences ADD COLUMN IF NOT EXISTS saldo_wallets TEXT DEFAULT NULL;
      ALTER TABLE user_preferences ADD COLUMN IF NOT EXISTS tab_wallets TEXT DEFAULT NULL;
      ALTER TABLE categories ADD COLUMN IF NOT EXISTS color VARCHAR(20) DEFAULT NULL;
    `);
    // Backfill distinct colors for existing categories that don't have one yet
    const missingColors = await pool.query('SELECT id, wallet_id FROM categories WHERE color IS NULL ORDER BY wallet_id, type, id');
    for (const cat of missingColors.rows) {
      const col = await pickUnusedCategoryColor(cat.wallet_id, cat.id);
      await pool.query('UPDATE categories SET color=$1 WHERE id=$2', [col, cat.id]);
    }
    await pool.query('CREATE UNIQUE INDEX IF NOT EXISTS idx_categories_wallet_color ON categories(wallet_id, LOWER(color)) WHERE color IS NOT NULL;');
    console.log('Migration: shared wallets, tx tracking & category colors ready');
  } catch (e) {
    console.log('Migration note (shared wallets):', e.message);
  }
});

// ─── PIN LOGIN ────────────────────────────────
// Set atau hapus PIN (perlu token)
app.put('/api/user/pin', auth, async (req, res) => {
  try {
    const { pin } = req.body;
    if (pin === null || pin === '') {
      // Hapus PIN
      await pool.query('UPDATE users SET pin_hash=NULL WHERE id=$1', [req.user.id]);
      return res.json({ success: true, message: 'PIN dihapus' });
    }
    if (!/^\d{6}$/.test(pin)) {
      return res.status(400).json({ error: 'PIN harus 6 digit angka' });
    }
    const hash = await bcrypt.hash(pin, 10);
    await pool.query('UPDATE users SET pin_hash=$1 WHERE id=$2', [hash, req.user.id]);
    res.json({ success: true, message: 'PIN berhasil diatur' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// Cek apakah user memiliki PIN (tanpa token, pakai username)
app.get('/api/user/has-pin', async (req, res) => {
  try {
    const { username } = req.query;
    if (!username) return res.status(400).json({ error: 'Username wajib diisi' });
    const r = await pool.query('SELECT pin_hash FROM users WHERE username=$1', [username.toLowerCase()]);
    if (!r.rows.length) return res.status(404).json({ error: 'User tidak ditemukan' });
    res.json({ hasPin: r.rows[0].pin_hash !== null });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// Login dengan PIN
app.post('/api/login/pin', async (req, res) => {
  try {
    const { username, pin } = req.body;
    if (!username || !pin) return res.status(400).json({ error: 'Username dan PIN wajib diisi' });
    if (!/^\d{6}$/.test(pin)) return res.status(400).json({ error: 'Format PIN tidak valid' });
    const r = await pool.query('SELECT * FROM users WHERE username=$1', [username.toLowerCase()]);
    const u = r.rows[0];
    if (!u) return res.status(401).json({ error: 'User tidak ditemukan' });
    if (!u.pin_hash) return res.status(401).json({ error: 'PIN belum diatur. Gunakan username & password.' });
    const match = await bcrypt.compare(pin, u.pin_hash);
    if (!match) return res.status(401).json({ error: 'PIN salah' });
    const token = jwt.sign(
      { id: u.id, username: u.username, displayName: u.display_name, isAdmin: u.is_admin },
      JWT_SECRET, { expiresIn: '30d' }
    );
    res.json({ token, displayName: u.display_name, isAdmin: u.is_admin });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ─── PREFERENCES ──────────────────────────────
app.get('/api/preferences', auth, async (req, res) => {
  try {
    let r = await pool.query('SELECT * FROM user_preferences WHERE user_id=$1', [req.user.id]);
    if (!r.rows.length) {
      r = await pool.query(
        'INSERT INTO user_preferences (user_id) VALUES ($1) RETURNING *', [req.user.id]
      );
    }
    const p = r.rows[0];
    res.json({
      menuOrder: JSON.parse(p.menu_order),
      hiddenSections: JSON.parse(p.hidden_sections),
      tabInCats: JSON.parse(p.tab_in_cats),
      tabOutCats: JSON.parse(p.tab_out_cats),
      saldoWallets: p.saldo_wallets ? JSON.parse(p.saldo_wallets) : null,
      tabWallets: p.tab_wallets ? JSON.parse(p.tab_wallets) : null,
    });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.put('/api/preferences', auth, async (req, res) => {
  try {
    const { menuOrder, hiddenSections, tabInCats, tabOutCats, saldoWallets, tabWallets } = req.body;
    const saldoJson = Array.isArray(saldoWallets) ? JSON.stringify(saldoWallets) : null;
    const tabJson = Array.isArray(tabWallets) ? JSON.stringify(tabWallets) : null;
    await pool.query(
      `INSERT INTO user_preferences (user_id, menu_order, hidden_sections, tab_in_cats, tab_out_cats, saldo_wallets, tab_wallets, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,NOW())
       ON CONFLICT (user_id) DO UPDATE SET menu_order=$2, hidden_sections=$3, tab_in_cats=$4, tab_out_cats=$5, saldo_wallets=$6, tab_wallets=$7, updated_at=NOW()`,
      [req.user.id, JSON.stringify(menuOrder), JSON.stringify(hiddenSections), JSON.stringify(tabInCats), JSON.stringify(tabOutCats), saldoJson, tabJson]
    );
    res.json({ success: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});


// ─── REAL BALANCE ─────────────────────────────
app.get('/api/real-balance', auth, async (req, res) => {
  try {
    const r = await pool.query('SELECT * FROM real_balance_items WHERE user_id=$1 ORDER BY sort_order, id', [req.user.id]);
    res.json(r.rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/real-balance', auth, async (req, res) => {
  try {
    const { label, amount, type } = req.body;
    const cnt = await pool.query('SELECT COUNT(*) FROM real_balance_items WHERE user_id=$1', [req.user.id]);
    const r = await pool.query(
      'INSERT INTO real_balance_items (user_id,label,amount,type,sort_order) VALUES ($1,$2,$3,$4,$5) RETURNING *',
      [req.user.id, label, amount, type, parseInt(cnt.rows[0].count)]
    );
    res.json(r.rows[0]);
  } catch (e) { res.status(500).json({ error: e.message }); }
});


app.put('/api/real-balance/reorder', auth, async (req, res) => {
  try {
    const { order } = req.body;
    for (let i = 0; i < order.length; i++) {
      await pool.query('UPDATE real_balance_items SET sort_order=$1 WHERE id=$2 AND user_id=$3', [i, order[i], req.user.id]);
    }
    res.json({ success: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});
app.put('/api/real-balance/:id', auth, async (req, res) => {
  try {
    const { label, amount, type } = req.body;
    const r = await pool.query(
      'UPDATE real_balance_items SET label=$1,amount=$2,type=$3 WHERE id=$4 AND user_id=$5 RETURNING *',
      [label, amount, type, req.params.id, req.user.id]
    );
    if (!r.rows.length) return res.status(404).json({ error: 'Not found' });
    res.json(r.rows[0]);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.delete('/api/real-balance/:id', auth, async (req, res) => {
  try {
    await pool.query('DELETE FROM real_balance_items WHERE id=$1 AND user_id=$2', [req.params.id, req.user.id]);
    res.json({ success: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

