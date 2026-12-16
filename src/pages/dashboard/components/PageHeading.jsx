export default function PageHeading({ eyebrow, title, children }) {
  return (
    <section className="page-heading">
      <p className="eyebrow">{eyebrow}</p>
      <h1>{title}</h1>
      {children && <p className="page-heading-note">{children}</p>}
    </section>
  )
}
