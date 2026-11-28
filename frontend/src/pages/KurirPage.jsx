import { useState, useEffect } from 'react'
import { apiFetch } from '../api'
import { formatWaktu } from '../utils'

// Satu kartu = satu paket yang harus diantar
function KartuTugas({ tugas, onSelesai }) {
  const [file, setFile] = useState(null)
  const [preview, setPreview] = useState('')
  const [loading, setLoading] = useState(false)

  // Buat gambar pratinjau dari file yang dipilih, lalu bersihkan saat tidak dipakai
  useEffect(() => {
    if (!file) {
      setPreview('')
      return
    }
    const url = URL.createObjectURL(file)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [file])

  async function handleKonfirmasi() {
    setLoading(true)
    await onSelesai(tugas.kode, file)
    setLoading(false)
  }

  return (
    <div className="kartu">
      <h3>{tugas.kode}</h3>
      <p className="label">Pengirim → Penerima</p>
      <p>{tugas.pengirim} → {tugas.penerima}</p>
      <p className="catatan">Ditugaskan: {formatWaktu(tugas.waktu)}</p>

      <label>Foto barang di tempat konsumen</label>
      <input
        type="file"
        accept="image/*"
        capture="environment"
        onChange={(e) => setFile(e.target.files[0] || null)}
      />

      {preview && <img className="foto-bukti" src={preview} alt="Pratinjau foto" />}

      <button
        className="btn btn-primary btn-penuh"
        disabled={!file || loading}
        onClick={handleKonfirmasi}
      >
        {loading ? 'Mengupload...' : 'Barang sudah diterima konsumen'}
      </button>
    </div>
  )
}

function KurirPage({ kurir, onSesiHabis }) {
  const [daftarTugas, setDaftarTugas] = useState([])
  const [versi, setVersi] = useState(0)
  const [pesan, setPesan] = useState(null)

  useEffect(() => {
    apiFetch('/api/kurir/tugas')
      .then(setDaftarTugas)
      .catch((err) => {
        if (err.status === 401) onSesiHabis()
        else setPesan({ tipe: 'error', teks: err.message })
      })
  }, [versi]) // eslint-disable-line react-hooks/exhaustive-deps

  async function handleSelesai(kode, file) {
    // FormData = "amplop" yang bisa memuat teks dan file sekaligus
    const form = new FormData()
    form.append('kode', kode)
    form.append('foto', file)

    try {
      const data = await apiFetch('/api/kurir/selesai', { method: 'POST', body: form })
      setPesan({ tipe: 'sukses', teks: data.pesan })
      setVersi((v) => v + 1)
    } catch (err) {
      if (err.status === 401) onSesiHabis()
      else setPesan({ tipe: 'error', teks: err.message })
    }
  }

  return (
    <div className="admin">
      <h1>Tugas Kurir {kurir.nama}</h1>
      <p className="catatan">Wilayah {kurir.wilayah}</p>

      {pesan && <p className={`pesan pesan-${pesan.tipe}`}>{pesan.teks}</p>}

      {daftarTugas.length === 0 && (
        <div className="kartu">
          <p>Belum ada paket yang ditugaskan kepada Anda.</p>
        </div>
      )}

      {daftarTugas.map((t) => (
        <KartuTugas key={t.kode} tugas={t} onSelesai={handleSelesai} />
      ))}
    </div>
  )
}

export default KurirPage