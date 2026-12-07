import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { cn } from '@/lib/utils'

interface WordmarkProps {
  /** When set the wordmark is a link (44px tall tap area); otherwise it is plain text. */
  to?: string
  className?: string
}

/** "Landed." — the coral full stop echoes the tagline "Land, then build credit." */
export function Wordmark({ to, className }: WordmarkProps) {
  const { t } = useTranslation()
  // dir=ltr keeps the brand reading "Landed." in right-to-left pages, where bidi would move the full stop.
  const classes = cn('font-display text-xl font-bold tracking-tight', className)
  const content = (
    <>
      {t('app.name')}
      <span aria-hidden="true" className="text-primary">
        .
      </span>
    </>
  )

  if (!to) return (
    <span dir="ltr" className={classes}>
      {content}
    </span>
  )
  return (
    <Link to={to} dir="ltr" className={cn('inline-flex min-h-11 w-fit items-center', classes)}>
      {content}
    </Link>
  )
}
