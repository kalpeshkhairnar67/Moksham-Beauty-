const express = require('express');
const { Pool } = require('pg');
const jwt = require('jsonwebtoken');
const multer = require('multer');
const fs = require('fs');
fs.mkdirSync('/data/uploads', { recursive: true });
const upload = multer({
  storage: multer.diskStorage({ destination: '/data/uploads',
    filename: (q, f, cb) => cb(null, Date.now() + '-' + f.originalname.replace(/[^\w.]/g, '_')) }),
  limits: { fileSize: 8 * 1024 * 1024 },
  fileFilter: (q, f, cb) => cb(null, /^image\//.test(f.mimetype))
});
const app = express();
app.use(express.json());
app.use('/uploads', express.static('/data/uploads'));
const db = new Pool({ connectionString: process.env.DATABASE_URL });
const SECRET = process.env.JWT_SECRET || 'change-me';

async function init() {
  for (let i = 0; i < 20; i++) {
    try {
      await db.query(`CREATE TABLE IF NOT EXISTS services(
        id SERIAL PRIMARY KEY, name TEXT NOT NULL, price INT NOT NULL,
        duration INT NOT NULL DEFAULT 30, description TEXT DEFAULT '', image TEXT DEFAULT '');
        CREATE TABLE IF NOT EXISTS gallery(id SERIAL PRIMARY KEY, url TEXT NOT NULL, created_at TIMESTAMP DEFAULT now());
        CREATE TABLE IF NOT EXISTS bookings(
        id SERIAL PRIMARY KEY, name TEXT NOT NULL, phone TEXT NOT NULL,
        service_id INT REFERENCES services(id) ON DELETE SET NULL,
        date DATE NOT NULL, time TEXT NOT NULL, status TEXT DEFAULT 'pending',
        created_at TIMESTAMP DEFAULT now());`);
      const { rows } = await db.query('SELECT count(*) FROM services');
      if (+rows[0].count === 0) await db.query(`INSERT INTO services(name,price,duration,description,image) VALUES
        ('Haircut & Styling',500,45,'Cut, wash and blow-dry','/images/haircut.jpg'),
        ('Facial',900,60,'Deep-cleansing glow facial','/images/facial.jpg'),
        ('Bridal Makeup',8000,120,'Full bridal look with trial','/images/bridal.jpg'),
        ('Manicure & Pedicure',700,60,'Nails, scrub and massage','/images/nails.jpg')`);
      const g = await db.query('SELECT count(*) FROM gallery');
      if (+g.rows[0].count === 0) await db.query(`INSERT INTO gallery(url) VALUES
        ('/images/mirrors.jpg'),('/images/bridal-eyes.jpg'),('/images/pedicure.jpg'),('/images/hero.jpg'),('/images/haircut.jpg')`);
      return console.log('DB ready');
    } catch (e) { console.log('Waiting for DB...'); await new Promise(r => setTimeout(r, 3000)); }
  }
}
const auth = (req, res, next) => {
  try { jwt.verify((req.headers.authorization || '').replace('Bearer ', ''), SECRET); next(); }
  catch { res.status(401).json({ error: 'Login required' }); }
};
const wrap = fn => (req, res) => fn(req, res).catch(e => { console.error(e); res.status(500).json({ error: 'Server error' }); });

app.get('/api/services', wrap(async (q, r) => r.json((await db.query('SELECT * FROM services ORDER BY id')).rows)));
app.get('/api/gallery', wrap(async (q, r) => r.json((await db.query('SELECT * FROM gallery ORDER BY id DESC')).rows)));
app.post('/api/bookings', wrap(async (q, r) => {
  const { name, phone, service_id, date, time } = q.body;
  if (!name || !phone || !service_id || !date || !time) return r.status(400).json({ error: 'All fields are required' });
  await db.query('INSERT INTO bookings(name,phone,service_id,date,time) VALUES($1,$2,$3,$4,$5)', [name, phone, service_id, date, time]);
  r.json({ ok: true });
}));
app.post('/api/login', (q, r) => {
  const { username, password } = q.body;
  if (username === process.env.ADMIN_USER && password === process.env.ADMIN_PASS)
    return r.json({ token: jwt.sign({ u: username }, SECRET, { expiresIn: '12h' }) });
  r.status(401).json({ error: 'Wrong username or password' });
});

app.get('/api/admin/bookings', auth, wrap(async (q, r) => r.json((await db.query(
  `SELECT b.*, to_char(b.date,'YYYY-MM-DD') AS day, s.name AS service FROM bookings b LEFT JOIN services s ON s.id=b.service_id ORDER BY b.date DESC, b.time`)).rows)));
app.patch('/api/admin/bookings/:id', auth, wrap(async (q, r) => {
  await db.query('UPDATE bookings SET status=$1 WHERE id=$2', [q.body.status, q.params.id]); r.json({ ok: true });
}));
app.delete('/api/admin/bookings/:id', auth, wrap(async (q, r) => { await db.query('DELETE FROM bookings WHERE id=$1', [q.params.id]); r.json({ ok: true }); }));
app.post('/api/admin/services', auth, wrap(async (q, r) => {
  const { name, price, duration, description } = q.body;
  await db.query('INSERT INTO services(name,price,duration,description) VALUES($1,$2,$3,$4)', [name, price, duration || 30, description || '']); r.json({ ok: true });
}));
app.put('/api/admin/services/:id', auth, wrap(async (q, r) => {
  const { name, price, duration, description } = q.body;
  await db.query('UPDATE services SET name=$1,price=$2,duration=$3,description=$4 WHERE id=$5', [name, price, duration, description, q.params.id]); r.json({ ok: true });
}));
app.delete('/api/admin/services/:id', auth, wrap(async (q, r) => { await db.query('DELETE FROM services WHERE id=$1', [q.params.id]); r.json({ ok: true }); }));
app.post('/api/admin/gallery', auth, upload.single('photo'), wrap(async (q, r) => {
  if (!q.file) return r.status(400).json({ error: 'Choose an image file' });
  await db.query('INSERT INTO gallery(url) VALUES($1)', ['/uploads/' + q.file.filename]); r.json({ ok: true });
}));
app.delete('/api/admin/gallery/:id', auth, wrap(async (q, r) => { await db.query('DELETE FROM gallery WHERE id=$1', [q.params.id]); r.json({ ok: true }); }));
app.post('/api/admin/services/:id/image', auth, upload.single('photo'), wrap(async (q, r) => {
  if (!q.file) return r.status(400).json({ error: 'Choose an image file' });
  await db.query('UPDATE services SET image=$1 WHERE id=$2', ['/uploads/' + q.file.filename, q.params.id]); r.json({ ok: true });
}));

init().then(() => app.listen(3000, () => console.log('API on 3000')));
