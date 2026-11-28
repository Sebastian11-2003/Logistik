import bcrypt from 'bcryptjs'
import pool from './db.js'

const daftarKurir = [
  { username: 'kurir-medan-1', password: '123456', nama: 'Budi', wilayah: 'Medan' },
  { username: 'kurir-medan-2', password: '123456', nama: 'Dewi', wilayah: 'Medan' },
  { username: 'kurir-bandung-1', password: '123456', nama: 'Agus', wilayah: 'Bandung' },
  { username: 'kurir-makassar-1', password: '123456', nama: 'Bas', wilayah: 'Makassar' },
  { username: 'kurir-semarang-1', password: '123456', nama: 'Ilham', wilayah: 'Semarang' },
  { username: 'kurir-jakarta-1', password: '123456', nama: 'Asep', wilayah: 'Jakarta' },
]

for (const k of daftarKurir) {
  const [wil] = await pool.query('SELECT id FROM wilayah WHERE nama = ?', [k.wilayah])
  if (wil.length === 0) {
    console.log(`Wilayah ${k.wilayah} tidak ada, ${k.username} dilewati.`)
    continue
  }
  const hash = await bcrypt.hash(k.password, 10)
  await pool.query(
    'INSERT IGNORE INTO kurir (username, password_hash, nama, wilayah_id) VALUES (?, ?, ?, ?)',
    [k.username, hash, k.nama, wil[0].id]
  )
  console.log(`Kurir ${k.username} (${k.nama}, ${k.wilayah}) siap.`)
}

await pool.end()