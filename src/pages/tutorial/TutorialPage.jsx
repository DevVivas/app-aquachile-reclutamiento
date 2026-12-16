import { Link, Navigate } from 'react-router-dom'
import { useAuth } from '@/auth/useAuth.js'
import { ROLE_LABELS } from '@/constants/roles.js'
import { ROUTES } from '@/constants/routes.js'
import PageHeading from '@/pages/dashboard/components/PageHeading.jsx'
import { TUTORIALS } from './tutorials.js'

export default function TutorialPage() {
  const { user } = useAuth()
  const tutorial = TUTORIALS[user?.rol]

  if (!tutorial) return <Navigate to={ROUTES.ADMIN} replace />

  return (
    <div className="dashboard-content tutorial">
      <PageHeading eyebrow={ROLE_LABELS[user.rol].toUpperCase()} title="Tutorial">
        {tutorial.intro}
      </PageHeading>

      <ol className="tutorial-steps">
        {tutorial.steps.map(({ title, text }) => (
          <li key={title}>
            <h2>{title}</h2>
            <p>{text}</p>
          </li>
        ))}
      </ol>

      <section className="panel" aria-labelledby="tutorial-questions">
        <h2 id="tutorial-questions">Preguntas frecuentes</h2>
        {tutorial.questions.map(({ question, answer }) => (
          <details key={question} className="tutorial-question">
            <summary>{question}</summary>
            <p>{answer}</p>
          </details>
        ))}
      </section>

      <Link className="tutorial-back" to={ROUTES.ADMIN}>
        Ir a mi panel
      </Link>
    </div>
  )
}
