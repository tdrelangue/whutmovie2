import { useState } from 'react'
import { DEFAULT_VIDEO_SETTINGS, ZOOM_RANGE, questionYouTubeIds } from '../utils'
import VideoBox from '../game/VideoBox'
import { useLang } from '../i18n/lang'

// First YouTube video of the game, used as a live sample while tuning.
function firstGameVideo(rounds) {
  for (const round of rounds) {
    for (const q of round.questions) {
      const [id] = questionYouTubeIds(q)
      if (id) return `https://youtu.be/${id}`
    }
  }
  return null
}

/**
 * Video settings, saved with the game: how much YouTube's frame is cropped
 * (enough to hide its title and logo) and the optional 🍺 badge over the
 * pause symbol YouTube shows for ~3 s after each start.
 * Changes apply live so the sample shows the result straight away.
 */
export default function VideoSettingsModal({ settings, onChange, rounds, onClose }) {
  const { t } = useLang()
  const [initial] = useState(settings)
  const sample = firstGameVideo(rounds)

  const handleCancel = () => {
    onChange(initial)
    onClose()
  }

  return (
    <div className="modal-overlay" onClick={handleCancel}>
      <div className="modal-box points-modal-box" style={{ width: 'min(720px, 94vw)' }} onClick={e => e.stopPropagation()}>
        <div className="modal-head">
          <span className="modal-title">🎬 {t('Réglages vidéo')}</span>
          <button className="icon-btn" onClick={handleCancel} aria-label={t('Fermer')}>✕</button>
        </div>
        <div className="points-rows">
          <label className="points-row">
            <span>{t('Recadrage YouTube : {zoom}×', { zoom: settings.zoom.toFixed(2) })}</span>
            <input type="range" min={ZOOM_RANGE.min} max={ZOOM_RANGE.max} step={ZOOM_RANGE.step}
              value={settings.zoom}
              onChange={e => onChange({ ...settings, zoom: Number(e.target.value) })} />
          </label>
          <p className="points-mode-hint">
            {t('Agrandit la vidéo pour couper le titre et le logo YouTube. 1,35× suffit d\'habitude ; augmentez si un bout de titre dépasse encore.')}
          </p>
          <label className="points-row">
            <input type="checkbox" checked={settings.hasBadge}
              onChange={e => onChange({ ...settings, hasBadge: e.target.checked })} />
            <span>{t('Cacher le symbole pause de YouTube avec un badge 🍺 (3 s au lancement)')}</span>
          </label>
          {sample ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <span className="points-mode-hint">{t('Aperçu avec la première vidéo du jeu (cliquez pour lancer) :')}</span>
              <VideoBox link={sample} />
            </div>
          ) : (
            <p className="points-mode-hint">{t('Ajoutez un lien YouTube à une question pour voir un aperçu ici.')}</p>
          )}
        </div>
        <div className="save-prompt-btns">
          <button className="save-confirm-btn" onClick={onClose}>✓ OK</button>
          <button className="sl-btn" onClick={() => onChange(DEFAULT_VIDEO_SETTINGS)}>{t('Valeurs par défaut')}</button>
          <button className="sl-btn" onClick={handleCancel}>{t('Annuler')}</button>
        </div>
      </div>
    </div>
  )
}
