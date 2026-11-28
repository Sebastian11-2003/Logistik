import { useState } from 'react'
import { Routes, Route, Link, Navigate, useNavigate } from 'react-router-dom'
import HomePage from './pages/HomePage'
import LoginPage from './pages/LoginPage'
import AdminPage from './pages/AdminPage'
import KurirPage from './pages/KurirPage'
import './App.css'

function App() {
  const navigate = useNavigate()
  // Tema awal dibaca dari <html data-theme="...">, yang sudah diatur skrip di index.html
const [tema, setTema] = useState(
  () => document.documentElement.getAttribute('data-theme') || 'light'
)

function gantiTema() {
  const baru = tema === 'dark' ? 'light' : 'dark'
  document.documentElement.setAttribute('data-theme', baru)
  try {
    localStorage.setItem('tema', baru)
  } catch {
    // penyimpanan diblokir browser, abaikan (tema tetap berganti, hanya tidak diingat)
  }
  setTema(baru)
}

  // "admin" berisi akun yang login (admin atau kurir). null = belum login
  const [admin, setAdmin] = useState(() => {
    try {
      const simpan = localStorage.getItem('admin')
      const token = localStorage.getItem('token')
      const data = simpan && token ? JSON.parse(simpan) : null
      return data && data.peran ? data : null // data login lama (tanpa peran) dianggap tidak valid
    } catch {
      return null
    }
  })

  function handleLogin(data) {
    localStorage.setItem('token', data.token)
    localStorage.setItem('admin', JSON.stringify(data.admin))
    setAdmin(data.admin)
  }

  function handleLogout(tujuan = '/') {
    localStorage.removeItem('token')
    localStorage.removeItem('admin')
    setAdmin(null)
    navigate(tujuan)
  }

  const adalahKurir = admin?.peran === 'kurir'

  return (
    <>
      <header className="header">
  <Link to="/" className="logo">
    <span className="logo-ikon">📦</span> SVP Logistik
  </Link>

  <div className="header-kanan">
    <button
  className="btn-tema"
  onClick={gantiTema}
  aria-label={tema === 'dark' ? 'Ganti ke mode terang' : 'Ganti ke mode gelap'}
  title={tema === 'dark' ? 'Mode terang' : 'Mode gelap'}
>
  {/* Ikon matahari (tampil saat mode gelap) */}
  <svg
    className="ikon ikon-matahari"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
  </svg>

  {/* Ikon bulan (tampil saat mode terang) */}
  <svg
    className="ikon ikon-bulan"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
  </svg>
</button>

    {admin ? (
      <>
        <span className="info-admin">
          {adalahKurir ? `Kurir ${admin.nama}` : 'Admin'} {admin.wilayah}
        </span>
        <Link to={adalahKurir ? '/kurir' : '/admin'} className="btn btn-outline">Dashboard</Link>
        <button className="btn btn-danger" onClick={() => handleLogout()}>Logout</button>
      </>
    ) : (
      <Link to="/login" className="btn btn-primary">LOGIN ADMIN</Link>
    )}
  </div>
</header>

      <main className="konten">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/login" element={<LoginPage onLogin={handleLogin} />} />
          <Route
            path="/admin"
            element={
              admin?.peran === 'admin' ? (
                <AdminPage admin={admin} onSesiHabis={() => handleLogout('/login')} />
              ) : (
                <Navigate to="/login" replace />
              )
            }
          />
          <Route
            path="/kurir"
            element={
              adalahKurir ? (
                <KurirPage kurir={admin} onSesiHabis={() => handleLogout('/login')} />
              ) : (
                <Navigate to="/login" replace />
              )
            }
          />
          <Route path="*" element={<p>Halaman tidak ditemukan.</p>} />
        </Routes>
      </main>
    </>
  )
}

export default App