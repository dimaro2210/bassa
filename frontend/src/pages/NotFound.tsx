import { Link } from 'react-router-dom'

export default function NotFound() {
  return (
    <section className="mx-auto max-w-xl px-4 py-24 text-center">
      <p className="text-7xl font-extrabold text-success">404</p>
      <h1 className="mt-4 text-3xl font-bold text-heading">Page Not Found</h1>
      <p className="mt-3 text-fg-muted">The page you are looking for does not exist or has moved.</p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link to="/" className="btn-maroon">
          Go Home
        </Link>
        <Link to="/search" className="btn-outline">
          Search Bassa
        </Link>
      </div>
    </section>
  )
}
