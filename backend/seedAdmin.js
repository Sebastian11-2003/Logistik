import bcrypt from 'bcryptjs'
import pool from './db.js'

// Mau tambah wilayah/admin baru? Tinggal tambah satu baris di sini lalu jalankan ulang file ini.
const daftarAdmin = [
  { username: 'admin-jakarta', password: '123456', wilayah: 'Jakarta' },
  { username: 'admin-medan', password: '123456', wilayah: 'Medan' },
  { username: 'admin-surabaya', password: '123456', wilayah: 'Surabaya' },
  { username: 'admin-bandung', password: '123456', wilayah: 'Bandung' },
  { username: 'admin-semarang', password: '123456', wilayah: 'Semarang' },
  { username: 'admin-makassar', password: '123456', wilayah: 'Makassar' },
]

for (const a of daftarAdmin) {
  await pool.query('INSERT IGNORE INTO wilayah (nama) VALUES (?)', [a.wilayah])
  const [wil] = await pool.query('SELECT id FROM wilayah WHERE nama = ?', [a.wilayah])

  const hash = await bcrypt.hash(a.password, 10)
  await pool.query(
    'INSERT IGNORE INTO admin (username, password_hash, wilayah_id) VALUES (?, ?, ?)',
    [a.username, hash, wil[0].id]
  )
  console.log(`Admin ${a.username} (${a.wilayah}) siap.`)
}

await pool.end()