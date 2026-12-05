import { cn } from '@/lib/utils'

export function ProgressBar({ value, label, className }: { value: number; label: string; className?: string }) {
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={value}
      className={cn('h-1.5 w-full overflow-hidden rounded-sm bg-muted', className)}
    >
      <div
        className="h-full bg-secondary motion-safe:transition-[width] motion-safe:duration-300"
        style={{ width: `${value}%` }}
      />
    </div>
  )
}
