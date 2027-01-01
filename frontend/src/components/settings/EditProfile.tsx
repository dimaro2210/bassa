import { useEffect, useState } from 'react'
import type { ChangeEvent, FormEvent } from 'react'
import { apiPatchForm } from '../../lib/api'
import { shrinkPhoto } from '../../lib/shrinkPhoto'
import type { SignedInMe } from '../../lib/types'
import { useAuth } from '../../lib/useAuth'
import { problemText } from '../control/CodeForm'
import { field } from '../control/styles'
import Avatar from '../ui/Avatar'
import SaveBar from './SaveBar'
import type { Note } from './SaveBar'

const DEFAULT_COVER = '/images/campus.webp'
const PHOTOS = 'image/jpeg,image/png,image/webp,image/gif'

/** A chosen file and an address to preview it with. */
function usePicture(): [File | null, string | null, (file: File | null) => void] {
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  useEffect(() => {
    if (!file) {
      setPreview(null)
      return
    }
    const url = URL.createObjectURL(file)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [file])
  return [file, preview, setFile]
}

/** What other members see: pictures, name, @name and bio. */
export default function EditProfile({ me }: { me: SignedInMe }) {
  const { refreshMe } = useAuth()
  const [name, setName] = useState(me.name)
  const [handle, setHandle] = useState(me.handle ?? '')
  const [bio, setBio] = useState(me.bio ?? '')
  const [avatar, avatarPreview, setAvatar] = usePicture()
  const [cover, coverPreview, setCover] = usePicture()
  const [noCover, setNoCover] = useState(false)
  const [saving, setSaving] = useState(false)
  const [note, setNote] = useState<Note>(null)

  const pick = (set: (file: File | null) => void) => (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (file) set(file)
  }

  async function save(event: FormEvent) {
    event.preventDefault()
    setSaving(true)
    setNote(null)
    try {
      const form = new FormData()
      form.append('full_name', name.trim())
      form.append('handle', handle.trim())
      form.append('bio', bio.trim())
      if (avatar) form.append('avatar', await shrinkPhoto(avatar))
      if (cover) form.append('cover_image', await shrinkPhoto(cover))
      else if (noCover) form.append('remove_cover', 'true')
      await apiPatchForm('/auth/profile/', form)
      await refreshMe()
      setAvatar(null)
      setCover(null)
      setNoCover(false)
      setNote({ text: 'Saved' })
    } catch (error) {
      setNote({ bad: true, text: problemText(error) })
    }
    setSaving(false)
  }

  const choose = 'inline-flex min-h-11 cursor-pointer items-center rounded-xl px-3 font-semibold text-link hover:bg-link/10 has-focus-visible:ring-2 has-focus-visible:ring-link'
  return (
    <form onSubmit={save} className="space-y-6">
      <div className="flex items-center gap-4">
        <Avatar name={name || me.name} photoUrl={avatarPreview ?? me.avatar_url ?? null} size="md" />
        <label className={choose}>
          Change photo
          <input type="file" accept={PHOTOS} onChange={pick(setAvatar)} className="sr-only" />
        </label>
      </div>
      <div>
        <img
          src={coverPreview ?? (noCover ? DEFAULT_COVER : (me.cover_url ?? DEFAULT_COVER))}
          alt="Your cover"
          className="h-28 w-full rounded-2xl object-cover sm:h-36"
        />
        <div className="mt-1 flex flex-wrap gap-1">
          <label className={choose}>
            Change cover
            <input type="file" accept={PHOTOS} onChange={pick(setCover)} className="sr-only" />
          </label>
          {(coverPreview || (me.cover_url && !noCover)) && (
            <button
              type="button"
              onClick={() => {
                setCover(null)
                setNoCover(true)
              }}
              className={choose}
            >
              Use the default
            </button>
          )}
        </div>
      </div>
      <label className="block">
        <span className="mb-1 block font-semibold text-fg">Name</span>
        <input required autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} className={field} />
      </label>
      <label className="block">
        <span className="mb-1 block font-semibold text-fg">@name</span>
        <input
          required
          maxLength={31}
          autoCapitalize="none"
          autoComplete="off"
          spellCheck={false}
          value={handle}
          onChange={(e) => setHandle(e.target.value)}
          className={field}
        />
        <span className="mt-1 block text-sm text-fg-muted">
          People type @{handle.replace(/^@/, '') || 'name'} to mention you. Letters, numbers and underscores.
        </span>
      </label>
      <label className="block">
        <span className="mb-1 block font-semibold text-fg">Bio</span>
        <textarea rows={4} maxLength={500} value={bio} onChange={(e) => setBio(e.target.value)} className={`${field} py-3`} />
      </label>
      <SaveBar saving={saving} note={note} />
    </form>
  )
}
