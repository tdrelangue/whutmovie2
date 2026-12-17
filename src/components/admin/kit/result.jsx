/** The answer to a save, next to the button that asked for it. */
export function Result({ answer, className = "" }) {
  return (
    <p role={answer?.error ? "alert" : "status"} className={`form-result ${answer?.error ? "error" : "ok"} ${className}`}>
      {answer?.error ?? answer?.ok}
    </p>
  );
}
