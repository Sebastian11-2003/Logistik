// Meniru tabel "admin" di database nanti
export const daftarAdmin = [
  { username: 'admin-jakarta', password: '123456', wilayah: 'Jakarta' },
  { username: 'admin-medan', password: '123456', wilayah: 'Medan' },
  { username: 'admin-surabaya', password: '123456', wilayah: 'Surabaya' },
]

// Meniru tabel "paket" + "riwayat_tracking" di database nanti
export const paketAwal = [
  {
    kode: 'LOG12345',
    pengirim: 'Budi',
    penerima: 'Siti',
    riwayat: [
      { wilayah: 'Jakarta', waktu: '2026-11-18T09:15:00' },
      { wilayah: 'Medan', waktu: '2026-11-19T14:30:00' },
    ],
  },
  {
    kode: 'LOG78910',
    pengirim: 'Andi',
    penerima: 'Rina',
    riwayat: [{ wilayah: 'Surabaya', waktu: '2026-11-19T07:10:00' }],
  },
]