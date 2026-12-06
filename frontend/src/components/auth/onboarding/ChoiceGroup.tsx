import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

export interface Choice {
  value: string
  label: string
  lang?: string
}

interface ChoiceGroupProps {
  name: string
  /** The step heading, rendered inside the <legend> so the group is named by it. */
  legend: ReactNode
  hint?: string
  choices: Choice[]
  value: string | null
  onChange: (value: string) => void
  error?: string
  /** Nothing chosen yet but required: outline every option in the error colour. */
  invalid?: boolean
  columns?: boolean
}

/** Real radio inputs in a fieldset. Arrow keys and screen readers work natively. */
export function ChoiceGroup({ name, legend, hint, choices, value, onChange, error, invalid, columns }: ChoiceGroupProps) {
  return (
    <fieldset aria-describedby={error ? `${name}-error` : undefined}>
      <legend className="mb-1">{legend}</legend>
      {hint && <p className="mb-4 text-muted-foreground">{hint}</p>}
      <div className={columns ? 'grid gap-2 sm:grid-cols-2' : 'grid gap-2'}>
        {choices.map((choice) => (
          <label
            key={choice.value}
            lang={choice.lang}
            className={cn(
              'flex min-h-11 cursor-pointer items-center gap-3 rounded-md border border-input bg-card px-4 py-2.5 transition-colors has-[:checked]:border-navy has-[:checked]:bg-muted has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring',
              invalid && 'border-destructive bg-destructive/5',
            )}
          >
            <input
              type="radio"
              name={name}
              value={choice.value}
              checked={value === choice.value}
              onChange={() => onChange(choice.value)}
              aria-invalid={invalid ? true : undefined}
              className="size-4 accent-navy"
            />
            <span>{choice.label}</span>
          </label>
        ))}
      </div>
      {error && (
        <p id={`${name}-error`} role="alert" className="mt-2 text-sm text-destructive">
          {error}
        </p>
      )}
    </fieldset>
  )
}
