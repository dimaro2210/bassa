const SHORT_SIDE = 480
const BITRATE = 1_050_000
const BIGGEST = 24 * 1024 * 1024
export const MAX_SECONDS = 60

/** Something the person can read. */
export class VideoProblem extends Error {}

export interface Cut {
  start: number
  end: number
  muted: boolean
}

/**
 * Makes a video small on the phone, before any of it is sent: cut to length, 480p, no
 * hidden details such as where it was filmed. About 8 MB for a minute.
 */
export async function prepareVideo(file: File, cut: Cut, onProgress: (part: number) => void, signal: AbortSignal): Promise<File> {
  // Loaded only when somebody posts a video.
  const m = await import('mediabunny')
  const input = new m.Input({ formats: m.ALL_FORMATS, source: new m.BlobSource(file) })
  const track = await input.getPrimaryVideoTrack().catch(() => null)
  if (!track) throw new VideoProblem('We could not read this video. Try another one.')

  const scale = Math.min(1, SHORT_SIDE / Math.min(track.displayWidth, track.displayHeight))
  const even = (side: number) => Math.max(2, Math.round((side * scale) / 2) * 2)
  const width = even(track.displayWidth)
  const height = even(track.displayHeight)
  const canShrink = (await track.canDecode()) && (await m.canEncodeVideo('avc', { width, height, bitrate: BITRATE }))

  const target = new m.BufferTarget()
  const conversion = await m.Conversion.init({
    input,
    output: new m.Output({ format: new m.Mp4OutputFormat({ fastStart: 'in-memory' }), target }),
    tracks: 'primary',
    trim: { start: cut.start, end: cut.end },
    tags: {},
    video: canShrink
      ? { width, height, fit: 'contain', codec: 'avc', bitrate: BITRATE, forceTranscode: true, allowTransformationMetadata: false }
      : {},
    audio: cut.muted ? { discard: true } : { codec: 'aac' },
  })
  const keptPicture = conversion.utilizedTracks.some((t) => t.type === 'video')
  if (!conversion.isValid || !keptPicture) throw new VideoProblem('This phone cannot prepare that video. Update your browser, or try a shorter one.')
  const lostSound = !cut.muted && conversion.discardedTracks.some((t) => t.track.type === 'audio')
  if (lostSound && !window.confirm('Your browser cannot keep the sound of this video. Post it without sound?')) throw new DOMException('', 'AbortError')

  conversion.onProgress = onProgress
  const stop = () => void conversion.cancel()
  signal.addEventListener('abort', stop)
  try {
    await conversion.execute()
  } catch (error) {
    if (signal.aborted) throw new DOMException('', 'AbortError')
    throw error instanceof VideoProblem ? error : new VideoProblem('This video could not be prepared. Try another one.')
  } finally {
    signal.removeEventListener('abort', stop)
    input.dispose()
  }
  const made = target.buffer
  if (!made) throw new VideoProblem('This video could not be prepared. Try another one.')
  if (made.byteLength > BIGGEST) throw new VideoProblem('This video is too big to send from this phone. Choose a shorter part.')
  return new File([made], 'video.mp4', { type: 'video/mp4' })
}

/** The picture a video is showing now. */
export async function frameOf(video: HTMLVideoElement, longSide = 960): Promise<File | null> {
  if (!video.videoWidth) return null
  const scale = Math.min(1, longSide / Math.max(video.videoWidth, video.videoHeight))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(video.videoWidth * scale)
  canvas.height = Math.round(video.videoHeight * scale)
  canvas.getContext('2d')?.drawImage(video, 0, 0, canvas.width, canvas.height)
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', 0.84))
  return blob && new File([blob], 'cover.jpg', { type: 'image/jpeg' })
}
