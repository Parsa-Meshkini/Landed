import { Square, Volume2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'

/** Accents to prefer; other languages take any voice that speaks them. */
const PREFERRED: Record<string, string> = { en: 'en-ca', fr: 'fr-ca', zh: 'zh-cn' }

function findVoice(voices: SpeechSynthesisVoice[], lang: string) {
  const tag = (v: SpeechSynthesisVoice) => v.lang.replace('_', '-').toLowerCase()
  return voices.find((v) => tag(v) === PREFERRED[lang]) ?? voices.find((v) => tag(v).split('-')[0] === lang)
}

/** Reads `text` aloud with the device's own voice. Give it `key={text}` so new text starts fresh. */
export function ListenButton({ text, lang }: { text: string; lang: string }) {
  const { t } = useTranslation()
  const [state, setState] = useState<'idle' | 'speaking' | 'noVoice'>('idle')
  // The queue being read. Late events from a cancelled queue are ignored, and holding the
  // utterances stops Chrome from garbage-collecting them mid-sentence.
  const queue = useRef<SpeechSynthesisUtterance[]>([])
  const supported = 'speechSynthesis' in window

  useEffect(() => {
    if (!supported) return
    window.speechSynthesis.getVoices() // Chrome loads voices after the first call
    return () => window.speechSynthesis.cancel()
  }, [supported])

  if (!supported) return null

  function stop() {
    queue.current = []
    window.speechSynthesis.cancel()
    setState('idle')
  }

  function listen() {
    const voices = window.speechSynthesis.getVoices()
    const voice = findVoice(voices, lang)
    if (voices.length > 0 && !voice) return setState('noVoice')
    window.speechSynthesis.cancel()
    // One utterance per sentence: Chrome cuts off long ones.
    const parts = text.split(/(?<=[.!?؟।])\s+|(?<=[。！？])|\n+/).filter((s) => s.trim())
    const utterances = parts.map((part) => {
      const u = new SpeechSynthesisUtterance(part)
      u.lang = voice?.lang ?? PREFERRED[lang] ?? lang
      if (voice) u.voice = voice
      return u
    })
    const finish = () => {
      if (queue.current === utterances) stop()
    }
    utterances.forEach((u) => (u.onerror = finish))
    utterances[utterances.length - 1].onend = finish
    queue.current = utterances
    utterances.forEach((u) => window.speechSynthesis.speak(u))
    setState('speaking')
  }

  const speaking = state === 'speaking'
  return (
    <div className="mb-6">
      <Button variant="outline" onClick={speaking ? stop : listen}>
        {speaking ? <Square aria-hidden /> : <Volume2 aria-hidden />}
        {speaking ? t('learnPage.listen.stop') : t('learnPage.listen.start')}
      </Button>
      <p role="status" className="mt-2 text-sm text-muted-foreground empty:hidden">
        {state === 'noVoice' && t('learnPage.listen.noVoice')}
      </p>
    </div>
  )
}
