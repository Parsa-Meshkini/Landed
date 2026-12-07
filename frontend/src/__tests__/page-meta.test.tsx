import { render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { usePageMeta } from '@/hooks/usePageMeta'

function Probe({ path }: { path: string }) {
  usePageMeta({ title: 'Pricing | Landed', description: 'Plans and prices.', path })
  return null
}

afterEach(() => {
  document.title = 'Landed'
  document.head.querySelectorAll('meta[name="description"], meta[property^="og:"], link[rel="canonical"]').forEach((e) => e.remove())
})

describe('usePageMeta', () => {
  it('sets the title, description, canonical and share URL for the page', () => {
    render(<Probe path="/pricing" />)
    expect(document.title).toBe('Pricing | Landed')
    expect(document.head.querySelector('meta[name="description"]')).toHaveAttribute('content', 'Plans and prices.')
    expect(document.head.querySelector('link[rel="canonical"]')).toHaveAttribute('href', 'https://landed.parsameshkini.com/pricing')
    expect(document.head.querySelector('meta[property="og:url"]')).toHaveAttribute('content', 'https://landed.parsameshkini.com/pricing')
  })

  it('restores the previous title when the page unmounts', () => {
    document.title = 'Landed'
    const { unmount } = render(<Probe path="/pricing" />)
    unmount()
    expect(document.title).toBe('Landed')
  })

  it('puts the default tags back when the page unmounts', () => {
    document.head.insertAdjacentHTML(
      'beforeend',
      '<meta name="description" content="Default"><link rel="canonical" href="https://landed.parsameshkini.com/">',
    )
    const { unmount } = render(<Probe path="/pricing" />)
    unmount()
    expect(document.head.querySelector('meta[name="description"]')).toHaveAttribute('content', 'Default')
    expect(document.head.querySelector('link[rel="canonical"]')).toHaveAttribute('href', 'https://landed.parsameshkini.com/')
    expect(document.head.querySelector('meta[property="og:url"]')).toBeNull()
  })

  it('updates the existing tags instead of adding duplicates', () => {
    const { rerender } = render(<Probe path="/pricing" />)
    rerender(<Probe path="/" />)
    expect(document.head.querySelectorAll('link[rel="canonical"]')).toHaveLength(1)
    expect(document.head.querySelector('link[rel="canonical"]')).toHaveAttribute('href', 'https://landed.parsameshkini.com/')
  })
})
