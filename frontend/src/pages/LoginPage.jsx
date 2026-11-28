import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { apiFetch } from '../api'

function LoginPage({ onLogin }) {
  const navigate = useNavigate()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      const data = await apiFetch('/api/login', {
        method: 'POST',
        body: { username, password },
      })
      onLogin(data)
      navigate(data.admin.peran === 'kurir' ? '/kurir' : '/admin')
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="kartu form-login">
      <h1>Login Admin</h1>
      <form onSubmit={handleSubmit}>
        <label>Username</label>
        <input
          type="text"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
        />

        <label>Password</label>
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />

        {error && <p className="pesan pesan-error">{error}</p>}

        <button type="submit" className="btn btn-primary btn-penuh" disabled={loading}>
          {loading ? 'Memeriksa...' : 'Masuk'}
        </button>
      </form>

      <p className="catatan">
  Akun percobaan: <code>admin-medan</code> atau <code>kurir-medan-1</code> / <code>123456</code>
</p>
    </div>
  )
}

export default LoginPage