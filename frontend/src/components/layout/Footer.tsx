import { Mail, MapPin } from 'lucide-react'
import { Link } from 'react-router-dom'
import { ICON } from '../../lib/icons'
import Logo from '../brand/Logo'
import DataSaverSwitch from '../ui/DataSaverSwitch'

const YEAR = new Date().getFullYear()

const columns = [
  {
    title: 'Quick Links',
    links: [
      { to: '/start', label: 'Start Here' },
      { to: '/about', label: 'About the Faculty' },
      { to: '/departments', label: 'Departments' },
      { to: '/leadership/staff', label: 'Staff Directory' },
      { to: '/constitution', label: 'Constitution' },
    ],
  },
  {
    title: 'Student Services',
    links: [
      { to: '/tutorials', label: 'Portal Guides' },
      { to: '/scams', label: 'Scam Alert' },
      { to: '/voice', label: 'Student Voice' },
      { to: '/leadership/students', label: 'Student Leaders' },
      { to: '/privacy', label: 'Privacy Notice' },
    ],
  },
]

/** Maroon gradient footer, matching the UAT portal. */
export default function Footer() {
  return (
    <footer className="bg-footer px-6 pb-24 pt-12 text-white md:pb-6">
      <div className="mx-auto grid max-w-[1400px] gap-10 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <Logo variant="dark" />
          <p className="mt-4 text-white/90">
            Basic and Applied Sciences Student Association, University of Africa, Toru-Orua.
          </p>
          <p className="mt-2 font-semibold">Knowledge, Research &amp; Service.</p>
        </div>

        {columns.map((column) => (
          <div key={column.title}>
            <h3 className="mb-5 text-xl font-semibold">{column.title}</h3>
            <ul className="space-y-1">
              {column.links.map((link) => (
                <li key={link.to}>
                  <Link
                    to={link.to}
                    className="inline-flex min-h-11 items-center text-white/90 transition-colors hover:text-white"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}

        <div>
          <h3 className="mb-5 text-xl font-semibold">Contact</h3>
          <ul className="space-y-3 text-white/90">
            <li className="flex gap-3">
              <MapPin size={ICON.md} className="mt-0.5 shrink-0" aria-hidden />
              Faculty of Basic and Applied Sciences, University of Africa, Toru-Orua, Bayelsa State
            </li>
            <li className="flex items-center gap-3">
              <Mail size={ICON.md} className="shrink-0" aria-hidden />
              <a href="mailto:info@bassa.uat.com" className="inline-flex min-h-11 items-center hover:text-white">
                info@bassa.uat.com
              </a>
            </li>
            <li>
              <a
                href="https://my.uat.edu.ng"
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-11 items-center font-semibold text-white underline-offset-4 hover:underline"
              >
                UAT Academic Portal
              </a>
            </li>
          </ul>
        </div>
      </div>

      <div className="mx-auto mt-10 flex max-w-[1400px] flex-col-reverse items-center gap-4 border-t border-white/20 pt-5 text-sm text-white/90 sm:flex-row sm:justify-between">
        <p className="text-center sm:text-left">
          &copy; {YEAR} Bassa. Basic and Applied Sciences Student Association.
        </p>
        <DataSaverSwitch className="max-w-xs" />
      </div>
    </footer>
  )
}
