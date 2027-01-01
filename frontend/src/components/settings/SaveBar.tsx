import { useNavigate } from 'react-router-dom'

export type Note = { bad?: boolean; text: string } | null

/** Save and Cancel, with what happened beside them. Cancel leaves without saving. */
export default function SaveBar({ saving, note, label = 'Save' }: { saving: boolean; note: Note; label?: string }) {
  const navigate = useNavigate()
  return (
    <div className="flex flex-wrap items-center gap-4">
      <button type="submit" disabled={saving} className="btn-maroon min-w-32">
        {saving ? 'Saving…' : label}
      </button>
      <button
        type="button"
        disabled={saving}
        onClick={() => navigate('/settings')}
        className="-ml-2 min-h-11 rounded-full px-4 font-semibold text-fg-muted hover:bg-fg/5 hover:text-fg md:hidden"
      >
        Cancel
      </button>
      {note && (
        <p role={note.bad ? 'alert' : 'status'} className={`font-semibold ${note.bad ? 'text-signal' : 'text-success'}`}>
          {note.text}
        </p>
      )}
    </div>
  )
}
