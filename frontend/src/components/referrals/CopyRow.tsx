import { Check, Copy } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'

async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    const area = document.createElement('textarea')
    area.value = text
    area.style.position = 'fixed'
    area.style.opacity = '0'
    document.body.appendChild(area)
    area.select()
    const ok = document.execCommand?.('copy') ?? false
    area.remove()
    return ok
  }
}

export function CopyRow({ label, value, copyLabel }: { label: string; value: string; copyLabel: string }) {
  const { t } = useTranslation()
  const [copied, setCopied] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])

  async function onCopy() {
    if (!(await copyText(value))) return
    setCopied(true)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div className="space-y-1.5">
      <p className="text-sm text-muted-foreground">{label}</p>
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
        <code dir="ltr" className="min-w-0 [overflow-wrap:anywhere] sm:flex-1 rounded-md border bg-card px-3 py-2.5 text-start font-medium tabular">
          {value}
        </code>
        <Button variant="outline" className="self-start" onClick={() => void onCopy()}>
          {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
          {copyLabel}
        </Button>
        <span role="status" aria-live="polite" className="min-w-14 text-sm text-success">
          {copied ? t('referralsPage.share.copied') : ''}
        </span>
      </div>
    </div>
  )
}
