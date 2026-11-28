export const API_URL = 'http://localhost:3000'

export async function apiFetch(path, { method = 'GET', body } = {}) {
  const token = localStorage.getItem('token')
  const adalahForm = body instanceof FormData

  const headers = {}
  // Untuk FormData, browser mengatur Content-Type sendiri. Jangan diisi manual.
  if (body && !adalahForm) headers['Content-Type'] = 'application/json'
  if (token) headers.Authorization = `Bearer ${token}`

  let res
  try {
    res = await fetch(API_URL + path, {
      method,
      headers,
      body: body ? (adalahForm ? body : JSON.stringify(body)) : undefined,
    })
  } catch {
    throw new Error('Tidak bisa terhubung ke server. Pastikan backend menyala.')
  }

  let data = null
  try {
    data = await res.json()
  } catch {
    // respons bukan JSON, abaikan
  }

  if (!res.ok) {
    const err = new Error(data?.pesan || 'Terjadi kesalahan.')
    err.status = res.status
    throw err
  }

  return data
}