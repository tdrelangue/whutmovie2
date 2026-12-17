import { useState, useEffect, useRef } from 'react'
import { makeStyle, getYouTubeId, VIDEO_FIELDS, QUESTION_TYPES, DEFAULT_LAYOUT, DRINK_TYPES, DEFAULT_DRINK_RATIO } from '../utils'
import PreviewStage, { samplePlaceholder } from '../game/PreviewStage'
import { PosterField, VideoFieldEditor } from './MediaFields'
import FilmPicker from './FilmPicker'
import { AnswerModeEditor, OpenQuestionFields } from './OpenQuestionFields'
import { useCountdownDuration } from './use-countdown-duration'
import VideoSettingsModal from './VideoSettingsModal'
import AccountSaves from './AccountSaves'
import Modal from '../ui/Modal'
import './AdminView.css'
import { LANGS, translate, useLang } from '../i18n/lang'

// ── Saves modal ──────────────────────────────────────────────────────
function SavesModal({ onGetSaves, onLoadSave, onDeleteSave, onExportSave, onImportSave, account, onClose }) {
  const { t, lang } = useLang()
  const [saves, setSaves] = useState(() => onGetSaves())
  const [importError, setImportError] = useState(false)
  const [uploadState, setUploadState] = useState({}) // save id → 'busy' | 'done' | error text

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
        {account.isSignedIn && <AccountSaves account={account} formatDate={fmt} onLoaded={onClose} />}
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

// ── Save name prompt ─────────────────────────────────────────────────
function SavePrompt({ isSignedIn, onConfirm, onCancel }) {
  const { t, lang } = useLang()
  const [toAccount, setToAccount] = useState(true)
  const confirm = () => onConfirm(name.trim(), isSignedIn && toAccount)
  const [name, setName] = useState(() => t('Partie du {date}', { date: new Date().toLocaleDateString(lang === 'en' ? 'en-GB' : 'fr-FR') }))
  return (
    <Modal title={<>💾 {t('Nommer la sauvegarde')}</>} onClose={onCancel} closeLabel={t('Fermer')} className="save-prompt-box">
        <input
          className="save-name-input"
          value={name}
          autoFocus
          onChange={e => setName(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter' && name.trim()) confirm(); if (e.key === 'Escape') onCancel() }}
          placeholder={t('Nom de la sauvegarde…')}
        />
        {isSignedIn && (
          <label className="save-account-check">
            <input type="checkbox" checked={toAccount} onChange={e => setToAccount(e.target.checked)} />
            ☁ {t('Aussi sur mon compte')}
          </label>
        )}
        <div className="save-prompt-btns">
          <button className="save-confirm-btn" disabled={!name.trim()} onClick={confirm}>
            💾 {t('Sauvegarder')}
          </button>
          <button className="sl-btn" onClick={onCancel}>{t('Annuler')}</button>
        </div>
    </Modal>
  )
}

// ── Points settings modal ─────────────────────────────────────────────
const POINT_TYPE_ORDER = ['synopsis', 'clip', 'countdown', 'synopsis-mc', 'clip-mc', 'trailer-duel', 'open']

function PointsModal({ pointSettings, onApply, onClose }) {
  const { t } = useLang()
  const [draft, setDraft] = useState(pointSettings)
  const [mode, setMode] = useState('new-only') // 'new-only' | 'overwrite'

  const setVal = (type, val) => setDraft(d => ({ ...d, [type]: Math.max(0, Number(val) || 0) }))

  const apply = () => {
    onApply(draft, mode === 'overwrite')
    onClose()
  }

  return (
    <Modal title={<>🎯 {t('Points par type de question')}</>} onClose={onClose} closeLabel={t('Fermer')} className="points-modal-box">
        <div className="points-rows">
          {POINT_TYPE_ORDER.map(type => (
            <div key={type} className="points-row">
              <span className={`type-chip tc-${type}`}>{t(TYPE_LABELS[type])}</span>
              <input type="number" min={0} max={1000}
                value={draft[type] ?? 0}
                onChange={e => setVal(type, e.target.value)} />
              <span className="points-row-unit">{type === 'countdown' ? t('pts max') : 'pts'}</span>
            </div>
          ))}
        </div>
        <div className="points-mode">
          <span className="lbl">{t('En appliquant…')}</span>
          <div className="points-mode-btns">
            <button className={`points-mode-btn ${mode === 'new-only' ? 'active' : ''}`}
              onClick={() => setMode('new-only')}>
              🆕 {t('Nouvelles questions seulement')}
            </button>
            <button className={`points-mode-btn ${mode === 'overwrite' ? 'active' : ''}`}
              onClick={() => setMode('overwrite')}>
              ♻ {t('Écraser aussi les questions existantes')}
            </button>
          </div>
          <p className="points-mode-hint">
            {mode === 'overwrite'
              ? t('Toutes les questions déjà créées de chaque type verront leurs points remplacés par la nouvelle valeur.')
              : t('Seules les prochaines questions créées utiliseront ces valeurs — les questions existantes gardent les leurs.')}
          </p>
        </div>
        <div className="save-prompt-btns">
          <button className="save-confirm-btn" onClick={apply}>✓ {t('Appliquer')}</button>
          <button className="sl-btn" onClick={onClose}>{t('Annuler')}</button>
        </div>
    </Modal>
  )
}

// ── Drink ratio modal ─────────────────────────────────────────────────
// Only for "perdants boivent" mode — converts a question's score points
// into a drink count (see utils.pointsToDrinks). Countdown isn't here: its
// own points/duration ring already doubles as the drink count directly.
function DrinkRatioModal({ drinkRatios, onApply, onClose }) {
  const { t } = useLang()
  const [draft, setDraft] = useState(drinkRatios)
  const setVal = (type, val) => setDraft(d => ({ ...d, [type]: Math.max(1, Number(val) || DEFAULT_DRINK_RATIO) }))
  const apply = () => { onApply(draft); onClose() }

  return (
    <Modal title={<>🍺 {t('Ratio boisson par type')}</>} onClose={onClose} closeLabel={t('Fermer')} className="points-modal-box">
        <p className="points-mode-hint" style={{ padding: '10px 18px 0' }}>
          {t('Pour les questions en mode « Perdants boivent » : combien de points valent 1 gorgée.')}
        </p>
        <div className="points-rows">
          {DRINK_TYPES.map(type => (
            <div key={type} className="points-row">
              <span className={`type-chip tc-${type}`}>{t(TYPE_LABELS[type])}</span>
              <input type="number" min={1} max={1000}
                value={draft[type] ?? DEFAULT_DRINK_RATIO}
                onChange={e => setVal(type, e.target.value)} />
              <span className="points-row-unit">{t('pts / gorgée')}</span>
            </div>
          ))}
        </div>
        <div className="save-prompt-btns">
          <button className="save-confirm-btn" onClick={apply}>✓ {t('Appliquer')}</button>
          <button className="sl-btn" onClick={onClose}>{t('Annuler')}</button>
        </div>
    </Modal>
  )
}

// ── Layout editor — full-screen so sizing can actually be verified at
//    real scale, with the controls floating on top rather than shrinking
//    the stage into a modal box. ─────────────────────────────────────
function LayoutModal({ layouts, onUpdateLayout, onResetLayout, rounds, teams, drinkingMode, onClose }) {
  const { t, lang } = useLang()
  const [type, setType] = useState(QUESTION_TYPES[0])
  const layout = layouts[type] ?? DEFAULT_LAYOUT

  const existing = rounds
    .filter(r => r.type === type)
    .flatMap(r => r.questions.map(q => ({ round: r, question: q })))[0]
  const sample = existing ?? samplePlaceholder(type, lang)

  // Drag the boundaries themselves in the real stage below — the shared
  // handle between media and controls, and the two edge handles for the
  // stage's overall width — not independent sliders for each side.
  const editableLayout = {
    ...layout,
    editable: true,
    onResize: (splitPct) => onUpdateLayout(type, { splitPct }),
    onResizeWidth: (widthPct) => onUpdateLayout(type, { widthPct }),
  }

  return (
    <div className="preview-overlay">
      <div className="preview-overlay-panel">
        <div className="preview-overlay-panel-head">
          <span className="modal-title">🧩 {t('Mise en page')}</span>
          <button className="icon-btn" onClick={onClose}>✕ {t('Fermer')}</button>
        </div>

        <div className="layout-type-tabs">
          {QUESTION_TYPES.map(qt => (
            <button key={qt} className={`layout-type-tab ${type === qt ? 'active' : ''}`} onClick={() => setType(qt)}>
              {t(TYPE_LABELS[qt])}
            </button>
          ))}
        </div>

        <div className="layout-controls-row">
          <div className="layout-orientation-toggle">
            <button
              className={layout.orientation === 'column' ? 'active' : ''}
              onClick={() => onUpdateLayout(type, { orientation: 'column' })}
            >{t('⬍ Empilé (média en haut)')}</button>
            <button
              className={layout.orientation === 'row' ? 'active' : ''}
              onClick={() => onUpdateLayout(type, { orientation: 'row' })}
            >{t('⬌ Côte à côte (média à gauche)')}</button>
          </div>
          <button className="sl-btn sm" onClick={() => onResetLayout(type)}>{t('↺ Réinitialiser')}</button>
        </div>
        <p className="layout-hint">
          {t('Glissez la barre entre les deux zones pour ajuster leur taille — glissez les bords gauche/droite de l\'écran pour ajuster la largeur utilisée.')}
        </p>
      </div>

      <div className="preview-overlay-stage game-content">
        <PreviewStage
          key={type}
          type={type}
          round={sample.round}
          question={sample.question}
          layout={editableLayout}
          teams={teams}
          drinkingMode={drinkingMode}
        />
      </div>
    </div>
  )
}

// ── Team Card ────────────────────────────────────────────────────────
function TeamCard({ team, onRemove, onUpdate }) {
  const { t } = useLang()
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(team.name)
  const commit = () => {
    onUpdate(team.id, { name: draft.trim() || team.name })
    setEditing(false)
  }
  return (
    <div className="team-card" style={makeStyle(team.color)}>
      <div className="team-stripe" />
      <div className="team-body">
        {editing ? (
          <input className="team-name-edit" value={draft} autoFocus
            onChange={e => setDraft(e.target.value)}
            onBlur={commit}
            onKeyDown={e => e.key === 'Enter' && commit()}
          />
        ) : (
          <button type="button" className="team-name" title={t('Cliquer pour renommer')}
            aria-label={t('Renommer {name}', { name: team.name })}
            onClick={() => { setDraft(team.name); setEditing(true) }}>
            {team.name}<span className="edit-icon" aria-hidden="true"> ✎</span>
          </button>
        )}
      </div>
      <button className="icon-btn danger" onClick={() => onRemove(team.id)} aria-label={t('Supprimer {name}', { name: team.name })}>✕</button>
    </div>
  )
}

// True when the labels are still the default pair, in any language.
function isDefaultPair(labels, a, b) {
  return LANGS.some(lang => labels?.a === translate(lang, a, { n: 1 }) && labels?.b === translate(lang, b, { n: 2 }))
}

// ── Round list item ──────────────────────────────────────────────────
const TYPE_LABELS = {
  synopsis:      'Synopsis',
  clip:          'Clip',
  countdown:     'Compte à rebours',
  'synopsis-mc': 'Synopsis QCM',
  'clip-mc':     'Clip QCM',
  'trailer-duel': 'Duel bandes-annonces',
  'open': 'Question ouverte',
}

function RoundListItem({ round, index, total, selected, onSelect, onRemove, onMove }) {
  const { t } = useLang()
  return (
    <div
      className={`rli ${selected ? 'rli--sel' : ''} ${round.questions.length === 0 ? 'rli--warn' : ''}`}
      onClick={() => onSelect(round.id)}
    >
      <div className="rli-num">{index + 1}</div>
      <div className="rli-info">
        <div className="rli-name">{round.name || t('Sans titre')}</div>
        <div className="rli-meta">
          <span className={`type-chip tc-${round.type}`}>{t(TYPE_LABELS[round.type])}</span>
          <span className="rli-qcount">{round.questions.length} q.</span>
          {round.questions.length === 0 && <span className="rli-empty-warn">⚠ {t('Vide')}</span>}
        </div>
      </div>
      <div className="rli-btns" onClick={e => e.stopPropagation()}>
        <button className="icon-btn sm" disabled={index === 0} onClick={() => onMove(round.id, -1)} aria-label={t('Monter')}>▲</button>
        <button className="icon-btn sm" disabled={index === total - 1} onClick={() => onMove(round.id, 1)} aria-label={t('Descendre')}>▼</button>
        <button className="icon-btn sm danger" onClick={() => onRemove(round.id)} aria-label={t('Supprimer')}>✕</button>
      </div>
    </div>
  )
}

// ── MC options editor ────────────────────────────────────────────────
const MC_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F']

// ── Drink mode editor (non-countdown types, only shown when drinking mode
//    is on) ────────────────────────────────────────────────────────────
function DrinkModeEditor({ q, roundId, qId, onUpdate }) {
  const { t } = useLang()
  const mode = q.drinkMode ?? 'losers'
  return (
    <div className="qi-row drink-mode-editor">
      <span className="lbl">🍺 {t('Mode boisson')}</span>
      <div className="drink-mode-btns">
        <button className={mode === 'losers' ? 'active' : ''}
          onClick={() => onUpdate(roundId, qId, { drinkMode: 'losers' })}>
          {t('Perdants boivent')}
        </button>
        <button className={mode === 'distribute' ? 'active' : ''}
          onClick={() => onUpdate(roundId, qId, { drinkMode: 'distribute' })}>
          {t('Répartition')}
        </button>
      </div>
      {mode === 'distribute' && (
        <div className="drink-distribute-row">
          <label className="drink-distribute-all">
            <input type="checkbox" checked={!!q.distributeToAll}
              onChange={e => onUpdate(roundId, qId, { distributeToAll: e.target.checked })} />
            {t('1 gorgée à toute la table (au lieu d\'un nombre fixe)')}
          </label>
          {!q.distributeToAll && (
            <div className="drink-distribute-fixed">
              <input type="number" min={1} max={20} value={q.points ?? 1}
                onChange={e => onUpdate(roundId, qId, { points: Math.max(1, Number(e.target.value) || 1) })} />
              <span>{t('gorgée(s) à répartir — c\'est aussi le nombre de points gagnés')}</span>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function MCOptionsEditor({ q, roundId, qId, onUpdate }) {
  const { t } = useLang()
  const setOption = (i, val) => {
    const opts = [...q.options]; opts[i] = val
    onUpdate(roundId, qId, { options: opts })
  }
  const removeOption = (i) => {
    const opts = q.options.filter((_, j) => j !== i)
    const newCorrect = q.correctIdx >= opts.length ? opts.length - 1 : q.correctIdx
    onUpdate(roundId, qId, { options: opts, correctIdx: newCorrect })
  }
  const addOption = () => onUpdate(roundId, qId, { options: [...q.options, ''] })

  return (
    <div className="mc-editor">
      <span className="lbl">{t('Options — cliquez la lettre pour marquer la bonne réponse')}</span>
      <div className="mc-opts">
        {q.options.map((opt, i) => (
          <div key={i} className="mc-opt-row">
            <button
              className={`mc-letter-btn ${q.correctIdx === i ? 'mc-correct' : ''}`}
              onClick={() => onUpdate(roundId, qId, { correctIdx: i })}
              title={t('Marquer comme bonne réponse')}
            >{MC_LETTERS[i]}</button>
            <input
              type="text"
              className="mc-opt-input"
              value={opt}
              onChange={e => setOption(i, e.target.value)}
              placeholder={`Option ${MC_LETTERS[i]}…`}
            />
            <button
              className="icon-btn sm danger"
              disabled={q.options.length <= 2}
              onClick={() => removeOption(i)}
              title={t('Supprimer')}
              aria-label={t('Supprimer')}
            >✕</button>
          </div>
        ))}
      </div>
      {q.options.length < 6 && (
        <button className="add-btn sm" onClick={addOption}>+ Option</button>
      )}
    </div>
  )
}

const VF = { main: VIDEO_FIELDS[0], trailer: VIDEO_FIELDS[1], a: VIDEO_FIELDS[2], b: VIDEO_FIELDS[3] }

// ── Per-question preview — full-screen, real scale, so you can actually
//    verify everything fits the way it will during a live game. ────────
function QuestionPreviewModal({ round, question, layout, teams, drinkingMode, onClose }) {
  const { t } = useLang()
  return (
    <div className="preview-overlay">
      <div className="preview-overlay-toolbar">
        <span className="modal-title">👁 {t('Aperçu')} — {t(TYPE_LABELS[round.type])}</span>
        <button className="icon-btn" onClick={onClose}>✕ {t('Fermer l\'aperçu')}</button>
      </div>
      <div className="preview-overlay-stage game-content">
        <PreviewStage
          type={round.type}
          round={round}
          question={question}
          layout={layout}
          teams={teams}
          drinkingMode={drinkingMode}
        />
      </div>
    </div>
  )
}

// ── Question item ────────────────────────────────────────────────────
function QuestionItem({ q, index, total, round, onRemove, onUpdate, onMove, teams, drinkingMode, layout }) {
  const { t } = useLang()
  const [open, setOpen] = useState(true)
  const [showPreview, setShowPreview] = useState(false)

  const patch = (fields) => onUpdate(round.id, q.id, fields)
  useCountdownDuration(round, q, patch)
  // Picking the film also fills in the answer, unless one is already typed.
  const patchFilm = (fields) => patch(fields.film && !q.expected ? { ...fields, expected: fields.film.title } : fields)
  const { a: la, b: lb } = round.answerLabels || { a: 'A', b: 'B' }

  const preview = q.text?.trim().slice(0, 48) || q.fileName || q.posterFileName || ''

  return (
    <div className={`qi ${open ? '' : 'qi--collapsed'}`}>
      <div className="qi-head" onClick={() => setOpen(o => !o)}>
        <div className="qi-head-left">
          <span className="qi-num">Q{index + 1}</span>
          {!open && preview && <span className="qi-preview">{preview}{preview.length >= 48 ? '…' : ''}</span>}
        </div>
        <div className="qi-btns" onClick={e => e.stopPropagation()}>
          <button className="icon-btn sm" title={t('Aperçu')} aria-label={t('Aperçu')} onClick={() => setShowPreview(true)}>👁</button>
          <button className="icon-btn sm" disabled={index === 0} onClick={() => onMove(round.id, q.id, -1)} aria-label={t('Monter')}>▲</button>
          <button className="icon-btn sm" disabled={index === total - 1} onClick={() => onMove(round.id, q.id, 1)} aria-label={t('Descendre')}>▼</button>
          <button className="icon-btn sm danger" onClick={() => onRemove(round.id, q.id)} aria-label={t('Supprimer')}>✕</button>
          <button className="icon-btn sm qi-toggle" onClick={() => setOpen(o => !o)} aria-expanded={open} aria-label={open ? t('Replier') : t('Déplier')}>{open ? '▾' : '▸'}</button>
        </div>
      </div>

      {showPreview && (
        <QuestionPreviewModal
          round={round} question={q} layout={layout}
          teams={teams} drinkingMode={drinkingMode}
          onClose={() => setShowPreview(false)}
        />
      )}

      {open && <div className="qi-body">
        {round.type === 'synopsis' && <>
          <textarea className="qi-textarea" placeholder={t('Synopsis du film…')}
            value={q.text} onChange={e => onUpdate(round.id, q.id, { text: e.target.value })} />
          <div className="qi-row">
            <span className="lbl">{t('Image (optionnel)')}</span>
            <PosterField question={q} onPatch={patch} />
          </div>
          <div className="qi-row">
            <span className="lbl">{t('Réponse correcte')}</span>
            <div className="ans-btns">
              <button className={`ans-btn ${q.answer === 'a' ? 'ans-a' : ''}`}
                onClick={() => onUpdate(round.id, q.id, { answer: 'a' })}>{la}</button>
              <button className={`ans-btn ${q.answer === 'b' ? 'ans-b' : ''}`}
                onClick={() => onUpdate(round.id, q.id, { answer: 'b' })}>{lb}</button>
            </div>
          </div>
          {drinkingMode && <DrinkModeEditor q={q} roundId={round.id} qId={q.id} onUpdate={onUpdate} />}
          <FilmPicker question={q} onPatch={patch} />
          <VideoFieldEditor label={t('Bande-annonce (optionnel)')} icon="🎞" noun={t('Bande-annonce')}
            question={q} field={VF.trailer} onPatch={patch} />
        </>}

        {round.type === 'clip' && <>
          <VideoFieldEditor label={t('Vidéo')} icon="🎬" noun={t('Vidéo')}
            question={q} field={VF.main} onPatch={patch} />
          <div className="qi-row">
            <span className="lbl">{t('Réponse correcte')}</span>
            <div className="ans-btns">
              <button className={`ans-btn ${q.answer === 'a' ? 'ans-a' : ''}`}
                onClick={() => onUpdate(round.id, q.id, { answer: 'a' })}>{la}</button>
              <button className={`ans-btn ${q.answer === 'b' ? 'ans-b' : ''}`}
                onClick={() => onUpdate(round.id, q.id, { answer: 'b' })}>{lb}</button>
            </div>
          </div>
          {drinkingMode && <DrinkModeEditor q={q} roundId={round.id} qId={q.id} onUpdate={onUpdate} />}
          <FilmPicker question={q} onPatch={patch} />
          <VideoFieldEditor label={t('Bande-annonce (optionnel)')} icon="🎞" noun={t('Bande-annonce')}
            question={q} field={VF.trailer} onPatch={patch} />
        </>}

        {round.type === 'countdown' && <>
          <VideoFieldEditor label={t('Vidéo')} icon="🎬" noun={t('Vidéo')}
            question={q} field={VF.main} onPatch={patch} />
          <div className="qi-row qi-params">
            <div className="param-field">
              <span className="lbl">{t('Points max')}</span>
              <input type="number" min={1} max={100} value={q.maxPoints}
                onChange={e => onUpdate(round.id, q.id, { maxPoints: Number(e.target.value) })} />
            </div>
            <div className="param-field">
              <span className="lbl">{t('Durée (sec)')}</span>
              {q.fileUrl || getYouTubeId(q.link) ? (
                <input type="number" min={5} max={300} value={q.duration}
                  onChange={e => onUpdate(round.id, q.id, { duration: Number(e.target.value) })}
                  title={t('Détectée automatiquement depuis la vidéo — ajustable si besoin')} />
              ) : (
                <span className="duration-pending">{t('— (ajoutez une vidéo)')}</span>
              )}
            </div>
          </div>
          <div className="qi-row">
            <span className="lbl">{t('Indice (optionnel)')}</span>
            <input type="text" className="qi-input" placeholder={t('Titre ou indice à révéler…')}
              value={q.hint} onChange={e => onUpdate(round.id, q.id, { hint: e.target.value })} />
          </div>
          <FilmPicker question={q} onPatch={patch} />
          <VideoFieldEditor label={t('Bande-annonce (optionnel)')} icon="🎞" noun={t('Bande-annonce')}
            question={q} field={VF.trailer} onPatch={patch} />
        </>}

        {round.type === 'synopsis-mc' && <>
          <textarea className="qi-textarea" placeholder={t('Synopsis du film…')}
            value={q.text} onChange={e => onUpdate(round.id, q.id, { text: e.target.value })} />
          <div className="qi-row">
            <span className="lbl">{t('Image (optionnel)')}</span>
            <PosterField question={q} onPatch={patch} />
          </div>
          <MCOptionsEditor q={q} roundId={round.id} qId={q.id} onUpdate={onUpdate} />
          {drinkingMode && <DrinkModeEditor q={q} roundId={round.id} qId={q.id} onUpdate={onUpdate} />}
          <FilmPicker question={q} onPatch={patch} />
          <VideoFieldEditor label={t('Bande-annonce (optionnel)')} icon="🎞" noun={t('Bande-annonce')}
            question={q} field={VF.trailer} onPatch={patch} />
        </>}

        {round.type === 'clip-mc' && <>
          <VideoFieldEditor label={t('Vidéo')} icon="🎬" noun={t('Vidéo')}
            question={q} field={VF.main} onPatch={patch} />
          <MCOptionsEditor q={q} roundId={round.id} qId={q.id} onUpdate={onUpdate} />
          {drinkingMode && <DrinkModeEditor q={q} roundId={round.id} qId={q.id} onUpdate={onUpdate} />}
          <FilmPicker question={q} onPatch={patch} />
          <VideoFieldEditor label={t('Bande-annonce (optionnel)')} icon="🎞" noun={t('Bande-annonce')}
            question={q} field={VF.trailer} onPatch={patch} />
        </>}

        {round.type === 'trailer-duel' && <>
          <VideoFieldEditor label={t('Bande-annonce #{n}', { n: 1 })} icon="🎬" noun={t('Vidéo')}
            question={q} field={VF.a} onPatch={patch} />
          <VideoFieldEditor label={t('Bande-annonce #{n}', { n: 2 })} icon="🎬" noun={t('Vidéo')}
            question={q} field={VF.b} onPatch={patch} />
          <div className="qi-row">
            <span className="lbl">{t('Laquelle est le vrai film ?')}</span>
            <div className="ans-btns">
              <button className={`ans-btn ${q.answer === 'a' ? 'ans-a' : ''}`}
                onClick={() => onUpdate(round.id, q.id, { answer: 'a' })}>{la}</button>
              <button className={`ans-btn ${q.answer === 'b' ? 'ans-b' : ''}`}
                onClick={() => onUpdate(round.id, q.id, { answer: 'b' })}>{lb}</button>
            </div>
          </div>
          {drinkingMode && <DrinkModeEditor q={q} roundId={round.id} qId={q.id} onUpdate={onUpdate} />}
          <FilmPicker question={q} onPatch={patch} hasTrailer={false} />
        </>}

        {round.type === 'open' && <>
          <OpenQuestionFields question={q} round={round} onPatch={patch} />
          {drinkingMode && <DrinkModeEditor q={q} roundId={round.id} qId={q.id} onUpdate={onUpdate} />}
          <FilmPicker question={q} onPatch={patchFilm} />
          <VideoFieldEditor label={t('Bande-annonce (optionnel)')} icon="🎞" noun={t('Bande-annonce')}
            question={q} field={VF.trailer} onPatch={patch} />
        </>}
      </div>}
    </div>
  )
}

// ── Round editor ─────────────────────────────────────────────────────
function RoundEditor({ round, onUpdate, onAddQuestion, onRemoveQuestion, onUpdateQuestion, onMoveQuestion, teams, drinkingMode, layout }) {
  const { t } = useLang()
  if (!round) return (
    <div className="editor-empty-state">
      <div className="ees-text">{t('← Sélectionnez un round pour l\'éditer')}</div>
    </div>
  )

  const DEFAULT_LABELS = { a: t('Vrai film'), b: t('Parodie') }
  const DUEL_LABELS = { a: t('Bande-annonce #{n}', { n: 1 }), b: t('Bande-annonce #{n}', { n: 2 }) }

  const handleTypeChange = (type) => {
    if (type !== round.type && round.questions.length > 0) {
      if (!window.confirm(t('Changer le type supprimera les {n} question(s) existante(s). Continuer ?', { n: round.questions.length }))) return
    }
    const patch = { type }
    if (type === 'trailer-duel' && isDefaultPair(round.answerLabels, 'Vrai film', 'Parodie')) patch.answerLabels = DUEL_LABELS
    if (type !== 'trailer-duel' && isDefaultPair(round.answerLabels, 'Bande-annonce #{n}', 'Bande-annonce #{n}')) patch.answerLabels = DEFAULT_LABELS
    onUpdate(round.id, patch)
  }

  return (
    <div className="round-editor">
      <div className="re-section">
        <span className="lbl">{t('Nom du round')}</span>
        <input className="re-name" value={round.name}
          onChange={e => onUpdate(round.id, { name: e.target.value })}
          placeholder={t('Nom du round…')} />
      </div>

      <div className="re-section">
        <span className="lbl">{t('Type de questions')}</span>
        <div className="type-sel">
          {[
            ['synopsis',     '📄'],
            ['clip',         '🎬'],
            ['countdown',    '⏱'],
            ['synopsis-mc',  '📋'],
            ['clip-mc',      '🎬'],
            ['trailer-duel', '⚔'],
            ['open', '💬'],
          ].map(([qt, icon]) => (
            <button key={qt} className={`type-btn tb-${qt} ${round.type === qt ? 'active' : ''}`}
              onClick={() => handleTypeChange(qt)}>{icon} {t(TYPE_LABELS[qt])}</button>
          ))}
        </div>
      </div>

      {['synopsis', 'clip', 'trailer-duel'].includes(round.type) && (
        <div className="re-section re-labels">
          <span className="lbl">{t('Labels des réponses')}</span>
          <div className="labels-row">
            <div className="label-field">
              <span className="label-badge label-a">A</span>
              <input type="text" value={round.answerLabels.a}
                onChange={e => onUpdate(round.id, { answerLabels: { ...round.answerLabels, a: e.target.value } })}
                placeholder="Label A" />
            </div>
            <span className="label-vs">vs</span>
            <div className="label-field">
              <span className="label-badge label-b">B</span>
              <input type="text" value={round.answerLabels.b}
                onChange={e => onUpdate(round.id, { answerLabels: { ...round.answerLabels, b: e.target.value } })}
                placeholder="Label B" />
            </div>
          </div>
        </div>
      )}

      {round.type === 'open' && <AnswerModeEditor round={round} onUpdate={onUpdate} />}

      <div className="re-section">
        <span className="lbl">{t('Écran d\'intro (optionnel)')}</span>
        <textarea className="re-intro" rows={3}
          value={round.intro}
          onChange={e => onUpdate(round.id, { intro: e.target.value })}
          placeholder={t('Texte affiché à l\'écran avant la première question de ce round…')} />
      </div>

      <div className="re-section">
        <div className="re-qhead">
          <span className="lbl" style={{ margin: 0 }}>Questions ({round.questions.length})</span>
          <button className="add-btn sm" onClick={() => onAddQuestion(round.id)}>+ Question</button>
        </div>
        {round.questions.length === 0 && (
          <div className="empty-state-sm">{t('Aucune question — ajoutez-en au moins une.')}</div>
        )}
        <div className="qi-list">
          {round.questions.map((q, i) => (
            <QuestionItem key={q.id} q={q} index={i} total={round.questions.length} round={round}
              onRemove={onRemoveQuestion} onUpdate={onUpdateQuestion} onMove={onMoveQuestion}
              teams={teams} drinkingMode={drinkingMode} layout={layout} />
          ))}
        </div>
      </div>
    </div>
  )
}

// ── AdminView ────────────────────────────────────────────────────────
export default function AdminView({
  teams, rounds, drinkingMode, selectedRoundId, canLaunch,
  pointSettings, onUpdatePointSettings,
  drinkRatios, onUpdateDrinkRatios,
  layouts, onUpdateLayout, onResetLayout,
  videoSettings, onUpdateVideoSettings,
  onAddTeam, onRemoveTeam, onUpdateTeam,
  onAddRound, onRemoveRound, onMoveRound, onUpdateRound, onSelectRound,
  onAddQuestion, onRemoveQuestion, onUpdateQuestion, onMoveQuestion,
  onToggleDrinking, onLaunch, onSave, onLoadSave, onDeleteSave, onGetSaves,
  onExportSave, onImportSave, account,
}) {
  const { t } = useLang()
  const selectedRound = rounds.find(r => r.id === selectedRoundId) ?? null
  const [showSaves, setShowSaves] = useState(false)
  const [showSavePrompt, setShowSavePrompt] = useState(false)
  const [showPoints, setShowPoints] = useState(false)
  const [showDrinkRatio, setShowDrinkRatio] = useState(false)
  const [showLayout, setShowLayout] = useState(false)
  const [showVideo, setShowVideo] = useState(false)
  const [savedFlash, setSavedFlash] = useState(false)

  const [saveError, setSaveError] = useState(null)

  // The browser copy is always made; an account failure is said, not hidden.
  const handleSave = async (name, toAccount) => {
    setShowSavePrompt(false)
    setSaveError(null)
    try {
      await onSave(name, toAccount)
      setSavedFlash(true)
      setTimeout(() => setSavedFlash(false), 2000)
    } catch (e) {
      setSaveError(e.message)
    }
  }

  return (
    <div className="admin-view">
      {showSaves && (
        <SavesModal
          onGetSaves={onGetSaves}
          onLoadSave={onLoadSave}
          onDeleteSave={onDeleteSave}
          onExportSave={onExportSave}
          onImportSave={onImportSave}
          account={account}
          onClose={() => setShowSaves(false)}
        />
      )}
      {showSavePrompt && (
        <SavePrompt
          isSignedIn={account.isSignedIn}
          onConfirm={handleSave}
          onCancel={() => setShowSavePrompt(false)}
        />
      )}
      {showPoints && (
        <PointsModal
          pointSettings={pointSettings}
          onApply={onUpdatePointSettings}
          onClose={() => setShowPoints(false)}
        />
      )}
      {showDrinkRatio && (
        <DrinkRatioModal
          drinkRatios={drinkRatios}
          onApply={onUpdateDrinkRatios}
          onClose={() => setShowDrinkRatio(false)}
        />
      )}
      {showLayout && (
        <LayoutModal
          layouts={layouts}
          onUpdateLayout={onUpdateLayout}
          onResetLayout={onResetLayout}
          rounds={rounds}
          teams={teams}
          drinkingMode={drinkingMode}
          onClose={() => setShowLayout(false)}
        />
      )}
      {showVideo && (
        <VideoSettingsModal
          settings={videoSettings}
          onChange={onUpdateVideoSettings}
          rounds={rounds}
          onClose={() => setShowVideo(false)}
        />
      )}
      {/* ── Top bar ── */}
      <div className="admin-topbar">
        <div className="admin-teams-section">
          <div className="admin-section-head">
            <span className="admin-section-title">{t('Équipes')}</span>
            <button className="add-btn" onClick={() => onAddTeam('')}>+ {t('Équipe')}</button>
          </div>
          <div className="teams-row">
            {teams.length === 0
              ? <div className="empty-hint">{t('Ajoutez au moins une équipe pour jouer.')}</div>
              : teams.map(team => <TeamCard key={team.id} team={team} onRemove={onRemoveTeam} onUpdate={onUpdateTeam} />)
            }
          </div>
        </div>

        <div className="admin-launch-section">
          <div className="save-load-row">
            <button className={`sl-btn ${savedFlash ? 'sl-btn--ok' : ''}`} onClick={() => setShowSavePrompt(true)}>
              {savedFlash ? t('✓ Sauvegardé !') : `💾 ${t('Sauvegarder')}`}
            </button>
            <button className="sl-btn" onClick={() => setShowSaves(true)}>
              📂 {t('Sauvegardes')}
            </button>
            {saveError && (
              <p className="save-account-error" role="alert">⚠ {t('Sauvegardé dans ce navigateur, pas sur le compte : {error}', { error: t(saveError) })}</p>
            )}
            <button className="sl-btn" onClick={() => setShowPoints(true)}>
              🎯 Points
            </button>
            <button className="sl-btn" onClick={() => setShowLayout(true)}>
              🧩 {t('Mise en page')}
            </button>
            <button className="sl-btn" onClick={() => setShowVideo(true)}>
              🎬 {t('Vidéo')}
            </button>
            {drinkingMode && (
              <button className="sl-btn" onClick={() => setShowDrinkRatio(true)}>
                🍺 Ratio
              </button>
            )}
          </div>
          <button className={`drinking-btn ${drinkingMode ? 'on' : ''}`} onClick={onToggleDrinking}>
            🍺 {t('Boisson')} {drinkingMode ? 'ON' : 'OFF'}
          </button>
          <button className="launch-btn" disabled={!canLaunch} onClick={onLaunch}>
            🚀 {t('Lancer le jeu')}
          </button>
          {!canLaunch && (
            <div className="launch-hint">
              {teams.length === 0 && <div>⚠ {t('Ajoutez une équipe')}</div>}
              {rounds.length === 0 && <div>⚠ {t('Ajoutez un round')}</div>}
              {rounds.length > 0 && rounds.some(r => r.questions.length === 0) && <div>⚠ {t('Des rounds sont vides')}</div>}
            </div>
          )}
        </div>
      </div>

      {/* ── Two-panel ── */}
      <div className="admin-panels">
        {/* Left: round list */}
        <div className="panel-left">
          <div className="panel-head">
            <span className="panel-title">Rounds</span>
            <button className="add-btn sm" onClick={onAddRound}>+ Round</button>
          </div>
          <div className="round-list">
            {rounds.length === 0
              ? <div className="empty-hint">{t('Aucun round. Créez-en un.')}</div>
              : rounds.map((r, i) => (
                <RoundListItem key={r.id} round={r} index={i} total={rounds.length}
                  selected={r.id === selectedRoundId}
                  onSelect={onSelectRound} onRemove={onRemoveRound} onMove={onMoveRound} />
              ))
            }
          </div>
        </div>

        {/* Right: round editor */}
        <div className="panel-right">
          <RoundEditor
            round={selectedRound}
            onUpdate={onUpdateRound}
            onAddQuestion={onAddQuestion}
            onRemoveQuestion={onRemoveQuestion}
            onUpdateQuestion={onUpdateQuestion}
            onMoveQuestion={onMoveQuestion}
            teams={teams}
            drinkingMode={drinkingMode}
            layout={selectedRound && layouts?.[selectedRound.type]}
          />
        </div>
      </div>
    </div>
  )
}
