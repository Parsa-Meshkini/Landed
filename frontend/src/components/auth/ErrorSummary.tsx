import { useTranslation } from 'react-i18next'

/** Announced to screen readers when it appears (role="alert"). */
export function ErrorSummary({ messages }: { messages: string[] }) {
  const { t } = useTranslation()
  if (messages.length === 0) return null
  return (
    <div role="alert" className="rounded-md border border-destructive bg-card p-4 text-sm text-destructive">
      <p className="font-medium">{t('auth.errorSummary')}</p>
      <ul className="mt-1 list-disc ps-5">
        {messages.map((message) => (
          <li key={message}>{message}</li>
        ))}
      </ul>
    </div>
  )
}
