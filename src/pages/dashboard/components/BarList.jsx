/** Barras horizontales con el valor escrito. `items`: { label, value }[] */
export default function BarList({ title, items, emptyText }) {
  const max = Math.max(1, ...items.map(({ value }) => value))

  return (
    <section className="panel">
      <h2>{title}</h2>
      {items.length === 0 ? (
        <p className="panel-empty">{emptyText}</p>
      ) : (
        <ul className="bar-list">
          {items.map(({ label, value }) => (
            <li key={label}>
              <span>{label}</span>
              <strong>{value}</strong>
              <span className="bar-track" aria-hidden="true">
                <span className="bar-fill" style={{ width: `${(value / max) * 100}%` }} />
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
