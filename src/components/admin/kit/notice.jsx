/**
 * The one-line message shown after a save, from `?saved=` or `?error=`.
 * `messages` maps each code to its text.
 */
export function Notice({ searchParams, messages }) {
  const saved = searchParams?.saved;
  const error = searchParams?.error;
  if (error && messages[`error:${error}`]) {
    return (
      <div className="banner error" role="alert">
        <span aria-hidden="true">⚠</span>
        <div><strong>{messages[`error:${error}`]}</strong></div>
      </div>
    );
  }
  if (saved && messages[saved]) {
    return (
      <div className="banner success" role="status">
        <span aria-hidden="true">✓</span>
        <div><strong>{messages[saved]}</strong></div>
      </div>
    );
  }
  return null;
}
