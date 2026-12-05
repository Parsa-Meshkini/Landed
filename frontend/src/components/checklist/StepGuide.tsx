import { useId, useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { BankChooser } from '@/components/places/BankChooser'
import { PlaceFinder } from '@/components/places/PlaceFinder'
import { guideFor } from '@/data/step-guides'

const link = 'inline-flex min-h-11 items-center text-sm font-medium text-accent underline underline-offset-4'

export function StepGuide({ slug }: { slug: string }) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const panelId = useId()
  const guide = guideFor(slug)
  if (!guide) return null

  return (
    <div className="mt-2">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((o) => !o)}
        className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-accent"
      >
        {t('places.whereHow')}
        <ChevronDown aria-hidden className={`size-4 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      <div id={panelId} hidden={!open} className="space-y-4">
        {open ? (
          <>
            {guide.online ? (
              <div>
                <h4 className="font-display text-sm font-semibold">{t('places.online')}</h4>
                <p className="text-sm text-muted-foreground">{guide.online.note}</p>
                <a href={guide.online.url} target="_blank" rel="noopener noreferrer" className={link}>
                  {guide.online.label}
                </a>
              </div>
            ) : null}
            {guide.bankChooser ? <BankChooser /> : null}
            {guide.inPerson ? (
              <div>
                <h4 className="font-display text-sm font-semibold">{t('places.inPerson')}</h4>
                <p className="text-sm text-muted-foreground">{guide.inPerson.note}</p>
                <PlaceFinder query={guide.inPerson.placeQuery} label={guide.inPerson.label} />
              </div>
            ) : null}
            {!guide.bankChooser ? (
              <div>
                <h4 className="font-display text-sm font-semibold">{t('places.documents')}</h4>
                <ul className="mt-1 space-y-1 text-sm">
                  {guide.documents.map((d) => (
                    <li key={d} className="flex gap-2">
                      <span aria-hidden className="mt-1.5 size-3 shrink-0 rounded-sm border" />
                      {d}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
            {guide.cost ? (
              <p className="text-sm">
                <span className="font-semibold">{t('places.cost')}:</span> {guide.cost}
              </p>
            ) : null}
            <div>
              <h4 className="font-display text-sm font-semibold">{t('places.tips')}</h4>
              <ul className="ms-4 list-disc text-sm">
                {guide.tips.map((x) => (
                  <li key={x}>{x}</li>
                ))}
              </ul>
            </div>
            <div>
              <h4 className="font-display text-sm font-semibold">{t('places.sources')}</h4>
              <ul>
                {guide.sources.map((s) => (
                  <li key={s.url}>
                    <a href={s.url} target="_blank" rel="noopener noreferrer" className={link}>
                      {s.title}
                    </a>
                  </li>
                ))}
              </ul>
              <p className="text-xs text-muted-foreground">{t('places.lastChecked', { date: guide.lastVerified })}</p>
              {!guide.verified ? <p className="text-xs font-medium text-destructive">{t('places.notVerified')}</p> : null}
            </div>
          </>
        ) : null}
      </div>
    </div>
  )
}
