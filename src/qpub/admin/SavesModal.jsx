'use client'

import { useState } from 'react'
import { useLang } from '../i18n/lang'
import Modal from '../ui/Modal'
import AccountSaves from './AccountSaves'
import AddSaveButton from './AddSaveButton'

// Saved games: load one in place of the current game, or add the rounds of
// one or several to it.
export default function SavesModal({ roundCount, onGetSaves, onLoadSave, onAddSave, onDeleteSave, onExportSave, onImportSave, account, onClose }) {
  const { t, lang } = useLang()
  const [saves, setSaves] = useState(() => onGetSaves())
  const [importError, setImportError] = useState(false)
  const [uploadState, setUploadState] = useState({}) // save id → 'busy' | 'done' | error text

  const [added, setAdded] = useState({}) // save id → number of rounds added
  const addedCount = Object.values(added).reduce((sum, n) => sum + n, 0)

  const handleAdd = (id) => {
    const count = onAddSave(id)
    setAdded(a => ({ ...a, [id]: count }))
  }
  const handleAccountAdd = async (id) => {
    const count = await account.add(id)
    setAdded(a => ({ ...a, [id]: count }))
  }

  const handleUpload = async (id) => {
    setUploadState(s => ({ ...s, [id]: 'busy' }))
    try {
      await account.uploadLocal(id)
      setUploadState(s => ({ ...s, [id]: 'done' }))
    } catch (e) {
      setUploadState(s => ({ ...s, [id]: e.message }))
    }
  }

  const handleDelete = (id) => {
    onDeleteSave(id)
    setSaves(onGetSaves())
  }

  const handleImport = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    try {
      await onImportSave(file)
      setImportError(false)
      setSaves(onGetSaves())
    } catch {
      setImportError(true)
    }
  }

  const fmt = (iso) => new Date(iso).toLocaleString(lang === 'en' ? 'en-GB' : 'fr-FR', {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  })

  return (
    <Modal title={<>📂 {t('Sauvegardes')}</>} onClose={onClose} closeLabel={t('Fermer')}
      headActions={
        <label className="sl-btn sm">
          ⬆ {t('Importer')}
          <input type="file" accept="application/json,.json" onChange={handleImport} hidden />
        </label>
      }>
        <p className={`saves-hint ${addedCount > 0 ? 'is-done' : ''}`} role="status">
          {addedCount > 0
            ? `✓ ${t(addedCount === 1 ? '{n} round ajouté' : '{n} rounds ajoutés', { n: addedCount })} · ${t(roundCount === 1 ? '{n} round' : '{n} rounds', { n: roundCount })} ${t('dans votre partie. Pensez à sauvegarder.')}`
            : t('« Charger » remplace votre partie. « + Ajouter » met ses rounds à la suite des vôtres.')}
        </p>
        {account.isSignedIn && (
          <AccountSaves account={account} formatDate={fmt} added={added} onAdd={handleAccountAdd} onLoaded={onClose} />
        )}
        {account.isSignedIn && <h3 className="account-saves-title">💻 {t('Dans ce navigateur')}</h3>}
        {importError && (
          <div className="modal-import-error">{t('⚠ Fichier de sauvegarde invalide ou corrompu.')}</div>
        )}
        {saves.length === 0 ? (
          <div className="modal-empty">{t('Aucune sauvegarde pour l\'instant.')}</div>
        ) : (
          <div className="saves-list">
            {saves.slice().reverse().map(s => (
              <div key={s.id} className="save-row">
                <div className="save-info">
                  <div className="save-name">{s.name}</div>
                  <div className="save-meta">
                    {fmt(s.savedAt)} · {t(s.data.teams.length === 1 ? '{n} équipe' : '{n} équipes', { n: s.data.teams.length })} · {t(s.data.rounds.length === 1 ? '{n} round' : '{n} rounds', { n: s.data.rounds.length })}
                  </div>
                </div>
                <div className="save-btns">
                  <button className="save-load-btn" onClick={() => { onLoadSave(s.id); onClose() }}>
                    {t('Charger')}
                  </button>
                  <AddSaveButton isAdded={s.id in added} disabled={s.data.rounds.length === 0} onClick={() => handleAdd(s.id)} />
                  {account.isSignedIn && (
                    <button type="button" className="icon-btn" disabled={uploadState[s.id] === 'busy' || uploadState[s.id] === 'done'}
                      onClick={() => handleUpload(s.id)} aria-label={t('Envoyer {name} sur le compte', { name: s.name })}
                      title={uploadState[s.id] && uploadState[s.id] !== 'busy' && uploadState[s.id] !== 'done' ? t(uploadState[s.id]) : t('Envoyer sur le compte')}>
                      {uploadState[s.id] === 'done' ? '✓' : uploadState[s.id] && uploadState[s.id] !== 'busy' ? '⚠' : '☁'}
                    </button>
                  )}
                  <button className="icon-btn" onClick={() => onExportSave(s.id)} title={t('Exporter en fichier')}>
                    ⬇
                  </button>
                  <button className="icon-btn danger" onClick={() => handleDelete(s.id)} title={t('Supprimer')}>
                    ✕
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
    </Modal>
  )
}
