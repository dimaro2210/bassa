import { Fragment } from 'react'
import { Link } from 'react-router-dom'

// Not inside a word, an email address or a web address. Kept the same as backend/publications/tagging.py.
const PATTERN = /(?<![\p{L}\p{N}_&/#@.])(?:#([\p{L}\p{N}_]{2,50})|@([A-Za-z0-9_]{3,30}))(?![\p{L}\p{N}_])/gu

const link = 'relative z-10 font-semibold text-link hover:text-link-hover hover:underline'

/** Plain text with its #tags and @names as links. Only names that belong to someone are linked. */
export default function RichText({ text, mentions }: { text: string; mentions: string[] }) {
  const parts = []
  let end = 0
  for (const match of text.matchAll(PATTERN)) {
    const [whole, tag, name] = match
    const handle = name?.toLowerCase()
    const known = tag ? /\p{L}/u.test(tag) : handle === 'bassa' || mentions.includes(handle)
    if (!known) continue
    parts.push(<Fragment key={end}>{text.slice(end, match.index)}</Fragment>)
    parts.push(
      <Link
        key={`${match.index}-link`}
        to={tag ? `/publications?tag=${encodeURIComponent(tag.toLowerCase())}` : handle === 'bassa' ? '/publications?by=bassa' : `/people/${handle}`}
        className={link}
      >
        {whole}
      </Link>,
    )
    end = match.index + whole.length
  }
  return (
    <>
      {parts}
      {text.slice(end)}
    </>
  )
}
