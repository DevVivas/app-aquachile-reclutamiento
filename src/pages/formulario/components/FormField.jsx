export default function FormField({ label, htmlFor, error, children }) {
  const errorId = htmlFor ? `${htmlFor}-feedback` : undefined

  return (
    <div>
      <label htmlFor={htmlFor} className="field-label">
        {label}
      </label>
      {children}
      {error && (
        <p id={errorId} className="field-error" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}
