import { Link } from 'react-router-dom'
import { usePage } from '../lib/usePage'

export function NotFoundPage() {
  usePage('Page not found')
  return (
    <div className="stack">
      <h1>Page not found</h1>
      <p>
        <Link to="/">Back to the overview</Link>
      </p>
    </div>
  )
}
