import { useId, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Check, MapPin } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { fold, suggestCities, type City } from '@/lib/canadian-cities'
import { cn } from '@/lib/utils'

interface CityComboboxProps {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  error?: string
}

/** Bold the part of `name` that matches what the user typed (accent-insensitive). */
function highlight(name: string, query: string): ReactNode {
  const q = fold(query)
  if (!q) return name
  const at = fold(name).indexOf(q)
  // Folding only drops combining marks, so indices line up for these precomposed names.
  if (at < 0 || fold(name).length !== name.length) return name
  return (
    <>
      {name.slice(0, at)}
      <mark className="bg-transparent font-semibold text-foreground">{name.slice(at, at + q.length)}</mark>
      {name.slice(at + q.length)}
    </>
  )
}

/**
 * City field with an autosuggest dropdown (WAI-ARIA combobox with a listbox popup).
 * Free text is allowed: the list helps, it never blocks an unlisted town.
 */
export function CityCombobox({ id, label, value, onChange, error }: CityComboboxProps) {
  const { t } = useTranslation()
  const listId = useId()
  const errorId = `${id}-error`
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const listRef = useRef<HTMLUListElement>(null)

  const options = useMemo(() => suggestCities(value), [value])
  const exact = options.length === 1 && fold(options[0]!.name) === fold(value)
  const showList = open && !exact
  const optionId = (i: number) => `${listId}-opt-${i}`

  function choose(city: City) {
    onChange(city.name)
    setOpen(false)
    setActive(-1)
  }

  function move(delta: number) {
    if (!open) setOpen(true)
    if (options.length === 0) return
    const next = (active + delta + options.length) % options.length
    setActive(next)
    const el = listRef.current?.querySelector<HTMLElement>(`#${CSS.escape(optionId(next))}`)
    el?.scrollIntoView?.({ block: 'nearest' }) // not implemented everywhere (e.g. jsdom)
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      move(1)
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      move(-1)
    } else if (event.key === 'Enter' && showList && active >= 0 && options[active]) {
      event.preventDefault() // pick the city instead of submitting the step
      choose(options[active])
    } else if (event.key === 'Escape' && showList) {
      event.preventDefault()
      setOpen(false)
      setActive(-1)
    }
  }

  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <div className="relative">
        <MapPin aria-hidden className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          id={id}
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={showList}
          aria-controls={listId}
          aria-activedescendant={showList && active >= 0 ? optionId(active) : undefined}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          autoComplete="off"
          spellCheck={false}
          className="ps-9"
          value={value}
          onChange={(e) => {
            onChange(e.target.value)
            setOpen(true)
            setActive(-1)
          }}
          onKeyDown={onKeyDown}
          onBlur={() => {
            setOpen(false)
            setActive(-1)
          }}
        />
        <ul
          ref={listRef}
          id={listId}
          role="listbox"
          aria-label={`${label}: ${t('auth.onboarding.arrival.citySuggestions')}`}
          hidden={!showList}
          className="absolute inset-x-0 top-full z-30 mt-1 max-h-72 overflow-auto rounded-md border border-border bg-card p-1 shadow-lg"
        >
          {options.map((city, i) => {
            const selected = fold(city.name) === fold(value)
            return (
              <li
                key={`${city.name}-${city.region}`}
                id={optionId(i)}
                role="option"
                aria-selected={i === active}
                // mousedown, not click: keeps focus in the input so blur doesn't close first
                onMouseDown={(e) => {
                  e.preventDefault()
                  choose(city)
                }}
                onMouseMove={() => setActive(i)}
                className={cn(
                  'flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-sm px-3 text-sm text-muted-foreground',
                  i === active && 'bg-muted text-foreground',
                )}
              >
                <span className="flex items-center gap-2">
                  <Check aria-hidden className={cn('size-4 shrink-0 text-success', !selected && 'invisible')} />
                  <span className="text-foreground">{highlight(city.name, value)}</span>
                </span>
                <span className="text-xs tabular-nums">{city.region}</span>
              </li>
            )
          })}
        </ul>
        {open && options.length === 0 && value.trim() && (
          <p className="absolute inset-x-0 top-full z-30 mt-1 rounded-md border border-border bg-card px-3 py-3 text-sm text-muted-foreground shadow-lg">
            {t('auth.onboarding.arrival.cityNoMatch')}
          </p>
        )}
      </div>
      <p className="sr-only" aria-live="polite">
        {showList && options.length > 0 ? t('auth.onboarding.arrival.cityResults', { count: options.length }) : ''}
      </p>
      {error && (
        <p id={errorId} className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}
