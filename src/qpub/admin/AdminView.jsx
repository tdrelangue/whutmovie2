import { useState, useEffect, useRef } from 'react'
import { makeStyle, getYouTubeId, VIDEO_FIELDS, QUESTION_TYPES, DEFAULT_LAYOUT, DRINK_TYPES, DEFAULT_DRINK_RATIO } from '../utils'
import PreviewStage, { samplePlaceholder } from '../game/PreviewStage'
import { PosterField, VideoFieldEditor } from './MediaFields'
import { useCountdownDuration } from './use-countdown-duration'
import VideoSettingsModal from './VideoSettingsModal'
import './AdminView.css'

// ── Saves modal ──────────────────────────────────────────────────────
function SavesModal({ onGetSaves, onLoadSave, onDeleteSave, onExportSave, onImportSave, onClose }) {
  const [saves, setSaves] = useState(() => onGetSaves())
  const [importError, setImportError] = useState(false)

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

  const fmt = (iso) => new Date(iso).toLocaleString('fr-FR', {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  })

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-box" onClick={e => e.stopPropagation()}>
        <div className="modal-head">
          <span className="modal-title">📂 Sauvegardes</span>
          <div className="modal-head-actions">
            <label className="sl-btn sm">
              ⬆ Importer
              <input type="file" accept="application/json,.json" onChange={handleImport} hidden />
            </label>
            <button className="icon-btn" onClick={onClose}>✕</button>
          </div>
        </div>
        {importError && (
          <div className="modal-import-error">⚠ Fichier de sauvegarde invalide ou corrompu.</div>
        )}
        {saves.length === 0 ? (
          <div className="modal-empty">Aucune sauvegarde pour l'instant.</div>
        ) : (
          <div className="saves-list">
            {saves.slice().reverse().map(s => (
              <div key={s.id} className="save-row">
                <div className="save-info">
                  <div className="save-name">{s.name}</div>
                  <div className="save-meta">
                    {fmt(s.savedAt)} · {s.data.teams.length} équipe{s.data.teams.length !== 1 ? 's' : ''} · {s.data.rounds.length} round{s.data.rounds.length !== 1 ? 's' : ''}
                  </div>
                </div>
                <div className="save-btns">
                  <button className="save-load-btn" onClick={() => { onLoadSave(s.id); onClose() }}>
                    Charger
                  </button>
                  <button className="icon-btn" onClick={() => onExportSave(s.id)} title="Exporter en fichier">
                    ⬇
                  </button>
                  <button className="icon-btn danger" onClick={() => handleDelete(s.id)} title="Supprimer">
                    ✕
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

// ── Save name prompt ─────────────────────────────────────────────────
function SavePrompt({ onConfirm, onCancel }) {
  const [name, setName] = useState(`Partie du ${new Date().toLocaleDateString('fr-FR')}`)
  return (
    <div className="modal-overlay" onClick={onCancel}>
      <div className="modal-box save-prompt-box" onClick={e => e.stopPropagation()}>
        <div className="modal-head">
          <span className="modal-title">💾 Nommer la sauvegarde</span>
          <button className="icon-btn" onClick={onCancel}>✕</button>
        </div>
        <input
          className="save-name-input"
          value={name}
          autoFocus
          onChange={e => setName(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter' && name.trim()) onConfirm(name.trim()); if (e.key === 'Escape') onCancel() }}
          placeholder="Nom de la sauvegarde…"
        />
        <div className="save-prompt-btns">
          <button className="save-confirm-btn" disabled={!name.trim()} onClick={() => onConfirm(name.trim())}>
            💾 Sauvegarder
          </button>
          <button className="sl-btn" onClick={onCancel}>Annuler</button>
        </div>
      </div>
    </div>
  )
}

// ── Points settings modal ─────────────────────────────────────────────
const POINT_TYPE_ORDER = ['synopsis', 'clip', 'countdown', 'synopsis-mc', 'clip-mc', 'trailer-duel']

function PointsModal({ pointSettings, onApply, onClose }) {
  const [draft, setDraft] = useState(pointSettings)
  const [mode, setMode] = useState('new-only') // 'new-only' | 'overwrite'

  const setVal = (type, val) => setDraft(d => ({ ...d, [type]: Math.max(0, Number(val) || 0) }))

  const apply = () => {
    onApply(draft, mode === 'overwrite')
    onClose()
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-box points-modal-box" onClick={e => e.stopPropagation()}>
        <div className="modal-head">
          <span className="modal-title">🎯 Points par type de question</span>
          <button className="icon-btn" onClick={onClose}>✕</button>
        </div>
        <div className="points-rows">
          {POINT_TYPE_ORDER.map(type => (
            <div key={type} className="points-row">
              <span className={`type-chip tc-${type}`}>{TYPE_LABELS[type]}</span>
              <input type="number" min={0} max={1000}
                value={draft[type] ?? 0}
                onChange={e => setVal(type, e.target.value)} />
              <span className="points-row-unit">{type === 'countdown' ? 'pts max' : 'pts'}</span>
            </div>
          ))}
        </div>
        <div className="points-mode">
          <span className="lbl">En appliquant…</span>
          <div className="points-mode-btns">
            <button className={`points-mode-btn ${mode === 'new-only' ? 'active' : ''}`}
              onClick={() => setMode('new-only')}>
              🆕 Nouvelles questions seulement
            </button>
            <button className={`points-mode-btn ${mode === 'overwrite' ? 'active' : ''}`}
              onClick={() => setMode('overwrite')}>
              ♻ Écraser aussi les questions existantes
            </button>
          </div>
          <p className="points-mode-hint">
            {mode === 'overwrite'
              ? 'Toutes les questions déjà créées de chaque type verront leurs points remplacés par la nouvelle valeur.'
              : 'Seules les prochaines questions créées utiliseront ces valeurs — les questions existantes gardent les leurs.'}
          </p>
        </div>
        <div className="save-prompt-btns">
          <button className="save-confirm-btn" onClick={apply}>✓ Appliquer</button>
          <button className="sl-btn" onClick={onClose}>Annuler</button>
        </div>
      </div>
    </div>
  )
}

// ── Drink ratio modal ─────────────────────────────────────────────────
// Only for "perdants boivent" mode — converts a question's score points
// into a drink count (see utils.pointsToDrinks). Countdown isn't here: its
// own points/duration ring already doubles as the drink count directly.
function DrinkRatioModal({ drinkRatios, onApply, onClose }) {
  const [draft, setDraft] = useState(drinkRatios)
  const setVal = (type, val) => setDraft(d => ({ ...d, [type]: Math.max(1, Number(val) || DEFAULT_DRINK_RATIO) }))
  const apply = () => { onApply(draft); onClose() }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-box points-modal-box" onClick={e => e.stopPropagation()}>
        <div className="modal-head">
          <span className="modal-title">🍺 Ratio boisson par type</span>
          <button className="icon-btn" onClick={onClose}>✕</button>
        </div>
        <p className="points-mode-hint" style={{ padding: '10px 18px 0' }}>
          Pour les questions en mode « Perdants boivent » : combien de points valent 1 gorgée.
        </p>
        <div className="points-rows">
          {DRINK_TYPES.map(type => (
            <div key={type} className="points-row">
              <span className={`type-chip tc-${type}`}>{TYPE_LABELS[type]}</span>
              <input type="number" min={1} max={1000}
                value={draft[type] ?? DEFAULT_DRINK_RATIO}
                onChange={e => setVal(type, e.target.value)} />
              <span className="points-row-unit">pts / gorgée</span>
            </div>
          ))}
        </div>
        <div className="save-prompt-btns">
          <button className="save-confirm-btn" onClick={apply}>✓ Appliquer</button>
          <button className="sl-btn" onClick={onClose}>Annuler</button>
        </div>
      </div>
    </div>
  )
}

// ── Layout editor — full-screen so sizing can actually be verified at
//    real scale, with the controls floating on top rather than shrinking
//    the stage into a modal box. ─────────────────────────────────────
function LayoutModal({ layouts, onUpdateLayout, onResetLayout, rounds, teams, drinkingMode, onClose }) {
  const [type, setType] = useState(QUESTION_TYPES[0])
  const layout = layouts[type] ?? DEFAULT_LAYOUT

  const existing = rounds
    .filter(r => r.type === type)
    .flatMap(r => r.questions.map(q => ({ round: r, question: q })))[0]
  const sample = existing ?? samplePlaceholder(type)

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
          <span className="modal-title">🧩 Mise en page</span>
          <button className="icon-btn" onClick={onClose}>✕ Fermer</button>
        </div>

        <div className="layout-type-tabs">
          {QUESTION_TYPES.map(t => (
            <button key={t} className={`layout-type-tab ${type === t ? 'active' : ''}`} onClick={() => setType(t)}>
              {TYPE_LABELS[t]}
            </button>
          ))}
        </div>

        <div className="layout-controls-row">
          <div className="layout-orientation-toggle">
            <button
              className={layout.orientation === 'column' ? 'active' : ''}
              onClick={() => onUpdateLayout(type, { orientation: 'column' })}
            >⬍ Empilé (média en haut)</button>
            <button
              className={layout.orientation === 'row' ? 'active' : ''}
              onClick={() => onUpdateLayout(type, { orientation: 'row' })}
            >⬌ Côte à côte (média à gauche)</button>
          </div>
          <button className="sl-btn sm" onClick={() => onResetLayout(type)}>↺ Réinitialiser</button>
        </div>
        <p className="layout-hint">
          Glissez la barre entre les deux zones pour ajuster leur taille — glissez les bords gauche/droite de l'écran pour ajuster la largeur utilisée.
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
          <span className="team-name" title="Cliquer pour renommer"
            onClick={() => { setDraft(team.name); setEditing(true) }}>
            {team.name}<span className="edit-icon"> ✎</span>
          </span>
        )}
      </div>
      <button className="icon-btn danger" onClick={() => onRemove(team.id)}>✕</button>
    </div>
  )
}

// ── Round list item ──────────────────────────────────────────────────
const TYPE_LABELS = {
  synopsis:      'Synopsis',
  clip:          'Clip',
  countdown:     'Compte à rebours',
  'synopsis-mc': 'Synopsis QCM',
  'clip-mc':     'Clip QCM',
  'trailer-duel': 'Duel bandes-annonces',
}

function RoundListItem({ round, index, total, selected, onSelect, onRemove, onMove }) {
  return (
    <div
      className={`rli ${selected ? 'rli--sel' : ''} ${round.questions.length === 0 ? 'rli--warn' : ''}`}
      onClick={() => onSelect(round.id)}
    >
      <div className="rli-num">{index + 1}</div>
      <div className="rli-info">
        <div className="rli-name">{round.name || 'Sans titre'}</div>
        <div className="rli-meta">
          <span className={`type-chip tc-${round.type}`}>{TYPE_LABELS[round.type]}</span>
          <span className="rli-qcount">{round.questions.length} q.</span>
          {round.questions.length === 0 && <span className="rli-empty-warn">⚠ Vide</span>}
        </div>
      </div>
      <div className="rli-btns" onClick={e => e.stopPropagation()}>
        <button className="icon-btn sm" disabled={index === 0} onClick={() => onMove(round.id, -1)}>▲</button>
        <button className="icon-btn sm" disabled={index === total - 1} onClick={() => onMove(round.id, 1)}>▼</button>
        <button className="icon-btn sm danger" onClick={() => onRemove(round.id)}>✕</button>
      </div>
    </div>
  )
}

// ── MC options editor ────────────────────────────────────────────────
const MC_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F']

// ── Drink mode editor (non-countdown types, only shown when drinking mode
//    is on) ────────────────────────────────────────────────────────────
function DrinkModeEditor({ q, roundId, qId, onUpdate }) {
  const mode = q.drinkMode ?? 'losers'
  return (
    <div className="qi-row drink-mode-editor">
      <span className="lbl">🍺 Mode boisson</span>
      <div className="drink-mode-btns">
        <button className={mode === 'losers' ? 'active' : ''}
          onClick={() => onUpdate(roundId, qId, { drinkMode: 'losers' })}>
          Perdants boivent
        </button>
        <button className={mode === 'distribute' ? 'active' : ''}
          onClick={() => onUpdate(roundId, qId, { drinkMode: 'distribute' })}>
          Répartition
        </button>
      </div>
      {mode === 'distribute' && (
        <div className="drink-distribute-row">
          <label className="drink-distribute-all">
            <input type="checkbox" checked={!!q.distributeToAll}
              onChange={e => onUpdate(roundId, qId, { distributeToAll: e.target.checked })} />
            1 gorgée à toute la table (au lieu d'un nombre fixe)
          </label>
          {!q.distributeToAll && (
            <div className="drink-distribute-fixed">
              <input type="number" min={1} max={20} value={q.points ?? 1}
                onChange={e => onUpdate(roundId, qId, { points: Math.max(1, Number(e.target.value) || 1) })} />
              <span>gorgée(s) à répartir — c'est aussi le nombre de points gagnés</span>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function MCOptionsEditor({ q, roundId, qId, onUpdate }) {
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
      <span className="lbl">Options — cliquez la lettre pour marquer la bonne réponse</span>
      <div className="mc-opts">
        {q.options.map((opt, i) => (
          <div key={i} className="mc-opt-row">
            <button
              className={`mc-letter-btn ${q.correctIdx === i ? 'mc-correct' : ''}`}
              onClick={() => onUpdate(roundId, qId, { correctIdx: i })}
              title="Marquer comme bonne réponse"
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
              title="Supprimer"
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
  return (
    <div className="preview-overlay">
      <div className="preview-overlay-toolbar">
        <span className="modal-title">👁 Aperçu — {TYPE_LABELS[round.type]}</span>
        <button className="icon-btn" onClick={onClose}>✕ Fermer l'aperçu</button>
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
  const [open, setOpen] = useState(true)
  const [showPreview, setShowPreview] = useState(false)

  const patch = (fields) => onUpdate(round.id, q.id, fields)
  useCountdownDuration(round, q, patch)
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
          <button className="icon-btn sm" title="Aperçu" onClick={() => setShowPreview(true)}>👁</button>
          <button className="icon-btn sm" disabled={index === 0} onClick={() => onMove(round.id, q.id, -1)}>▲</button>
          <button className="icon-btn sm" disabled={index === total - 1} onClick={() => onMove(round.id, q.id, 1)}>▼</button>
          <button className="icon-btn sm danger" onClick={() => onRemove(round.id, q.id)}>✕</button>
          <button className="icon-btn sm qi-toggle" onClick={() => setOpen(o => !o)}>{open ? '▾' : '▸'}</button>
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
          <textarea className="qi-textarea" placeholder="Synopsis du film…"
            value={q.text} onChange={e => onUpdate(round.id, q.id, { text: e.target.value })} />
          <div className="qi-row">
            <span className="lbl">Image (optionnel)</span>
            <PosterField question={q} onPatch={patch} />
          </div>
          <div className="qi-row">
            <span className="lbl">Réponse correcte</span>
            <div className="ans-btns">
              <button className={`ans-btn ${q.answer === 'a' ? 'ans-a' : ''}`}
                onClick={() => onUpdate(round.id, q.id, { answer: 'a' })}>{la}</button>
              <button className={`ans-btn ${q.answer === 'b' ? 'ans-b' : ''}`}
                onClick={() => onUpdate(round.id, q.id, { answer: 'b' })}>{lb}</button>
            </div>
          </div>
          {drinkingMode && <DrinkModeEditor q={q} roundId={round.id} qId={q.id} onUpdate={onUpdate} />}
          <VideoFieldEditor label="Bande-annonce (optionnel)" icon="🎞" noun="Bande-annonce"
            question={q} field={VF.trailer} onPatch={patch} />
        </>}

        {round.type === 'clip' && <>
          <VideoFieldEditor label="Vidéo" icon="🎬" noun="Vidéo"
            question={q} field={VF.main} onPatch={patch} />
          <div className="qi-row">
            <span className="lbl">Réponse correcte</span>
            <div className="ans-btns">
              <button className={`ans-btn ${q.answer === 'a' ? 'ans-a' : ''}`}
                onClick={() => onUpdate(round.id, q.id, { answer: 'a' })}>{la}</button>
              <button className={`ans-btn ${q.answer === 'b' ? 'ans-b' : ''}`}
                onClick={() => onUpdate(round.id, q.id, { answer: 'b' })}>{lb}</button>
            </div>
          </div>
          {drinkingMode && <DrinkModeEditor q={q} roundId={round.id} qId={q.id} onUpdate={onUpdate} />}
          <VideoFieldEditor label="Bande-annonce (optionnel)" icon="🎞" noun="Bande-annonce"
            question={q} field={VF.trailer} onPatch={patch} />
        </>}

        {round.type === 'countdown' && <>
          <VideoFieldEditor label="Vidéo" icon="🎬" noun="Vidéo"
            question={q} field={VF.main} onPatch={patch} />
          <div className="qi-row qi-params">
            <div className="param-field">
              <span className="lbl">Points max</span>
              <input type="number" min={1} max={100} value={q.maxPoints}
                onChange={e => onUpdate(round.id, q.id, { maxPoints: Number(e.target.value) })} />
            </div>
            <div className="param-field">
              <span className="lbl">Durée (sec)</span>
              {q.fileUrl || getYouTubeId(q.link) ? (
                <input type="number" min={5} max={300} value={q.duration}
                  onChange={e => onUpdate(round.id, q.id, { duration: Number(e.target.value) })}
                  title="Détectée automatiquement depuis la vidéo — ajustable si besoin" />
              ) : (
                <span className="duration-pending">— (ajoutez une vidéo)</span>
              )}
            </div>
          </div>
          <div className="qi-row">
            <span className="lbl">Indice (optionnel)</span>
            <input type="text" className="qi-input" placeholder="Titre ou indice à révéler…"
              value={q.hint} onChange={e => onUpdate(round.id, q.id, { hint: e.target.value })} />
          </div>
          <VideoFieldEditor label="Bande-annonce (optionnel)" icon="🎞" noun="Bande-annonce"
            question={q} field={VF.trailer} onPatch={patch} />
        </>}

        {round.type === 'synopsis-mc' && <>
          <textarea className="qi-textarea" placeholder="Synopsis du film…"
            value={q.text} onChange={e => onUpdate(round.id, q.id, { text: e.target.value })} />
          <div className="qi-row">
            <span className="lbl">Image (optionnel)</span>
            <PosterField question={q} onPatch={patch} />
          </div>
          <MCOptionsEditor q={q} roundId={round.id} qId={q.id} onUpdate={onUpdate} />
          {drinkingMode && <DrinkModeEditor q={q} roundId={round.id} qId={q.id} onUpdate={onUpdate} />}
          <VideoFieldEditor label="Bande-annonce (optionnel)" icon="🎞" noun="Bande-annonce"
            question={q} field={VF.trailer} onPatch={patch} />
        </>}

        {round.type === 'clip-mc' && <>
          <VideoFieldEditor label="Vidéo" icon="🎬" noun="Vidéo"
            question={q} field={VF.main} onPatch={patch} />
          <MCOptionsEditor q={q} roundId={round.id} qId={q.id} onUpdate={onUpdate} />
          {drinkingMode && <DrinkModeEditor q={q} roundId={round.id} qId={q.id} onUpdate={onUpdate} />}
          <VideoFieldEditor label="Bande-annonce (optionnel)" icon="🎞" noun="Bande-annonce"
            question={q} field={VF.trailer} onPatch={patch} />
        </>}

        {round.type === 'trailer-duel' && <>
          <VideoFieldEditor label="Bande-annonce #1" icon="🎬" noun="Vidéo"
            question={q} field={VF.a} onPatch={patch} />
          <VideoFieldEditor label="Bande-annonce #2" icon="🎬" noun="Vidéo"
            question={q} field={VF.b} onPatch={patch} />
          <div className="qi-row">
            <span className="lbl">Laquelle est le vrai film ?</span>
            <div className="ans-btns">
              <button className={`ans-btn ${q.answer === 'a' ? 'ans-a' : ''}`}
                onClick={() => onUpdate(round.id, q.id, { answer: 'a' })}>{la}</button>
              <button className={`ans-btn ${q.answer === 'b' ? 'ans-b' : ''}`}
                onClick={() => onUpdate(round.id, q.id, { answer: 'b' })}>{lb}</button>
            </div>
          </div>
          {drinkingMode && <DrinkModeEditor q={q} roundId={round.id} qId={q.id} onUpdate={onUpdate} />}
        </>}
      </div>}
    </div>
  )
}

// ── Round editor ─────────────────────────────────────────────────────
function RoundEditor({ round, onUpdate, onAddQuestion, onRemoveQuestion, onUpdateQuestion, onMoveQuestion, teams, drinkingMode, layout }) {
  if (!round) return (
    <div className="editor-empty-state">
      <div className="ees-text">← Sélectionnez un round pour l'éditer</div>
    </div>
  )

  const DEFAULT_LABELS = { a: 'Vrai film', b: 'Parodie' }
  const DUEL_LABELS = { a: 'Bande-annonce #1', b: 'Bande-annonce #2' }

  const handleTypeChange = (type) => {
    if (type !== round.type && round.questions.length > 0) {
      if (!window.confirm(`Changer le type supprimera les ${round.questions.length} question(s) existante(s). Continuer ?`)) return
    }
    const patch = { type }
    const isDefaultLabels = round.answerLabels?.a === DEFAULT_LABELS.a && round.answerLabels?.b === DEFAULT_LABELS.b
    if (type === 'trailer-duel' && isDefaultLabels) patch.answerLabels = DUEL_LABELS
    if (type !== 'trailer-duel' && round.answerLabels?.a === DUEL_LABELS.a && round.answerLabels?.b === DUEL_LABELS.b) patch.answerLabels = DEFAULT_LABELS
    onUpdate(round.id, patch)
  }

  return (
    <div className="round-editor">
      <div className="re-section">
        <span className="lbl">Nom du round</span>
        <input className="re-name" value={round.name}
          onChange={e => onUpdate(round.id, { name: e.target.value })}
          placeholder="Nom du round…" />
      </div>

      <div className="re-section">
        <span className="lbl">Type de questions</span>
        <div className="type-sel">
          {[
            ['synopsis',     '📄 Synopsis'],
            ['clip',         '🎬 Clip'],
            ['countdown',    '⏱ Compte à rebours'],
            ['synopsis-mc',  '📋 Synopsis QCM'],
            ['clip-mc',      '🎬 Clip QCM'],
            ['trailer-duel', '⚔ Duel bandes-annonces'],
          ].map(([t, lbl]) => (
            <button key={t} className={`type-btn tb-${t} ${round.type === t ? 'active' : ''}`}
              onClick={() => handleTypeChange(t)}>{lbl}</button>
          ))}
        </div>
      </div>

      {['synopsis', 'clip', 'trailer-duel'].includes(round.type) && (
        <div className="re-section re-labels">
          <span className="lbl">Labels des réponses</span>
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

      <div className="re-section">
        <span className="lbl">Écran d'intro (optionnel)</span>
        <textarea className="re-intro" rows={3}
          value={round.intro}
          onChange={e => onUpdate(round.id, { intro: e.target.value })}
          placeholder="Texte affiché à l'écran avant le premier question de ce round…" />
      </div>

      <div className="re-section">
        <div className="re-qhead">
          <span className="lbl" style={{ margin: 0 }}>Questions ({round.questions.length})</span>
          <button className="add-btn sm" onClick={() => onAddQuestion(round.id)}>+ Question</button>
        </div>
        {round.questions.length === 0 && (
          <div className="empty-state-sm">Aucune question — ajoutez-en au moins une.</div>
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
  onExportSave, onImportSave,
}) {
  const selectedRound = rounds.find(r => r.id === selectedRoundId) ?? null
  const [showSaves, setShowSaves] = useState(false)
  const [showSavePrompt, setShowSavePrompt] = useState(false)
  const [showPoints, setShowPoints] = useState(false)
  const [showDrinkRatio, setShowDrinkRatio] = useState(false)
  const [showLayout, setShowLayout] = useState(false)
  const [showVideo, setShowVideo] = useState(false)
  const [savedFlash, setSavedFlash] = useState(false)

  const handleSave = (name) => {
    onSave(name)
    setShowSavePrompt(false)
    setSavedFlash(true)
    setTimeout(() => setSavedFlash(false), 2000)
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
          onClose={() => setShowSaves(false)}
        />
      )}
      {showSavePrompt && (
        <SavePrompt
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
            <span className="admin-section-title">Équipes</span>
            <button className="add-btn" onClick={() => onAddTeam('')}>+ Équipe</button>
          </div>
          <div className="teams-row">
            {teams.length === 0
              ? <div className="empty-hint">Ajoutez au moins une équipe pour jouer.</div>
              : teams.map(t => <TeamCard key={t.id} team={t} onRemove={onRemoveTeam} onUpdate={onUpdateTeam} />)
            }
          </div>
        </div>

        <div className="admin-launch-section">
          <div className="save-load-row">
            <button className={`sl-btn ${savedFlash ? 'sl-btn--ok' : ''}`} onClick={() => setShowSavePrompt(true)}>
              {savedFlash ? '✓ Sauvegardé !' : '💾 Sauvegarder'}
            </button>
            <button className="sl-btn" onClick={() => setShowSaves(true)}>
              📂 Sauvegardes
            </button>
            <button className="sl-btn" onClick={() => setShowPoints(true)}>
              🎯 Points
            </button>
            <button className="sl-btn" onClick={() => setShowLayout(true)}>
              🧩 Mise en page
            </button>
            <button className="sl-btn" onClick={() => setShowVideo(true)}>
              🎬 Vidéo
            </button>
            {drinkingMode && (
              <button className="sl-btn" onClick={() => setShowDrinkRatio(true)}>
                🍺 Ratio
              </button>
            )}
          </div>
          <button className={`drinking-btn ${drinkingMode ? 'on' : ''}`} onClick={onToggleDrinking}>
            🍺 Boisson {drinkingMode ? 'ON' : 'OFF'}
          </button>
          <button className="launch-btn" disabled={!canLaunch} onClick={onLaunch}>
            🚀 Lancer le jeu
          </button>
          {!canLaunch && (
            <div className="launch-hint">
              {teams.length === 0 && <div>⚠ Ajoutez une équipe</div>}
              {rounds.length === 0 && <div>⚠ Ajoutez un round</div>}
              {rounds.length > 0 && rounds.some(r => r.questions.length === 0) && <div>⚠ Des rounds sont vides</div>}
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
              ? <div className="empty-hint">Aucun round. Créez-en un.</div>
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
