'use client'

import { useState } from 'react'
import { useLang } from '../i18n/lang'

// Saves kept on the admin's account, shown in the saves dialog only when
// this browser is signed in at /admin/login.
export default function AccountSaves({ account, formatDate, onLoaded }) {
  const { t } = useLang()
  const [busyId, setBusyId] = useState(null)
  const [error, setError] = useState(null)

  const run = async (id, action) => {
    setBusyId(id)
    setError(null)
    try {
      await action()
    } catch (e) {
      setError(e.message)
    } finally {
      setBusyId(null)
    }
  }

  const handleLoad = (id) => run(id, async () => { await account.load(id); onLoaded() })
  const handleDelete = (save) => {
    if (!window.confirm(t('Supprimer « {name} » du compte ?', { name: save.name }))) return
    run(save.id, () => account.remove(save.id))
  }

  return (
    <section className="account-saves" aria-labelledby="account-saves-title">
      <h3 className="account-saves-title" id="account-saves-title">☁ {t('Sur mon compte')}</h3>
      {error && <div className="modal-import-error" role="alert">⚠ {t(error)}</div>}
      {account.saves.length === 0 ? (
        <div className="modal-empty">{t('Aucune partie sur le compte. Envoyez-en une avec ☁.')}</div>
      ) : (
        <div className="saves-list">
          {account.saves.map(save => (
            <div key={save.id} className="save-row">
              <div className="save-info">
                <div className="save-name">{save.name}</div>
                <div className="save-meta">{formatDate(save.updatedAt)}</div>
              </div>
              <div className="save-btns">
                <button type="button" className="save-load-btn" disabled={busyId !== null} onClick={() => handleLoad(save.id)}>
                  {busyId === save.id ? t('Chargement…') : t('Charger')}
                </button>
                <button type="button" className="icon-btn danger" disabled={busyId !== null} onClick={() => handleDelete(save)}
                  aria-label={t('Supprimer {name}', { name: save.name })} title={t('Supprimer')}>✕</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
