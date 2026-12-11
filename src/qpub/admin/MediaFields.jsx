import { useEffect, useState } from 'react'
import { getYouTubeId } from '../utils'
import { imageFileToDataUrl, saveLocalVideo } from '../media/local-media'
import { useLang } from '../i18n/lang'

/**
 * A question's video: a YouTube link (what normally plays, nothing is
 * downloaded), and optionally a file from this computer, which plays
 * instead when present. That file stays in this browser only.
 * `field` is one entry of VIDEO_FIELDS; `onPatch` receives question fields.
 */
export function VideoFieldEditor({ label, icon, noun, question, field, onPatch }) {
  const { t } = useLang()
  const link = question[field.link] || ''
  const fileUrl = question[field.url]
  const fileName = question[field.name]
  const [draftLink, setDraftLink] = useState(link)
  const [fileError, setFileError] = useState(null)

  useEffect(() => { setDraftLink(link) }, [link])

  const isDraftValid = Boolean(getYouTubeId(draftLink))
  const isFileMissing = !fileUrl && Boolean(fileName)

  const commitLink = () => {
    if (draftLink !== link) onPatch({ [field.link]: draftLink.trim() })
  }

  const handlePickFile = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setFileError(null)
    try {
      const { key, url } = await saveLocalVideo(file)
      onPatch({ [field.url]: url, [field.name]: file.name, [field.key]: key })
    } catch {
      setFileError(t('Impossible de garder {file} dans ce navigateur.', { file: file.name }))
    }
  }

  const handleRemoveFile = () => onPatch({ [field.url]: null, [field.name]: '', [field.key]: null })

  return (
    <div className="qi-row">
      <span className="lbl">{label}</span>
      <div className="video-field-row">
        <input type="text" className="qi-input link-input" placeholder={t('Lien YouTube…')}
          aria-label={t('{label} : lien YouTube', { label })}
          value={draftLink}
          onChange={e => setDraftLink(e.target.value)}
          onBlur={commitLink}
          onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); commitLink() } }} />
        <span className="video-field-or">{t('ou')}</span>
        <label className={`file-btn ${isFileMissing ? 'file-btn--missing' : ''}`}>
          {fileUrl ? `✓ ${fileName}` : isFileMissing ? t('⚠ {file} : à re-sélectionner', { file: fileName }) : t('{icon} {noun} de cet ordinateur…', { icon, noun })}
          <input type="file" accept="video/*" onChange={handlePickFile} hidden />
        </label>
        {(fileUrl || isFileMissing) && (
          <button type="button" className="icon-btn sm" title={t('Retirer le fichier')} onClick={handleRemoveFile}>✕</button>
        )}
      </div>
      {draftLink && !isDraftValid && <span className="url-warn">⚠ {t('Lien YouTube non reconnu')}</span>}
      {fileError && <span className="url-warn">⚠ {fileError}</span>}
      <VideoSourceHint hasFile={Boolean(fileUrl)} hasLink={isDraftValid} isFileMissing={isFileMissing} />
    </div>
  )
}

function VideoSourceHint({ hasFile, hasLink, isFileMissing }) {
  const { t } = useLang()
  if (hasFile) return <span className="link-priority-hint">{t('✓ Le fichier de cet ordinateur sera joué (gardé dans ce navigateur seulement)')}</span>
  if (hasLink && isFileMissing) return <span className="link-priority-hint">{t('Fichier absent ici : la vidéo YouTube sera jouée à la place')}</span>
  if (hasLink) return <span className="link-priority-hint">{t('✓ La vidéo YouTube sera jouée')}</span>
  return null
}

/** Poster image: shrunk and stored inside the game file, or a pasted image URL. */
export function PosterField({ question, onPatch }) {
  const { t } = useLang()
  const [error, setError] = useState(null)
  const posterUrl = question.posterUrl
  const isMissing = !posterUrl && Boolean(question.posterFileName)

  const handlePick = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setError(null)
    try {
      onPatch({ posterUrl: await imageFileToDataUrl(file), posterFileName: file.name })
    } catch {
      setError(t('Impossible de lire {file}.', { file: file.name }))
    }
  }

  const label = posterUrl
    ? `✓ ${question.posterFileName || t('Image')}`
    : isMissing ? t('⚠ {file} : à re-sélectionner', { file: question.posterFileName }) : t('📷 Choisir une image…')

  return (
    <>
      <label className={`file-btn ${isMissing ? 'file-btn--missing' : ''}`}>
        {label}
        <input type="file" accept="image/*" onChange={handlePick} hidden />
      </label>
      {posterUrl && (
        <button type="button" className="icon-btn sm" title={t('Retirer l\'image')}
          onClick={() => onPatch({ posterUrl: null, posterFileName: '' })}>✕</button>
      )}
      {error && <span className="url-warn">⚠ {error}</span>}
    </>
  )
}
