export function formatWaktu(iso) {
  return new Date(iso).toLocaleString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

// Mengubah data riwayat jadi kalimat
export function teksStatus(item) {
  if (item.status === 'DITERIMA') return `Pesanan telah diterima di ${item.wilayah}`
  if (item.status === 'DIPROSES') return `Pesanan diproses di ${item.wilayah}`
  if (item.status === 'DIKIRIM') return `Pesanan akan dikirim dari ${item.wilayah} ke ${item.tujuan}`
  if (item.status === 'DISERAHKAN_KURIR') return `Paket sudah diserahkan ke kurir ${item.kurir} (${item.wilayah})`
  if (item.status === 'SELESAI') return 'Barang telah diterima'
  return item.wilayah
}