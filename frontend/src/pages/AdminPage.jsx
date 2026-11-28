import { useState, useEffect } from 'react'
import Barcode from 'react-barcode'
import { apiFetch } from '../api'
import { formatWaktu, teksStatus } from '../utils'

function AdminPage({ admin, onSesiHabis }) {
  const [daftarPaket, setDaftarPaket] = useState([])
  const [daftarWilayah, setDaftarWilayah] = useState([])
  const [daftarKurir, setDaftarKurir] = useState([])
  const [versi, setVersi] = useState(0)
  const [pesan, setPesan] = useState(null)

  const [kodeTerima, setKodeTerima] = useState('')
  const [pengirim, setPengirim] = useState('')
  const [penerima, setPenerima] = useState('')
  const [kodeBarcode, setKodeBarcode] = useState('')
  const [tujuanPilihan, setTujuanPilihan] = useState({}) // { kodePaket: idWilayah }
  const [kurirPilihan, setKurirPilihan] = useState({}) // { kodePaket: idKurir }

  function tangani(err) {
    if (err.status === 401) {
      onSesiHabis()
      return
    }
    setPesan({ tipe: 'error', teks: err.message })
  }

  // Muat daftar wilayah dan kurir sekali
  useEffect(() => {
    apiFetch('/api/wilayah')
      .then(setDaftarWilayah)
      .catch((err) => {
        if (err.status === 401) onSesiHabis()
        else setPesan({ tipe: 'error', teks: 'Gagal memuat wilayah: ' + err.message })
      })

    apiFetch('/api/admin/kurir')
      .then(setDaftarKurir)
      .catch((err) => {
        if (err.status === 401) onSesiHabis()
        else setPesan({ tipe: 'error', teks: 'Gagal memuat kurir: ' + err.message })
      })
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // Muat daftar paket setiap `versi` berubah
  useEffect(() => {
    apiFetch('/api/admin/paket')
      .then(setDaftarPaket)
      .catch((err) => {
        if (err.status === 401) onSesiHabis()
        else setPesan({ tipe: 'error', teks: err.message })
      })
  }, [versi]) // eslint-disable-line react-hooks/exhaustive-deps

  // Satu fungsi untuk semua aksi admin
  async function kirimAksi(kode, aksi, tambahan = {}) {
    try {
      const data = await apiFetch('/api/admin/aksi', {
        method: 'POST',
        body: { kode, aksi, ...tambahan },
      })
      setPesan({ tipe: 'sukses', teks: data.pesan })
      setVersi((v) => v + 1)
      return true
    } catch (err) {
      tangani(err)
      return false
    }
  }

  async function handleTerimaKode(e) {
    e.preventDefault()
    if (!kodeTerima.trim()) return
    const ok = await kirimAksi(kodeTerima, 'TERIMA')
    if (ok) setKodeTerima('')
  }

  function handleKirim(kode) {
    const tujuanId = tujuanPilihan[kode]
    if (!tujuanId) {
      setPesan({ tipe: 'error', teks: 'Pilih wilayah tujuan dulu.' })
      return
    }
    kirimAksi(kode, 'KIRIM', { tujuanId: Number(tujuanId) })
  }

  function handleSerahkan(kode) {
    const kurirId = kurirPilihan[kode]
    if (!kurirId) {
      setPesan({ tipe: 'error', teks: 'Pilih kurir dulu.' })
      return
    }
    kirimAksi(kode, 'SERAHKAN', { kurirId: Number(kurirId) })
  }

  async function handleBuatPaket(e) {
    e.preventDefault()
    if (!pengirim.trim() || !penerima.trim()) {
      setPesan({ tipe: 'error', teks: 'Nama pengirim dan penerima wajib diisi.' })
      return
    }
    try {
      const data = await apiFetch('/api/admin/paket', {
        method: 'POST',
        body: { pengirim, penerima },
      })
      setPesan({ tipe: 'sukses', teks: data.pesan })
      setKodeBarcode(data.kode)
      setPengirim('')
      setPenerima('')
      setVersi((v) => v + 1)
    } catch (err) {
      tangani(err)
    }
  }

  // Tombol apa yang muncul untuk paket ini, bagi admin ini?
  function renderAksi(p) {
    const disini = p.wilayah === admin.wilayah

    // Sedang dikirim ke wilayah admin ini
    if (p.status === 'DIKIRIM' && p.tujuan === admin.wilayah) {
      return (
        <button className="btn btn-primary btn-kecil" onClick={() => kirimAksi(p.kode, 'TERIMA')}>
          Terima paket
        </button>
      )
    }

    // Paket ada di wilayah ini: proses, kirim ke wilayah lain, atau serahkan ke kurir
    if (disini && (p.status === 'DITERIMA' || p.status === 'DIPROSES')) {
      return (
        <div className="aksi-kolom">
          <div className="aksi-kirim">
            {p.status === 'DITERIMA' && (
              <button
                className="btn btn-outline btn-kecil"
                onClick={() => kirimAksi(p.kode, 'PROSES')}
              >
                Proses
              </button>
            )}
            <select
              value={tujuanPilihan[p.kode] || ''}
              onChange={(e) => setTujuanPilihan({ ...tujuanPilihan, [p.kode]: e.target.value })}
            >
              <option value="">Pilih tujuan...</option>
              {daftarWilayah
                .filter((w) => w.nama !== admin.wilayah)
                .map((w) => (
                  <option key={w.id} value={w.id}>{w.nama}</option>
                ))}
            </select>
            <button className="btn btn-primary btn-kecil" onClick={() => handleKirim(p.kode)}>
              Kirim
            </button>
          </div>

          <div className="aksi-kirim">
            <select
              value={kurirPilihan[p.kode] || ''}
              onChange={(e) => setKurirPilihan({ ...kurirPilihan, [p.kode]: e.target.value })}
            >
              <option value="">Pilih kurir...</option>
              {daftarKurir.map((k) => (
                <option key={k.id} value={k.id}>{k.nama}</option>
              ))}
            </select>
            <button className="btn btn-primary btn-kecil" onClick={() => handleSerahkan(p.kode)}>
              Serahkan ke kurir
            </button>
          </div>
        </div>
      )
    }

    if (p.status === 'DISERAHKAN_KURIR') {
      return <span className="catatan">Menunggu kurir {p.kurir}</span>
    }
    if (p.status === 'SELESAI') {
      return <span className="catatan">✔ Selesai</span>
    }
    return <span className="catatan">-</span>
  }

  return (
    <div className="admin">
      <h1>Dashboard Admin {admin.wilayah}</h1>

      {pesan && <p className={`pesan pesan-${pesan.tipe}`}>{pesan.teks}</p>}

      <div className="grid-2">
        <div className="kartu">
          <h3>📥 Terima paket (scan/ketik)</h3>
          <p className="catatan">
            Hanya bisa untuk paket yang sedang dikirim ke {admin.wilayah}.
          </p>
          <form onSubmit={handleTerimaKode} className="form-kolom">
            <input
              type="text"
              placeholder="Kode resi"
              value={kodeTerima}
              onChange={(e) => setKodeTerima(e.target.value)}
            />
            <button type="submit" className="btn btn-primary">Terima di {admin.wilayah}</button>
          </form>
        </div>

        <div className="kartu">
          <h3>➕ Daftarkan paket baru</h3>
          <form onSubmit={handleBuatPaket} className="form-kolom">
            <input
              type="text"
              placeholder="Nama pengirim"
              value={pengirim}
              onChange={(e) => setPengirim(e.target.value)}
            />
            <input
              type="text"
              placeholder="Nama penerima"
              value={penerima}
              onChange={(e) => setPenerima(e.target.value)}
            />
            <button type="submit" className="btn btn-primary">Buat paket</button>
          </form>
        </div>
      </div>

      {kodeBarcode && (
        <div className="kartu barcode-box">
          <h3>Barcode: {kodeBarcode}</h3>
          <Barcode value={kodeBarcode} />
          <div className="aksi">
            <button className="btn btn-outline" onClick={() => window.print()}>Cetak</button>
            <button className="btn btn-outline" onClick={() => setKodeBarcode('')}>Tutup</button>
          </div>
        </div>
      )}

      <div className="kartu">
        <h3>Daftar semua paket</h3>
        <div className="tabel-wrap">
          <table>
            <thead>
              <tr>
                <th>Kode</th>
                <th>Pengirim → Penerima</th>
                <th>Status terakhir</th>
                <th>Aksi</th>
                <th>Barcode</th>
              </tr>
            </thead>
            <tbody>
              {daftarPaket.map((p) => (
                <tr key={p.kode}>
                  <td>{p.kode}</td>
                  <td>{p.pengirim} → {p.penerima}</td>
                  <td>
                    {teksStatus(p)}
                    <br />
                    <span className="catatan">{formatWaktu(p.waktu)}</span>
                  </td>
                  <td>{renderAksi(p)}</td>
                  <td>
                    <button
                      className="btn btn-outline btn-kecil"
                      onClick={() => setKodeBarcode(p.kode)}
                    >
                      Lihat
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}

export default AdminPage