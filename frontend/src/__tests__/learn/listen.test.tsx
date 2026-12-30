import { act, cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ListenButton } from '@/components/learn/ListenButton'

class FakeUtterance {
  lang = ''
  voice: { lang: string } | null = null
  onend: (() => void) | null = null
  onerror: (() => void) | null = null
  text: string
  constructor(text: string) {
    this.text = text
  }
}

let spoken: FakeUtterance[]
let voices: { lang: string }[]
const cancel = vi.fn()

beforeEach(() => {
  spoken = []
  voices = [{ lang: 'en-US' }, { lang: 'en-CA' }, { lang: 'zh-HK' }, { lang: 'zh_CN' }]
  cancel.mockClear()
  vi.stubGlobal('SpeechSynthesisUtterance', FakeUtterance)
  vi.stubGlobal('speechSynthesis', {
    getVoices: () => voices,
    speak: (u: FakeUtterance) => spoken.push(u),
    cancel,
  })
})
afterEach(() => {
  cleanup() // unmount while the fake speech API still exists
  vi.unstubAllGlobals()
})

const listen = () => screen.getByRole('button', { name: 'Listen to this lesson' })

describe('ListenButton', () => {
  it('reads one sentence at a time and resets after the last one', async () => {
    render(<ListenButton text={'Pay on time, e.g. rent. Keep it under 30%.\nDone'} lang="en" />)
    await userEvent.click(listen())
    expect(spoken.map((u) => u.text)).toEqual(['Pay on time, e.g.', 'rent.', 'Keep it under 30%.', 'Done'])
    expect(spoken[0].voice?.lang).toBe('en-CA')
    expect(screen.getByRole('button', { name: 'Stop' })).toBeInTheDocument()
    act(() => spoken[3].onend?.())
    expect(listen()).toBeInTheDocument()
  })

  it('splits Chinese sentences and prefers a Mandarin voice', async () => {
    render(<ListenButton text="按时付款。保持低余额。" lang="zh" />)
    await userEvent.click(listen())
    expect(spoken.map((u) => u.text)).toEqual(['按时付款。', '保持低余额。'])
    expect(spoken[0].voice?.lang).toBe('zh_CN')
  })

  it('ignores late events from a reading that was stopped', async () => {
    render(<ListenButton text="Hello." lang="en" />)
    await userEvent.click(listen())
    await userEvent.click(screen.getByRole('button', { name: 'Stop' }))
    await userEvent.click(listen())
    act(() => spoken[0].onerror?.())
    expect(screen.getByRole('button', { name: 'Stop' })).toBeInTheDocument()
  })

  it('says so when the device has no voice for the language', async () => {
    render(<ListenButton text="سلام." lang="fa" />)
    await userEvent.click(listen())
    expect(spoken).toEqual([])
    expect(screen.getByRole('status')).toHaveTextContent(/no voice for this language/)
  })

  it('stops reading when the page is left', async () => {
    const { unmount } = render(<ListenButton text="Hello." lang="en" />)
    await userEvent.click(listen())
    cancel.mockClear()
    unmount()
    expect(cancel).toHaveBeenCalled()
  })

  it('is hidden where the browser cannot speak', () => {
    vi.unstubAllGlobals() // jsdom has no speechSynthesis
    render(<ListenButton text="Hello." lang="en" />)
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })
})
