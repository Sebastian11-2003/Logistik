import { useState } from 'react'
import Barcode from 'react-barcode'
import { apiFetch, API_URL } from '../api'
import { formatWaktu, teksStatus } from '../utils'


function HomePage() {
  const [kode, setKode] = useState('')
  const [paket, setPaket] = useState(null)
  const [sudahCari, setSudahCari] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(e) {
    e.preventDefault()
    const kodeBersih = kode.trim().toUpperCase()
    if (!kodeBersih) return

    setLoading(true)
    setError('')
    setPaket(null)

    try {
      const data = await apiFetch(`/api/paket/${encodeURIComponent(kodeBersih)}`)
      setPaket(data)
    } catch (err) {
      // 404 = paket memang tidak ada, bukan error sistem
      if (err.status !== 404) setError(err.message)
    } finally {
      setSudahCari(true)
      setLoading(false)
    }
  }

  // Urutan terbaru di atas
  const riwayatTerbaru = paket ? [...paket.riwayat].reverse() : []
  const posisiTerakhir = riwayatTerbaru[0]

  return (
    <section className="hero">
      <span className="hero-label">Pelacakan paket</span>
      <h1>Lacak Paket Anda</h1>
      <p className="subjudul">Masukkan kode resi untuk melihat posisi paket.</p>

      <form className="form-cari" onSubmit={handleSubmit}>
        <input
          type="text"
          placeholder="Contoh: LOG12345"
          value={kode}
          onChange={(e) => setKode(e.target.value)}
        />
        <button type="submit" className="btn btn-primary" disabled={loading}>
          {loading ? 'Mencari...' : 'Cari'}
        </button>
      </form>

      {error && <p className="pesan pesan-error">{error}</p>}

      {sudahCari && !paket && !error && (
        <p className="pesan pesan-error">Paket tidak ditemukan. Periksa kembali kode resi Anda.</p>
      )}

      {paket && (
        <div className="kartu hasil">
          <div className="hasil-atas">
            <div>
              <p className="label">Kode Resi</p>
              <h2>{paket.kode}</h2>
              <p className="label">Pengirim → Penerima</p>
              <p>{paket.pengirim} → {paket.penerima}</p>
            </div>
            <Barcode value={paket.kode} height={60} width={1.6} fontSize={14} />
          </div>

          <div className="status-box">
            <p className="label">Status terakhir</p>
            <p className="status">📍 {teksStatus(posisiTerakhir)}</p>
            <p className="label">{formatWaktu(posisiTerakhir.waktu)}</p>
          </div>

          <h3>Riwayat Perjalanan</h3>
          <ul className="timeline">
            {riwayatTerbaru.map((item, index) => (
              <li key={index}>
                <strong>{teksStatus(item)}</strong>
                <span>{formatWaktu(item.waktu)}</span>
                {item.foto && (
                  <img
                    className="foto-bukti"
                    src={`${API_URL}/uploads/${item.foto}`}
                    alt="Foto bukti barang diterima"
                  />
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  )
}

export default HomePage