import { Fragment } from 'react'

type Block = { kind: 'p' | 'ul' | 'ol'; lines: string[] }

const BULLET = /^\s*[-•*]\s+/
const NUMBERED = /^\s*\d+[.)]\s+/

/** Splits plain lesson text into paragraphs and simple lists (blank-line separated; `-`, `•`, `1.` markers). */
function parseBody(text: string): Block[] {
  return text
    .split(/\n\s*\n/)
    .map((chunk) => chunk.trim())
    .filter(Boolean)
    .map((chunk): Block => {
      const lines = chunk.split('\n').map((l) => l.trim()).filter(Boolean)
      if (lines.length > 0 && lines.every((l) => BULLET.test(l))) {
        return { kind: 'ul', lines: lines.map((l) => l.replace(BULLET, '')) }
      }
      if (lines.length > 0 && lines.every((l) => NUMBERED.test(l))) {
        return { kind: 'ol', lines: lines.map((l) => l.replace(NUMBERED, '')) }
      }
      return { kind: 'p', lines }
    })
}

export function LessonBody({ text }: { text: string }) {
  return (
    <div className="max-w-prose space-y-4 text-base leading-relaxed">
      {parseBody(text).map((block, i) => {
        if (block.kind === 'ul' || block.kind === 'ol') {
          const List = block.kind
          return (
            <List key={i} className={`space-y-1 ps-6 ${block.kind === 'ul' ? 'list-disc' : 'list-decimal'}`}>
              {block.lines.map((line, j) => (
                <li key={j}>{line}</li>
              ))}
            </List>
          )
        }
        return (
          <p key={i}>
            {block.lines.map((line, j) => (
              <Fragment key={j}>
                {j > 0 && <br />}
                {line}
              </Fragment>
            ))}
          </p>
        )
      })}
    </div>
  )
}
