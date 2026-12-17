'use client'

import { useLang } from '../i18n/lang'

// Adds a saved game's rounds to the current one. Locked once done, so a
// second press can't add them twice; reopening the dialog allows it again.
export default function AddSaveButton({ isAdded, isBusy = false, disabled = false, onClick }) {
  const { t } = useLang()
  return (
    <button type="button" className={`save-add-btn ${isAdded ? 'is-done' : ''}`} disabled={disabled || isBusy || isAdded} onClick={onClick}>
      {isAdded ? `✓ ${t('Ajouté')}` : isBusy ? t('Ajout…') : `+ ${t('Ajouter')}`}
    </button>
  )
}
