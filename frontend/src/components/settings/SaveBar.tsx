export type Note = { bad?: boolean; text: string } | null

/** The Save button, with what happened beside it. */
export default function SaveBar({ saving, note, label = 'Save' }: { saving: boolean; note: Note; label?: string }) {
  return (
    <div className="flex flex-wrap items-center gap-4">
      <button type="submit" disabled={saving} className="btn-maroon min-w-32">
        {saving ? 'Saving…' : label}
      </button>
      {note && (
        <p role={note.bad ? 'alert' : 'status'} className={`font-semibold ${note.bad ? 'text-signal' : 'text-success'}`}>
          {note.text}
        </p>
      )}
    </div>
  )
}
