import { beforeEach, describe, expect, test, vi } from 'vitest'

const auth = vi.hoisted(() => ({ user: null }))
const store = vi.hoisted(() => ({ listSaves: vi.fn(), createSave: vi.fn(), getSave: vi.fn(), deleteSave: vi.fn() }))
vi.mock('@/lib/auth', () => ({ getCurrentUser: async () => auth.user }))
vi.mock('@/lib/qpub-saves', () => store)

const { GET, POST } = await import('./route')
const one = await import('./[id]/route')

const SITE = 'https://whutmovie.test'
const data = { teams: [{ name: 'Bières' }], rounds: [{ type: 'synopsis', questions: [] }] }
const post = (body, origin = SITE) => new Request(`${SITE}/api/qpub/saves`, {
  method: 'POST', headers: { 'content-type': 'application/json', ...(origin ? { origin } : {}) }, body: JSON.stringify(body),
})
const params = (id) => ({ params: Promise.resolve({ id }) })

beforeEach(() => {
  auth.user = null
  Object.values(store).forEach(fn => fn.mockReset())
})

describe('account saves', () => {
  test('say "not signed in" to anyone without an admin session', async () => {
    const res = await GET(new Request(`${SITE}/api/qpub/saves`))
    expect(res.status).toBe(401)
    expect(store.listSaves).not.toHaveBeenCalled()
  })

  test('list only the signed-in admin\'s saves', async () => {
    auth.user = { id: 'u1' }
    store.listSaves.mockResolvedValue([{ id: 's1', name: 'Soirée' }])
    const res = await GET(new Request(`${SITE}/api/qpub/saves`))
    expect(await res.json()).toEqual({ saves: [{ id: 's1', name: 'Soirée' }] })
    expect(store.listSaves).toHaveBeenCalledWith('u1')
  })

  test('refuse a save sent from another site, even with the session cookie', async () => {
    auth.user = { id: 'u1' }
    expect((await POST(post({ name: 'x', data }, 'https://evil.test'))).status).toBe(403)
    expect((await POST(post({ name: 'x', data }, null))).status).toBe(403)
    expect(store.createSave).not.toHaveBeenCalled()
  })

  test('store a valid save on the admin\'s account', async () => {
    auth.user = { id: 'u1' }
    store.createSave.mockResolvedValue({ id: 's1', name: 'Soirée' })
    const res = await POST(post({ name: 'Soirée', data }))
    expect(res.status).toBe(201)
    expect(store.createSave).toHaveBeenCalledWith('u1', { name: 'Soirée', data })
  })

  test('refuse a broken save and say when the account is full', async () => {
    auth.user = { id: 'u1' }
    expect((await POST(post({ name: 'x', data: {} }))).status).toBe(400)
    store.createSave.mockResolvedValue(null)
    expect((await POST(post({ name: 'x', data }))).status).toBe(409)
  })

  test('read and delete one save, scoped to the admin', async () => {
    auth.user = { id: 'u1' }
    store.getSave.mockResolvedValue(null)
    expect((await one.GET(new Request(`${SITE}/api/qpub/saves/cabc1234567`), params('cabc1234567'))).status).toBe(404)
    expect(store.getSave).toHaveBeenCalledWith('u1', 'cabc1234567')
    store.deleteSave.mockResolvedValue(true)
    const del = new Request(`${SITE}/api/qpub/saves/cabc1234567`, { method: 'DELETE', headers: { origin: SITE } })
    expect((await one.DELETE(del, params('cabc1234567'))).status).toBe(200)
    expect(store.deleteSave).toHaveBeenCalledWith('u1', 'cabc1234567')
  })

  test('reject ids that are not save ids before touching the database', async () => {
    auth.user = { id: 'u1' }
    expect((await one.GET(new Request(`${SITE}/x`), params('../../etc'))).status).toBe(404)
    expect(store.getSave).not.toHaveBeenCalled()
  })
})
