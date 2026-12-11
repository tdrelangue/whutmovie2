'use client'

import { useCallback, useEffect, useState } from 'react'

const API = '/api/qpub/saves'

async function request(url, options) {
  const res = await fetch(url, { ...options, headers: { 'content-type': 'application/json', ...options?.headers } })
  const body = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(body.error || 'Sauvegarde en ligne indisponible, réessayez.')
  return body
}

// Games saved on the admin's account. Nothing shows unless this browser is
// signed in at /admin/login: a 401 here simply means "no account", and the
// game offers no way to sign in (accounts for everyone come later).
export function useAccountSaves() {
  const [isSignedIn, setIsSignedIn] = useState(false)
  const [saves, setSaves] = useState([])

  const refresh = useCallback(async () => {
    try {
      const res = await fetch(API)
      if (!res.ok) { setIsSignedIn(false); setSaves([]); return }
      const body = await res.json()
      setIsSignedIn(true)
      setSaves(Array.isArray(body.saves) ? body.saves : [])
    } catch {
      setIsSignedIn(false)
    }
  }, [])

  useEffect(() => { refresh() }, [refresh])

  const upload = useCallback(async (name, data) => {
    await request(API, { method: 'POST', body: JSON.stringify({ name, data }) })
    await refresh()
  }, [refresh])

  const fetchData = useCallback(async (id) => (await request(`${API}/${encodeURIComponent(id)}`)).save, [])

  const remove = useCallback(async (id) => {
    await request(`${API}/${encodeURIComponent(id)}`, { method: 'DELETE' })
    await refresh()
  }, [refresh])

  return { isSignedIn, saves, refresh, upload, fetchData, remove }
}
