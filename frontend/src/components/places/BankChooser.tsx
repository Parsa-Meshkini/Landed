import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { BANKS, GENERIC_BANK_DOCUMENTS, type Bank } from '@/data/banks'
import { PlaceFinder } from './PlaceFinder'

const KEY = 'landed.bank'

function readChoice(): string | null {
  try {
    const v = localStorage.getItem(KEY)
    return BANKS.some((b) => b.id === v) ? v : null
  } catch {
    return null
  }
}

function Chosen({ bank }: { bank: Bank }) {
  const { t } = useTranslation()
  const docs = [...GENERIC_BANK_DOCUMENTS, ...(bank.docNote ? [bank.docNote] : [])]
  return (
    <div className="mt-4 space-y-4" data-testid="chosen-bank">
      <h4 className="font-display text-base font-semibold">
        {t('places.bankChosen')}: {bank.name}
      </h4>
      <div>
        <p className="text-sm font-semibold">{t('places.bankDocs')}</p>
        <ul className="mt-1 space-y-1 text-sm">
          {docs.map((d) => (
            <li key={d} className="flex gap-2">
              <span aria-hidden className="mt-1.5 size-3 shrink-0 rounded-sm border" />
              {d}
            </li>
          ))}
        </ul>
      </div>
      {bank.onlineUrl ? (
        <a
          href={bank.onlineUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-11 items-center text-sm font-medium text-accent underline underline-offset-4"
        >
          {t('places.bankOnline')}
        </a>
      ) : null}
      {bank.placeQuery ? (
        <PlaceFinder query={bank.placeQuery} label={`${t('places.bankFind')}: ${bank.name}`} />
      ) : (
        <p className="text-sm text-muted-foreground">{t('places.bankOnlineOnly')}</p>
      )}
    </div>
  )
}

export function BankChooser() {
  const { t } = useTranslation()
  const [choice, setChoice] = useState<string | null>(readChoice)

  function pick(id: string) {
    setChoice(id)
    try {
      localStorage.setItem(KEY, id)
    } catch {
      /* storage unavailable: keep the choice in memory */
    }
  }
  const chosen = BANKS.find((b) => b.id === choice)

  return (
    <div>
      <p className="text-xs text-muted-foreground">{t('places.bankNeutral')}</p>
      <fieldset className="mt-2">
        <legend className="font-display text-sm font-semibold">{t('places.bankCompare')}</legend>
        <ul className="mt-2 grid gap-3 md:grid-cols-2">
          {BANKS.map((b) => (
            <li key={b.id} className="rounded-lg border bg-card p-3">
              <label className="flex min-h-11 cursor-pointer items-start gap-2">
                <input
                  type="radio"
                  name="bank"
                  value={b.id}
                  checked={choice === b.id}
                  onChange={() => pick(b.id)}
                  className="mt-1 size-5 accent-secondary"
                />
                <span>
                  <span className="block text-sm font-semibold">{b.name}</span>
                  <span className="block text-xs text-muted-foreground">
                    {t('places.bankProgram')}: {b.program}
                  </span>
                  <span className="sr-only">{t('places.bankChoose')}</span>
                </span>
              </label>
              <ul className="ms-7 mt-1 list-disc ps-4 text-sm">
                {b.benefits.map((x) => (
                  <li key={x}>{x}</li>
                ))}
              </ul>
              <a
                href={b.siteUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="ms-7 inline-flex min-h-11 items-center text-sm font-medium text-accent underline underline-offset-4"
              >
                {t('places.bankCheck')}
              </a>
              {!b.verified ? <p className="ms-7 text-xs text-muted-foreground">{t('places.notVerified')}</p> : null}
            </li>
          ))}
        </ul>
      </fieldset>
      {chosen ? <Chosen bank={chosen} /> : null}
    </div>
  )
}
