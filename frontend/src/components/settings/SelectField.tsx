import { ChevronDown } from 'lucide-react'
import type { SelectHTMLAttributes } from 'react'
import { Label } from '@/components/ui/label'

interface SelectFieldProps extends SelectHTMLAttributes<HTMLSelectElement> {
  id: string
  label: string
}

export function SelectField({ id, label, children, ...props }: SelectFieldProps) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <div className="relative">
        <select
          id={id}
          className="h-11 w-full appearance-none rounded-md border border-input bg-card ps-3 pe-9 text-base"
          {...props}
        >
          {children}
        </select>
        <ChevronDown aria-hidden className="pointer-events-none absolute end-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
      </div>
    </div>
  )
}
