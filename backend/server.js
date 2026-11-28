import express from 'express'
import cors from 'cors'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import multer from 'multer'
import fs from 'fs'
import path from 'path'
import { randomInt, randomUUID } from 'crypto'
import 'dotenv/config'
import pool from './db.js'

const app = express()
app.use(cors({ origin: 'http://localhost:5173' }))
app.use(express.json())

// ---------- Folder foto ----------
const UPLOAD_DIR = path.join(import.meta.dirname, 'uploads')
fs.mkdirSync(UPLOAD_DIR, { recursive: true })
app.use('/uploads', express.static(UPLOAD_DIR))

// Hanya 3 jenis gambar yang diizinkan. Nama file dibuat sendiri (acak),
// nama asli dari pengguna tidak dipakai supaya aman.
const EKSTENSI = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' }

const upload = multer({
  storage: multer.diskStorage({
    destination: UPLOAD_DIR,
    filename: (req, file, cb) => cb(null, randomUUID() + EKSTENSI[file.mimetype]),
  }),
  limits: { fileSize: 5 * 1024 * 1024 }, // maksimal 5 MB
  fileFilter: (req, file, cb) =>
    EKSTENSI[file.mimetype] ? cb(null, true) : cb(new Error('FORMAT')),
})

// ---------- Middleware: cek tiket login + peran ----------
function wajibPeran(peran) {
  return (req, res, next) => {
    const header = req.headers.authorization || ''
    const token = header.startsWith('Bearer ') ? header.slice(7) : null
    if (!token) return res.status(401).json({ pesan: 'Harus login dulu.' })

    try {
      req.user = jwt.verify(token, process.env.JWT_SECRET)
    } catch {
      return res.status(401).json({ pesan: 'Sesi tidak valid atau sudah habis. Silakan login ulang.' })
    }

    if (req.user.peran !== peran) {
      return res.status(401).json({ pesan: 'Akses ditolak. Silakan login ulang.' })
    }
    next()
  }
}
const wajibAdmin = wajibPeran('admin')
const wajibKurir = wajibPeran('kurir')

function errorServer(res, err) {
  console.error(err)
  res.status(500).json({ pesan: 'Terjadi kesalahan di server.' })
}

// Query "status terakhir tiap paket" dipakai di beberapa tempat
const STATUS_TERAKHIR = `
  JOIN riwayat_tracking r ON r.id = (
    SELECT id FROM riwayat_tracking
    WHERE paket_id = p.id
    ORDER BY waktu DESC, id DESC
    LIMIT 1
  )`

// ---------- PUBLIK: cari paket ----------
app.get('/api/paket/:kode', async (req, res) => {
  try {
    const kode = req.params.kode.trim().toUpperCase()
    const [paket] = await pool.query(
      'SELECT id, kode, pengirim, penerima FROM paket WHERE kode = ?',
      [kode]
    )
    if (paket.length === 0) return res.status(404).json({ pesan: 'Paket tidak ditemukan.' })

    const [riwayat] = await pool.query(
      `SELECT w.nama AS wilayah, r.status, t.nama AS tujuan, k.nama AS kurir, r.foto, r.waktu
       FROM riwayat_tracking r
       JOIN wilayah w ON w.id = r.wilayah_id
       LEFT JOIN wilayah t ON t.id = r.tujuan_wilayah_id
       LEFT JOIN kurir k ON k.id = r.kurir_id
       WHERE r.paket_id = ?
       ORDER BY r.waktu ASC, r.id ASC`,
      [paket[0].id]
    )

    res.json({ kode: paket[0].kode, pengirim: paket[0].pengirim, penerima: paket[0].penerima, riwayat })
  } catch (err) {
    errorServer(res, err)
  }
})

// ---------- LOGIN (admin atau kurir) ----------
app.post('/api/login', async (req, res) => {
  try {
    const { username, password } = req.body
    if (!username || !password) {
      return res.status(400).json({ pesan: 'Username dan password wajib diisi.' })
    }
    const nama = username.trim()

    let akun = null
    let peran = null

    const [admin] = await pool.query(
      `SELECT a.id, a.username, a.password_hash, w.id AS wilayah_id, w.nama AS wilayah
       FROM admin a JOIN wilayah w ON w.id = a.wilayah_id
       WHERE a.username = ?`,
      [nama]
    )
    if (admin.length > 0) {
      akun = admin[0]
      peran = 'admin'
    } else {
      const [kurir] = await pool.query(
        `SELECT k.id, k.username, k.password_hash, k.nama, w.id AS wilayah_id, w.nama AS wilayah
         FROM kurir k JOIN wilayah w ON w.id = k.wilayah_id
         WHERE k.username = ?`,
        [nama]
      )
      if (kurir.length > 0) {
        akun = kurir[0]
        peran = 'kurir'
      }
    }

    const cocok = akun && (await bcrypt.compare(password, akun.password_hash))
    if (!cocok) return res.status(401).json({ pesan: 'Username atau password salah.' })

    const data = {
      id: akun.id,
      username: akun.username,
      wilayahId: akun.wilayah_id,
      wilayah: akun.wilayah,
      peran,
    }
    const token = jwt.sign(data, process.env.JWT_SECRET, { expiresIn: '8h' })

    res.json({
      token,
      admin: { username: akun.username, wilayah: akun.wilayah, peran, nama: akun.nama || null },
    })
  } catch (err) {
    errorServer(res, err)
  }
})

// =====================================================
//                       ADMIN
// =====================================================

app.get('/api/wilayah', wajibAdmin, async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT id, nama FROM wilayah ORDER BY nama')
    res.json(rows)
  } catch (err) {
    errorServer(res, err)
  }
})

// Kurir di wilayah admin ini (untuk pilihan "serahkan ke kurir")
app.get('/api/admin/kurir', wajibAdmin, async (req, res) => {
  try {
    const [rows] = await pool.query(
      'SELECT id, nama FROM kurir WHERE wilayah_id = ? ORDER BY nama',
      [req.user.wilayahId]
    )
    res.json(rows)
  } catch (err) {
    errorServer(res, err)
  }
})

app.get('/api/admin/paket', wajibAdmin, async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT p.kode, p.pengirim, p.penerima,
              w.nama AS wilayah, r.status, t.nama AS tujuan, k.nama AS kurir, r.foto, r.waktu
       FROM paket p
       ${STATUS_TERAKHIR}
       JOIN wilayah w ON w.id = r.wilayah_id
       LEFT JOIN wilayah t ON t.id = r.tujuan_wilayah_id
       LEFT JOIN kurir k ON k.id = r.kurir_id
       ORDER BY p.id DESC`
    )
    res.json(rows)
  } catch (err) {
    errorServer(res, err)
  }
})

// Aksi admin: TERIMA / PROSES / KIRIM / SERAHKAN (ke kurir)
app.post('/api/admin/aksi', wajibAdmin, async (req, res) => {
  try {
    const kode = (req.body.kode || '').trim().toUpperCase()
    const aksi = req.body.aksi
    const tujuanId = Number(req.body.tujuanId) || null
    const kurirId = Number(req.body.kurirId) || null
    const wid = req.user.wilayahId

    if (!kode) return res.status(400).json({ pesan: 'Kode wajib diisi.' })
    if (!['TERIMA', 'PROSES', 'KIRIM', 'SERAHKAN'].includes(aksi)) {
      return res.status(400).json({ pesan: 'Aksi tidak dikenal.' })
    }

    const [paket] = await pool.query('SELECT id, kode FROM paket WHERE kode = ?', [kode])
    if (paket.length === 0) return res.status(404).json({ pesan: 'Kode paket tidak ditemukan.' })

    const [terakhir] = await pool.query(
      `SELECT wilayah_id, status, tujuan_wilayah_id
       FROM riwayat_tracking WHERE paket_id = ?
       ORDER BY waktu DESC, id DESC LIMIT 1`,
      [paket[0].id]
    )
    const last = terakhir[0]
    const disiniDanStatus = (s) => last && last.wilayah_id === wid && last.status === s
    const bisaKeluar = () => disiniDanStatus('DITERIMA') || disiniDanStatus('DIPROSES')

    let statusBaru
    let tujuanBaru = null
    let kurirBaru = null
    let pesan

    if (aksi === 'TERIMA') {
      const dikirimKeSini = last && last.status === 'DIKIRIM' && last.tujuan_wilayah_id === wid
      if (!dikirimKeSini) {
        return res.status(409).json({ pesan: 'Paket ini tidak sedang dikirim ke wilayah Anda.' })
      }
      statusBaru = 'DITERIMA'
      pesan = `Pesanan telah diterima di ${req.user.wilayah}.`
    }

    if (aksi === 'PROSES') {
      if (!disiniDanStatus('DITERIMA')) {
        return res.status(409).json({ pesan: 'Paket harus berstatus "diterima" di wilayah Anda dulu.' })
      }
      statusBaru = 'DIPROSES'
      pesan = `Pesanan diproses di ${req.user.wilayah}.`
    }

    if (aksi === 'KIRIM') {
      if (!bisaKeluar()) {
        return res.status(409).json({ pesan: 'Paket harus sudah diterima atau diproses di wilayah Anda dulu.' })
      }
      if (!tujuanId || tujuanId === wid) {
        return res.status(400).json({ pesan: 'Pilih wilayah tujuan yang berbeda dari wilayah Anda.' })
      }
      const [tujuan] = await pool.query('SELECT id, nama FROM wilayah WHERE id = ?', [tujuanId])
      if (tujuan.length === 0) return res.status(400).json({ pesan: 'Wilayah tujuan tidak valid.' })

      statusBaru = 'DIKIRIM'
      tujuanBaru = tujuan[0].id
      pesan = `Pesanan akan dikirim dari ${req.user.wilayah} ke ${tujuan[0].nama}.`
    }

    if (aksi === 'SERAHKAN') {
      if (!bisaKeluar()) {
        return res.status(409).json({ pesan: 'Paket harus sudah diterima atau diproses di wilayah Anda dulu.' })
      }
      // Kurir harus milik wilayah admin ini
      const [kurir] = await pool.query(
        'SELECT id, nama FROM kurir WHERE id = ? AND wilayah_id = ?',
        [kurirId, wid]
      )
      if (kurir.length === 0) {
        return res.status(400).json({ pesan: 'Pilih kurir dari wilayah Anda.' })
      }
      statusBaru = 'DISERAHKAN_KURIR'
      kurirBaru = kurir[0].id
      pesan = `Paket sudah diserahkan ke kurir ${kurir[0].nama}.`
    }

    await pool.query(
      `INSERT INTO riwayat_tracking (paket_id, wilayah_id, status, tujuan_wilayah_id, kurir_id)
       VALUES (?, ?, ?, ?, ?)`,
      [paket[0].id, wid, statusBaru, tujuanBaru, kurirBaru]
    )

    res.json({ pesan: `${paket[0].kode}: ${pesan}` })
  } catch (err) {
    errorServer(res, err)
  }
})

app.post('/api/admin/paket', wajibAdmin, async (req, res) => {
  const pengirim = (req.body.pengirim || '').trim()
  const penerima = (req.body.penerima || '').trim()
  if (!pengirim || !penerima) {
    return res.status(400).json({ pesan: 'Nama pengirim dan penerima wajib diisi.' })
  }

  const koneksi = await pool.getConnection()
  try {
    await koneksi.beginTransaction()

    const kode = 'LOG' + randomInt(10000000, 99999999)
    const [hasil] = await koneksi.query(
      'INSERT INTO paket (kode, pengirim, penerima) VALUES (?, ?, ?)',
      [kode, pengirim, penerima]
    )
    await koneksi.query(
      "INSERT INTO riwayat_tracking (paket_id, wilayah_id, status) VALUES (?, ?, 'DITERIMA')",
      [hasil.insertId, req.user.wilayahId]
    )

    await koneksi.commit()
    res.status(201).json({ pesan: `Paket baru dibuat dengan kode ${kode}.`, kode })
  } catch (err) {
    await koneksi.rollback()
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(500).json({ pesan: 'Kode bentrok, coba klik sekali lagi.' })
    }
    errorServer(res, err)
  } finally {
    koneksi.release()
  }
})

// =====================================================
//                       KURIR
// =====================================================

// Daftar paket yang sedang ditugaskan ke kurir ini
app.get('/api/kurir/tugas', wajibKurir, async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT p.kode, p.pengirim, p.penerima, r.waktu
       FROM paket p
       ${STATUS_TERAKHIR}
       WHERE r.status = 'DISERAHKAN_KURIR' AND r.kurir_id = ?
       ORDER BY r.waktu DESC`,
      [req.user.id]
    )
    res.json(rows)
  } catch (err) {
    errorServer(res, err)
  }
})

// Kurir upload foto = paket selesai diterima konsumen
app.post('/api/kurir/selesai', wajibKurir, (req, res) => {
  upload.single('foto')(req, res, async (errUpload) => {
    if (errUpload) {
      const teks =
        errUpload.code === 'LIMIT_FILE_SIZE'
          ? 'Ukuran foto maksimal 5 MB.'
          : errUpload.message === 'FORMAT'
            ? 'Format foto harus JPG, PNG, atau WEBP.'
            : 'Gagal mengupload foto.'
      return res.status(400).json({ pesan: teks })
    }

    const hapusFoto = () => {
      if (req.file) fs.promises.unlink(req.file.path).catch(() => {})
    }

    try {
      const kode = (req.body.kode || '').trim().toUpperCase()
      if (!kode) {
        hapusFoto()
        return res.status(400).json({ pesan: 'Kode wajib diisi.' })
      }
      if (!req.file) return res.status(400).json({ pesan: 'Foto wajib diupload.' })

      const [paket] = await pool.query('SELECT id, kode FROM paket WHERE kode = ?', [kode])
      if (paket.length === 0) {
        hapusFoto()
        return res.status(404).json({ pesan: 'Kode paket tidak ditemukan.' })
      }

      const [terakhir] = await pool.query(
        `SELECT wilayah_id, status, kurir_id
         FROM riwayat_tracking WHERE paket_id = ?
         ORDER BY waktu DESC, id DESC LIMIT 1`,
        [paket[0].id]
      )
      const last = terakhir[0]

      // Hanya kurir yang ditugaskan, dan hanya saat statusnya DISERAHKAN_KURIR
      if (!last || last.status !== 'DISERAHKAN_KURIR' || last.kurir_id !== req.user.id) {
        hapusFoto()
        return res.status(409).json({ pesan: 'Paket ini tidak sedang ditugaskan kepada Anda.' })
      }

      await pool.query(
        `INSERT INTO riwayat_tracking (paket_id, wilayah_id, status, kurir_id, foto)
         VALUES (?, ?, 'SELESAI', ?, ?)`,
        [paket[0].id, last.wilayah_id, req.user.id, req.file.filename]
      )

      res.json({ pesan: `${paket[0].kode}: Barang telah diterima.` })
    } catch (err) {
      hapusFoto()
      errorServer(res, err)
    }
  })
})

app.listen(process.env.PORT, () => {
  console.log(`Backend jalan di http://localhost:${process.env.PORT}`)
})