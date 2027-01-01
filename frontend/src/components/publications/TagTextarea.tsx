import { useEffect, useId, useRef, useState } from 'react'
import type { ComponentProps } from 'react'
import { apiGet } from '../../lib/api'
import type { TagSuggestion } from '../../lib/types'
import Avatar from '../ui/Avatar'

interface Typing {
  sign: '#' | '@'
  word: string
  start: number
}

/** The #tag or @name being typed just before the cursor. */
function typingAt(text: string, caret: number): Typing | null {
  const match = /(?:^|[\s(])([#@])([\p{L}\p{N}_]*)$/u.exec(text.slice(0, caret))
  return match ? { sign: match[1] as '#' | '@', word: match[2], start: caret - match[2].length - 1 } : null
}

type Props = Omit<ComponentProps<'textarea'>, 'value' | 'onChange' | 'ref'> & {
  value: string
  onValue: (value: string) => void
  /** Where the list opens. */
  side?: 'above' | 'below'
  wrapClassName?: string
}

/** A text box that suggests people after @ and tags after #. */
export default function TagTextarea({ value, onValue, side = 'below', wrapClassName = '', onKeyDown, ...rest }: Props) {
  const box = useRef<HTMLTextAreaElement>(null)
  const listId = useId()
  const [typing, setTyping] = useState<Typing | null>(null)
  const [options, setOptions] = useState<TagSuggestion[]>([])
  const [active, setActive] = useState(0)
  const open = typing !== null && options.length > 0

  const sign = typing?.sign
  const word = typing?.word
  useEffect(() => {
    if (!sign || word === undefined || (sign === '@' && word.length < 2)) {
      setOptions([])
      return
    }
    const controller = new AbortController()
    const timer = window.setTimeout(() => {
      apiGet<{ results: TagSuggestion[] }>(
        `/publications/${sign === '@' ? 'people' : 'tags'}/?q=${encodeURIComponent(word)}`,
        controller.signal,
      )
        .then(({ results }) => {
          // Nothing to offer when the only suggestion is already typed.
          setOptions(results.length === 1 && results[0].value === word.toLowerCase() ? [] : results)
          setActive(0)
        })
        .catch(() => undefined)
    }, 180)
    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [sign, word])

  function look() {
    const el = box.current
    if (el) setTyping(typingAt(el.value, el.selectionStart))
  }

  function choose(option: TagSuggestion) {
    if (!typing) return
    const after = value.slice(typing.start + 1 + typing.word.length)
    const before = `${value.slice(0, typing.start)}${typing.sign}${option.value} `
    onValue(before + after.replace(/^ /, ''))
    setTyping(null)
    setOptions([])
    requestAnimationFrame(() => {
      box.current?.focus()
      box.current?.setSelectionRange(before.length, before.length)
    })
  }

  return (
    <div className={`relative ${wrapClassName}`}>
      <textarea
        {...rest}
        ref={box}
        value={value}
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={open ? `${listId}-${active}` : undefined}
        onChange={(e) => {
          onValue(e.target.value)
          setTyping(typingAt(e.target.value, e.target.selectionStart))
        }}
        onClick={look}
        onKeyUp={(e) => {
          if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) look()
        }}
        onBlur={() => setTyping(null)}
        onKeyDown={(e) => {
          if (open) {
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
              e.preventDefault()
              const step = e.key === 'ArrowDown' ? 1 : -1
              setActive((active + step + options.length) % options.length)
              return
            }
            if (e.key === 'Enter' || e.key === 'Tab') {
              e.preventDefault()
              choose(options[active])
              return
            }
            if (e.key === 'Escape') {
              e.preventDefault()
              e.stopPropagation()
              // The sheet around this also listens for Escape.
              e.nativeEvent.stopImmediatePropagation()
              setTyping(null)
              return
            }
          }
          onKeyDown?.(e)
        }}
      />
      {open && (
        <ul
          id={listId}
          role="listbox"
          aria-label={sign === '@' ? 'People' : 'Tags'}
          className={`absolute inset-x-0 z-30 max-h-60 overflow-y-auto rounded-2xl bg-card py-1 shadow-float ring-1 ring-line ${
            side === 'above' ? 'bottom-full mb-2' : 'top-full mt-2'
          }`}
        >
          {options.map((option, i) => (
            <li
              key={option.value}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              // Before the text box loses focus.
              onPointerDown={(e) => {
                e.preventDefault()
                choose(option)
              }}
              onPointerEnter={() => setActive(i)}
              className={`flex min-h-12 cursor-pointer items-center gap-3 px-3 py-1.5 ${i === active ? 'bg-fg/5' : ''}`}
            >
              {sign === '@' && <Avatar name={option.label} photoUrl={option.avatar_url} size="sm" />}
              <span className="min-w-0 leading-tight">
                <span className="block truncate font-semibold text-fg">
                  {sign}
                  {option.value}
                </span>
                <span className="block truncate text-sm text-fg-muted">{option.label}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
