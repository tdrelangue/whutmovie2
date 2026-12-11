import { useEffect, useState } from 'react'
import { getYouTubeId } from '../utils'
import { imageFileToDataUrl, saveLocalVideo } from '../media/local-media'

/**
 * A question's video: a YouTube link (what normally plays, nothing is
 * downloaded), and optionally a file from this computer, which plays
 * instead when present. That file stays in this browser only.
 * `field` is one entry of VIDEO_FIELDS; `onPatch` receives question fields.
 */
export function VideoFieldEditor({ label, icon, noun, question, field, onPatch }) {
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
      setFileError(`Impossible de garder ${file.name} dans ce navigateur.`)
    }
  }

  const handleRemoveFile = () => onPatch({ [field.url]: null, [field.name]: '', [field.key]: null })

  return (
    <div className="qi-row">
      <span className="lbl">{label}</span>
      <div className="video-field-row">
        <input type="text" className="qi-input link-input" placeholder="Lien YouTube…"
          aria-label={`${label} : lien YouTube`}
          value={draftLink}
          onChange={e => setDraftLink(e.target.value)}
          onBlur={commitLink}
          onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); commitLink() } }} />
        <span className="video-field-or">ou</span>
        <label className={`file-btn ${isFileMissing ? 'file-btn--missing' : ''}`}>
          {fileUrl ? `✓ ${fileName}` : isFileMissing ? `⚠ ${fileName} : à re-sélectionner` : `${icon} ${noun} de cet ordinateur…`}
          <input type="file" accept="video/*" onChange={handlePickFile} hidden />
        </label>
        {(fileUrl || isFileMissing) && (
          <button type="button" className="icon-btn sm" title="Retirer le fichier" onClick={handleRemoveFile}>✕</button>
        )}
      </div>
      {draftLink && !isDraftValid && <span className="url-warn">⚠ Lien YouTube non reconnu</span>}
      {fileError && <span className="url-warn">⚠ {fileError}</span>}
      <VideoSourceHint hasFile={Boolean(fileUrl)} hasLink={isDraftValid} isFileMissing={isFileMissing} />
    </div>
  )
}

function VideoSourceHint({ hasFile, hasLink, isFileMissing }) {
  if (hasFile) return <span className="link-priority-hint">✓ Le fichier de cet ordinateur sera joué (gardé dans ce navigateur seulement)</span>
  if (hasLink && isFileMissing) return <span className="link-priority-hint">Fichier absent ici : la vidéo YouTube sera jouée à la place</span>
  if (hasLink) return <span className="link-priority-hint">✓ La vidéo YouTube sera jouée</span>
  return null
}

/** Poster image: shrunk and stored inside the game file, or a pasted image URL. */
export function PosterField({ question, onPatch }) {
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
      setError(`Impossible de lire ${file.name}.`)
    }
  }

  const label = posterUrl
    ? `✓ ${question.posterFileName || 'Image'}`
    : isMissing ? `⚠ ${question.posterFileName} : à re-sélectionner` : '📷 Choisir une image…'

  return (
    <>
      <label className={`file-btn ${isMissing ? 'file-btn--missing' : ''}`}>
        {label}
        <input type="file" accept="image/*" onChange={handlePick} hidden />
      </label>
      {posterUrl && (
        <button type="button" className="icon-btn sm" title="Retirer l'image"
          onClick={() => onPatch({ posterUrl: null, posterFileName: '' })}>✕</button>
      )}
      {error && <span className="url-warn">⚠ {error}</span>}
    </>
  )
}
