import type { ReactNode } from 'react'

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
  columns?: boolean
}

/** Real radio inputs in a fieldset. Arrow keys and screen readers work natively. */
export function ChoiceGroup({ name, legend, hint, choices, value, onChange, error, columns }: ChoiceGroupProps) {
  return (
    <fieldset aria-describedby={error ? `${name}-error` : undefined}>
      <legend className="mb-1">{legend}</legend>
      {hint && <p className="mb-4 text-muted-foreground">{hint}</p>}
      <div className={columns ? 'grid gap-2 sm:grid-cols-2' : 'grid gap-2'}>
        {choices.map((choice) => (
          <label
            key={choice.value}
            lang={choice.lang}
            className="flex min-h-11 cursor-pointer items-center gap-3 rounded-md border border-input bg-card px-4 py-2.5 has-[:checked]:border-navy has-[:checked]:bg-muted has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring"
          >
            <input
              type="radio"
              name={name}
              value={choice.value}
              checked={value === choice.value}
              onChange={() => onChange(choice.value)}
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
