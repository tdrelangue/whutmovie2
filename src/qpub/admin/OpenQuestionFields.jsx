import { PosterField, VideoFieldEditor } from './MediaFields'
import { VIDEO_FIELDS } from '../utils'
import { GUESS_MAX, HINTS_MAX, acceptedAnswers, hintsFromWords } from '../open-question'
import { useLang } from '../i18n/lang'
import './OpenQuestionFields.css'

// One row per word helps for a title, not for a sentence.
const WORDS_FOR_ROWS = 6

/** How the teams answer this round: out loud to a presenter, or by typing. */
export function AnswerModeEditor({ round, onUpdate }) {
  const { t } = useLang()
  const isTyped = round.answerMode === 'typed'
  return (
    <div className="re-section">
      <span className="lbl">{t('Comment répondent les équipes ?')}</span>
      <div className="answer-mode-btns">
        <button type="button" aria-pressed={!isTyped} className={isTyped ? '' : 'active'} onClick={() => onUpdate(round.id, { answerMode: 'host' })}>
          🎤 {t('À voix haute')}
        </button>
        <button type="button" aria-pressed={isTyped} className={isTyped ? 'active' : ''} onClick={() => onUpdate(round.id, { answerMode: 'typed' })}>
          ⌨ {t('En tapant la réponse')}
        </button>
      </div>
      <p className="answer-mode-note">
        {isTyped
          ? t('Sur les téléphones ou sur cet écran. Le jeu vérifie tout seul, même avec une petite faute.')
          : t('L\'équipe buzze et dit sa réponse. Le présentateur dit si c\'est bon ou pas.')}
      </p>
    </div>
  )
}

function HintRow({ hint, index, onChange, onMoveUp, onRemove }) {
  const { t } = useLang()
  const n = index + 1
  return (
    <li className="hint-row">
      <span className="hint-row-n">{n}</span>
      <input type="text" className="hint-row-word" maxLength={60} value={hint.word}
        placeholder={t('Mot (facultatif)')} aria-label={t('Indice {n} : mot', { n })}
        onChange={e => onChange({ ...hint, word: e.target.value })} />
      <span className="hint-row-equals" aria-hidden="true">=</span>
      <input type="text" className="hint-row-meaning" maxLength={200} value={hint.meaning}
        placeholder={t('Indice…')} aria-label={t('Indice {n} : texte', { n })}
        onChange={e => onChange({ ...hint, meaning: e.target.value })} />
      <button type="button" className="icon-btn sm" disabled={index === 0} onClick={onMoveUp} aria-label={t('Monter')}>▲</button>
      <button type="button" className="icon-btn sm danger" onClick={onRemove} aria-label={t('Supprimer')}>✕</button>
    </li>
  )
}

function HintsEditor({ question, onPatch }) {
  const { t } = useLang()
  const hints = question.hints ?? []
  const setHints = (next) => onPatch({ hints: next })
  const change = (index, hint) => setHints(hints.map((old, i) => (i === index ? hint : old)))
  const moveUp = (index) => setHints(hints.map((old, i) => {
    if (i === index - 1) return hints[index]
    return i === index ? hints[index - 1] : old
  }))
  const wordHints = hintsFromWords(question.text)

  return (
    <div className="qi-row hints-editor">
      <span className="lbl">{t('Indices, montrés un par un dans cet ordre (optionnel)')}</span>
      {hints.length > 0 && (
        <ol className="hint-rows">
          {hints.map((hint, i) => (
            <HintRow key={i} hint={hint} index={i} onChange={next => change(i, next)}
              onMoveUp={() => moveUp(i)} onRemove={() => setHints(hints.filter((_, j) => j !== i))} />
          ))}
        </ol>
      )}
      <div className="video-field-row">
        {hints.length === 0 && wordHints.length > 0 && wordHints.length <= WORDS_FOR_ROWS && (
          <button type="button" className="file-btn" onClick={() => setHints(wordHints)}>{t('Un indice par mot de la question')}</button>
        )}
        {hints.length < HINTS_MAX && (
          <button type="button" className="add-btn sm" onClick={() => setHints([...hints, { word: '', meaning: '' }])}>+ {t('Indice')}</button>
        )}
      </div>
      <span className="answer-mode-note">{t('Avec un mot : « Bellum = guerre ». Sans mot : « Film de 1977 ».')}</span>
    </div>
  )
}

/** An open question's own fields: what is asked, the answer, the hints. */
export function OpenQuestionFields({ question, round, onPatch }) {
  const { t } = useLang()
  const isTyped = round.answerMode === 'typed'
  const handleText = (field) => (e) => onPatch({ [field]: e.target.value })
  return (
    <>
      <label className="qi-row">
        <span className="lbl">{t('Question, affichée en grand')}</span>
        <textarea className="qi-textarea openq-text-field" rows={2} maxLength={300} placeholder="Bellum Stellaris"
          value={question.text} onChange={handleText('text')} />
      </label>
      <label className="qi-row">
        <span className="lbl">{t('Consigne au-dessus (optionnel)')}</span>
        <input type="text" className="qi-input" maxLength={80} placeholder={t('Quel film, en latin ?')}
          value={question.prompt ?? ''} onChange={handleText('prompt')} />
      </label>
      <label className="qi-row">
        <span className="lbl">{t('Réponse attendue')}</span>
        <input type="text" className="qi-input" maxLength={GUESS_MAX} placeholder={t('La Guerre des étoiles')}
          value={question.expected ?? ''} onChange={handleText('expected')} />
      </label>
      {isTyped && (
        <label className="qi-row">
          <span className="lbl">{t('Autres réponses acceptées, séparées par ;')}</span>
          <input type="text" className="qi-input" maxLength={400} placeholder="Star Wars ; Star Wars 4"
            value={question.alsoAccepted ?? ''} onChange={handleText('alsoAccepted')} />
        </label>
      )}
      {isTyped && acceptedAnswers(question).length === 0 && (
        <span className="url-warn">⚠ {t('Sans réponse attendue, personne ne peut avoir bon.')}</span>
      )}
      <HintsEditor question={question} onPatch={onPatch} />
      <div className="qi-row">
        <span className="lbl">{t('Image (optionnel)')}</span>
        <PosterField question={question} onPatch={onPatch} />
      </div>
      <VideoFieldEditor label={t('Vidéo (optionnel)')} icon="🎬" noun={t('Vidéo')}
        question={question} field={VIDEO_FIELDS[0]} onPatch={onPatch} />
    </>
  )
}
