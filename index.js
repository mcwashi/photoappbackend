// backend/index.js
const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const low = require('lowdb');
const FileSync = require('lowdb/adapters/FileSync');
const cors = require('cors');

const PORT = process.env.PORT || 4000;
const UPLOAD_DIR = path.join(__dirname, 'uploads');
if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });

// lowdb setup
const adapter = new FileSync(path.join(__dirname, 'db.json'));
const db = low(adapter);
db.defaults({ photos: [], nextId: 1 }).write();

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) => {
    const unique = Date.now() + '-' + Math.round(Math.random() * 1e9);
    const ext = path.extname(file.originalname);
    cb(null, `${unique}${ext}`);
  }
});
const upload = multer({ storage });

const app = express();
app.use(cors());
app.use(express.json());
// Serve uploaded images
app.use('/uploads', express.static(UPLOAD_DIR));

// Upload endpoint (single or multiple)
app.post('/upload', upload.array('photos', 50), async (req, res) => {
  await db.read();
  const added = [];
  for (const file of req.files) {
    const id = db.get('nextId').value();
    const record = {
      id,
      filename: file.filename,
      originalName: file.originalname,
      url: `/uploads/${file.filename}`,
      kept: false,
      uploadedAt: new Date().toISOString()
    };
    db.get('photos').push(record).write();
    db.set('nextId', id + 1).write();
    added.push(record);
  }
  res.json({ success: true, added });
});

// List photos
app.get('/photos', async (req, res) => {
  res.json(db.get('photos').value());
});

// Toggle keep / update
app.patch('/photos/:id', async (req, res) => {
  const id = Number(req.params.id);
  const { kept } = req.body;
  const photos = db.get('photos').value();
  const p = photos.find(x => x.id === id);
  if (!p) return res.status(404).json({ error: 'not found' });
  if (typeof kept === 'boolean') {
    db.get('photos').find({ id }).assign({ kept }).write();
  }
  res.json(db.get('photos').find({ id }).value());
});

app.listen(PORT, () => console.log(`Backend running on http://localhost:${PORT}`));

