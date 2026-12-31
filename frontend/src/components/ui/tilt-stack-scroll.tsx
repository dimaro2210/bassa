import { useEffect, useRef } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'

export type TiltStackCard = {
  title: string
  /** Small line above the title, e.g. "7 days · Dolomites". */
  kicker?: string
  description: string
  image: string
  alt?: string
  /** Short chips under the copy. */
  tags?: string[]
  /** Big figure on the right, e.g. "€1,840". */
  price?: string
  priceNote?: string
  cta?: string
  href?: string
  /** Tint for the chip dots and the button. */
  accent?: string
}

export type TiltStackScrollProps = {
  cards: TiltStackCard[]
  eyebrow?: string
  heading?: string
  /** Height of the sticky stage; the section scrolls one stage per card. */
  height?: string
  /** Scroll track height allocated per card (defaults to `height`). */
  stepHeight?: string
  /** Settle on the nearest card when scrolling stops. */
  snap?: boolean
  className?: string
}

// #region pose
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v)
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3)

type Pose = { y: number; scale: number; rx: number; rz: number; shade: number; opacity: number }

/**
 * Where card i sits when the scroll is at p (0 = first card, n-1 = last).
 * A card slides up tilted and turned, lands flat, then tips back and shrinks
 * as later cards land on it. y is a percentage of the card's own height.
 */
function pose(p: number, i: number, reduced: boolean): Pose {
  const enter = i === 0 ? 1 : clamp(p - (i - 1), 0, 1)
  const depth = clamp(p - i, 0, 3)
  if (reduced) {
    return { y: 0, scale: 1, rx: 0, rz: 0, shade: Math.min(depth, 1) * 0.5, opacity: enter >= 1 ? 1 : enter }
  }
  const e = easeOut(enter)
  return {
    y: (1 - e) * 130 - depth * 3.2,
    scale: (1 - depth * 0.07) * (0.9 + 0.1 * e),
    rx: (1 - e) * 22 - depth * 9,
    rz: (1 - e) * (i % 2 ? 5 : -5),
    shade: Math.min(depth, 2) * 0.34,
    opacity: depth > 2.6 ? clamp((3 - depth) / 0.4, 0, 1) : 1,
  }
}

const toTransform = (q: Pose) =>
  `translate3d(0,${q.y.toFixed(3)}%,0) perspective(1400px) rotateX(${q.rx.toFixed(3)}deg) rotateZ(${q.rz.toFixed(3)}deg) scale(${q.scale.toFixed(4)})`

const pad2 = (n: number) => (n < 10 ? '0' : '') + n
// #endregion

const SERIF = '"Iowan Old Style","Palatino Linotype",Palatino,"Book Antiqua",Georgia,serif'
const MONO = 'ui-monospace,"SF Mono","Cascadia Mono",Menlo,Consolas,monospace'

const CSS =
  '.tss-track{position:relative;width:100%}' +
  '.tss-stage{position:sticky;top:calc(4.25rem + 8px);height:calc(100svh - 9.25rem);min-height:460px;display:flex;flex-direction:column;overflow:hidden;border-radius:28px;border:1px solid var(--color-border,var(--line));background:var(--color-background,linear-gradient(135deg,var(--sunken-from) 0%,var(--sunken-to) 100%));color:var(--color-foreground,var(--fg));box-sizing:border-box;padding:clamp(18px,3vh,34px) clamp(16px,3vw,32px) clamp(18px,3vh,30px);box-shadow:var(--shadow-card)}' +
  '@media (min-width:640px){.tss-stage{top:calc(5rem + 12px);height:calc(100svh - 6.5rem);border-radius:36px}}' +
  '.tss-head{position:relative;z-index:5;width:100%;max-width:1080px;margin:0 auto clamp(12px,2vh,18px);display:flex;align-items:flex-end;justify-content:space-between;gap:20px}' +
  '.tss-eyebrow{font:600 12px/1 ' + MONO + ';letter-spacing:.2em;text-transform:uppercase;color:var(--heading,var(--color-muted-foreground,var(--fg-muted)));margin:0 0 8px}' +
  '.tss-h{font:700 clamp(24px,4vw,46px)/1.05 ' + SERIF + ';letter-spacing:-.02em;margin:0;max-width:22ch;color:var(--heading,var(--color-foreground,var(--fg)))}' +
  '.tss-h span{display:inline-block}' +
  '.tss-count{flex:none;font:500 12px/1 ' + MONO + ';letter-spacing:.12em;color:var(--color-muted-foreground,var(--fg-muted));display:flex;align-items:center;gap:12px}' +
  '.tss-count b{font-weight:600;color:var(--color-foreground,var(--fg));font-size:22px;letter-spacing:0}' +
  '.tss-rail{width:90px;height:3px;border-radius:2px;background:var(--color-border,var(--line));overflow:hidden}' +
  '.tss-rail i{display:block;height:100%;width:100%;background:var(--heading,var(--color-foreground,var(--fg)));transform-origin:0 50%;transform:scaleX(0)}' +
  '.tss-deck{position:relative;flex:1;width:100%;max-width:1080px;margin:clamp(10px,2vh,24px) auto 0;min-height:0}' +
  '.tss-card{position:absolute;inset:0;border-radius:26px;overflow:hidden;transform-origin:50% 0;will-change:transform;backface-visibility:hidden;background:#0c0c0e;color:#fff;' +
  'box-shadow:0 1px 0 rgba(255,255,255,.18) inset,0 0 0 1px rgba(0,0,0,.08),0 50px 90px -40px rgba(8,10,20,.55),0 18px 40px -20px rgba(8,10,20,.45)}' +
  '.tss-card>img{position:absolute;inset:0;width:100%;height:100%;max-width:none;object-fit:cover;display:block;transform:scale(1.06)}' +
  '.tss-card::before{content:"";position:absolute;inset:0;z-index:1;background:linear-gradient(90deg,rgba(6,7,12,.86) 0%,rgba(6,7,12,.62) 42%,rgba(6,7,12,.14) 78%),linear-gradient(0deg,rgba(6,7,12,.68),rgba(6,7,12,0) 48%)}' +
  '.tss-shade{position:absolute;inset:0;z-index:4;background:#05060a;opacity:0;pointer-events:none}' +
  '.tss-body{position:absolute;inset:0;z-index:2;display:flex;flex-direction:column;justify-content:space-between;padding:clamp(20px,3.2vw,40px)}' +
  '.tss-top{display:flex;justify-content:space-between;align-items:flex-start;gap:16px}' +
  '.tss-num{font:400 clamp(48px,7.5vw,96px)/.8 ' + SERIF + ';letter-spacing:-.04em;color:rgba(255,255,255,.92);font-feature-settings:"lnum"}' +
  '.tss-kick{font:500 12px/1.2 ' + MONO + ';letter-spacing:.08em;text-transform:uppercase;padding:9px 12px;border-radius:999px;background:rgba(255,255,255,.12);border:1px solid rgba(255,255,255,.18);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);text-align:right}' +
  '.tss-bottom{display:flex;align-items:flex-end;justify-content:space-between;gap:28px}' +
  '.tss-copy{max-width:490px}' +
  '.tss-title{font:600 clamp(26px,4vw,50px)/1 ' + SERIF + ';letter-spacing:-.02em;margin:0 0 12px}' +
  '.tss-desc{font:400 clamp(14px,1.3vw,16px)/1.55 ui-sans-serif,system-ui,sans-serif;color:rgba(255,255,255,.82);margin:0 0 16px}' +
  '.tss-tags{display:flex;flex-wrap:wrap;gap:8px;margin:0;padding:0;list-style:none}' +
  '.tss-tags li{display:flex;align-items:center;gap:7px;font:500 12px/1 ui-sans-serif,system-ui,sans-serif;padding:8px 11px;border-radius:999px;background:rgba(0,0,0,.32);border:1px solid rgba(255,255,255,.16)}' +
  '.tss-tags li::before{content:"";width:6px;height:6px;border-radius:50%;background:var(--tss-accent)}' +
  '.tss-buy{flex:none;text-align:right}' +
  '.tss-price{font:400 clamp(28px,3.4vw,44px)/1 ' + SERIF + ';letter-spacing:-.02em}' +
  '.tss-note{display:block;font:500 12px/1 ' + MONO + ';letter-spacing:.1em;text-transform:uppercase;color:rgba(255,255,255,.65);margin:8px 0 16px}' +
  '.tss-cta{display:inline-flex;align-items:center;gap:10px;min-height:44px;font:600 14px/1 ui-sans-serif,system-ui,sans-serif;color:#ffffff;background:var(--tss-accent);padding:12px 20px;border-radius:999px;text-decoration:none;border:0;cursor:pointer;' +
  'box-shadow:0 4px 12px rgb(0 0 0 / 0.25);transition:transform .25s ease,opacity .2s}' +
  '.tss-cta:hover{transform:translateY(-2px) scale(1.03)}' +
  '.tss-cta:active{transform:scale(.97)}' +
  '.tss-cta:focus-visible{outline:2px solid #fff;outline-offset:3px}' +
  '.tss-cta svg{transition:transform .35s cubic-bezier(.34,1.56,.64,1)}' +
  '.tss-cta:hover svg{transform:translateX(3px)}' +
  '@media (max-width:640px){.tss-bottom{flex-direction:column;align-items:flex-start;gap:14px}.tss-buy{text-align:left;display:flex;align-items:center;gap:16px;width:100%;justify-content:space-between}.tss-note{margin:6px 0 0}' +
  '.tss-card::before{background:linear-gradient(0deg,rgba(6,7,12,.92) 0%,rgba(6,7,12,.64) 58%,rgba(6,7,12,.16) 100%)}.tss-desc{display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}.tss-head{flex-direction:column;align-items:flex-start;gap:10px}.tss-card{border-radius:22px}}' +
  // Small phones: keep what matters (title, text, button) inside the card.
  '@media (max-width:640px) and (max-height:760px){.tss-tags,.tss-kick{display:none}.tss-num{font-size:40px}}' +
  // Very short screens (a phone on its side): a plain swipeable row, since a pinned stage would not fit.
  '@media (max-height:520px){.tss-track{height:auto!important}.tss-stage{position:static;height:auto;min-height:0}.tss-count{display:none}' +
  '.tss-deck{display:flex;gap:14px;overflow-x:auto;scroll-snap-type:x mandatory;scrollbar-width:none}' +
  '.tss-card{position:relative;inset:auto;flex:0 0 min(440px,86%);height:270px;transform:none!important;opacity:1!important;scroll-snap-align:start}.tss-shade,.tss-tags{display:none}}' +
  '@media (prefers-reduced-motion:reduce){.tss-cta,.tss-cta svg{transition:none}}'

export default function TiltStackScroll({
  cards,
  eyebrow = 'Quick Access',
  heading = 'Everything you need at your fingertips',
  height,
  stepHeight = '62svh',
  snap = true,
  className = '',
}: TiltStackScrollProps) {
  const track = useRef<HTMLDivElement | null>(null)
  const stage = useRef<HTMLElement | null>(null)
  const els = useRef<(HTMLElement | null)[]>([])
  const shades = useRef<(HTMLDivElement | null)[]>([])
  const count = useRef<HTMLElement | null>(null)
  const rail = useRef<HTMLElement | null>(null)
  const headWords = useRef<HTMLHeadingElement | null>(null)
  const lastIdxRef = useRef(-1)
  const progressRef = useRef(0)
  const reducedRef = useRef(false)
  const n = cards.length
  const perCardHeight = stepHeight ?? height ?? '100svh'

  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger)
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    reducedRef.current = mq.matches
    progressRef.current = 0

    const paint = () => {
      const p = progressRef.current
      const reduced = reducedRef.current
      for (let i = 0; i < n; i++) {
        const el = els.current[i]
        if (!el) continue
        const q = pose(p, i, reduced)
        el.style.transform = toTransform(q)
        el.style.opacity = String(q.opacity)
        const sh = shades.current[i]
        if (sh) sh.style.opacity = String(q.shade)
      }
      const idx = clamp(Math.round(p), 0, Math.max(n - 1, 0))
      if (idx !== lastIdxRef.current && count.current) {
        lastIdxRef.current = idx
        count.current.textContent = pad2(idx + 1)
      }
      if (rail.current) rail.current.style.transform = `scaleX(${(n > 1 ? p / (n - 1) : 1).toFixed(4)})`
    }

    const stickyTop = () => (stage.current ? parseFloat(getComputedStyle(stage.current).top) || 0 : 0)
    const stickyEnd = () => {
      const top = stickyTop()
      const h = stage.current ? stage.current.getBoundingClientRect().height : window.innerHeight
      return Math.round(top + h)
    }

    const trigger = ScrollTrigger.create({
      trigger: track.current,
      start: () => `top ${Math.round(stickyTop())}px`,
      end: () => `bottom ${stickyEnd()}px`,
      invalidateOnRefresh: true,
      onUpdate: (self) => {
        progressRef.current = self.progress * Math.max(n - 1, 0)
        paint()
      },
      snap:
        snap && !reducedRef.current && n > 1
          ? { snapTo: 1 / (n - 1), duration: { min: 0.25, max: 0.7 }, delay: 0.08, ease: 'power2.inOut' }
          : undefined,
    })
    ScrollTrigger.refresh()
    paint()

    // Entrance: the heading words rise, the first card lands from a tilt.
    // In a context so a StrictMode remount reverts the from() states instead of freezing them.
    const ctx = gsap.context(() => {
      if (reducedRef.current) return
      const intro = gsap.timeline({ defaults: { ease: 'expo.out' } })
      const words = headWords.current ? headWords.current.querySelectorAll('.tss-w') : []
      intro.from(words, { yPercent: 110, opacity: 0, rotate: 4, duration: 1.1, stagger: 0.06 }, 0.1)
      if (els.current[0]) {
        intro.from(els.current[0], { yPercent: 18, rotateX: 18, scale: 0.92, opacity: 0, duration: 1.4, clearProps: 'rotateX' }, 0.25)
      }
      intro.eventCallback('onComplete', paint)
    })

    const onMotionChange = () => {
      reducedRef.current = mq.matches
      paint()
    }
    mq.addEventListener('change', onMotionChange)
    return () => {
      mq.removeEventListener('change', onMotionChange)
      trigger.kill()
      ctx.revert()
      paint()
    }
  }, [n, snap])

  return (
    <div
      ref={track}
      className={`tss-track ${className}`}
      style={{ height: `calc(${perCardHeight} * ${Math.max(n, 1)})` }}
    >
      <style>{CSS}</style>
      <section
        ref={stage}
        className="tss-stage"
        style={height ? { height } : undefined}
        aria-roledescription="carousel"
        aria-label={heading}
      >
        <header className="tss-head">
          <div>
            <p className="tss-eyebrow">{eyebrow}</p>
            <h2 className="tss-h" ref={headWords}>
              {heading.split(' ').map((w, i) => (
                <span key={`${w}-${i}`} style={{ overflow: 'hidden', paddingBottom: 4 }}>
                  <span className="tss-w">{w}</span>
                  {'\u00A0'}
                </span>
              ))}
            </h2>
          </div>
          <div className="tss-count" aria-hidden="true">
            <b ref={count}>01</b> / {pad2(n)}
            <span className="tss-rail">
              <i ref={rail} />
            </span>
          </div>
        </header>
        <div className="tss-deck">
          {cards.map((c, i) => (
            <article
              key={c.title + i}
              className="tss-card"
              ref={(el) => {
                els.current[i] = el
              }}
              style={{ zIndex: i + 1, ['--tss-accent' as string]: c.accent ?? '#f4d35e' }}
              aria-roledescription="slide"
              aria-label={`${pad2(i + 1)} of ${pad2(n)}: ${c.title}`}
            >
              <img
                src={c.image}
                alt={c.alt ?? ''}
                className="decorative-img"
                draggable={false}
                loading={i < 2 ? 'eager' : 'lazy'}
              />
              <div className="tss-body">
                <div className="tss-top">
                  <span className="tss-num">{pad2(i + 1)}</span>
                  {c.kicker && <span className="tss-kick">{c.kicker}</span>}
                </div>
                <div className="tss-bottom">
                  <div className="tss-copy">
                    <h3 className="tss-title">{c.title}</h3>
                    <p className="tss-desc">{c.description}</p>
                    {c.tags && c.tags.length > 0 && (
                      <ul className="tss-tags">
                        {c.tags.map((t) => (
                          <li key={t}>{t}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                  {(c.price || c.cta || c.href) && (
                    <div className="tss-buy">
                      {c.price && (
                        <div>
                          <div className="tss-price">{c.price}</div>
                          {c.priceNote && <span className="tss-note">{c.priceNote}</span>}
                        </div>
                      )}
                      {c.href?.startsWith('/') ? (
                        <Link className="tss-cta" to={c.href}>
                          {c.cta ?? 'Open'}
                          <ArrowRight size={14} aria-hidden="true" />
                        </Link>
                      ) : (
                        <a
                          className="tss-cta"
                          href={c.href ?? '#'}
                          onClick={c.href ? undefined : (e) => e.preventDefault()}
                        >
                          {c.cta ?? 'Open'}
                          <ArrowRight size={14} aria-hidden="true" />
                        </a>
                      )}
                    </div>
                  )}
                </div>
              </div>
              <div
                className="tss-shade"
                ref={(el) => {
                  shades.current[i] = el
                }}
              />
            </article>
          ))}
        </div>
      </section>
    </div>
  )
}
