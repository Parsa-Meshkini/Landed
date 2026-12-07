import { useEffect } from 'react'

export const SITE_URL = 'https://landed.parsameshkini.com'

interface PageMeta {
  title: string
  description: string
  /** Path of this page, e.g. "/pricing". Used for the canonical and share URLs. */
  path: string
}

/** Sets a tag's attribute and returns a function that puts back what was there (or removes a tag we created). */
function setTag(selector: string, create: () => HTMLElement, attr: 'content' | 'href', value: string): () => void {
  let el = document.head.querySelector<HTMLElement>(selector)
  const created = !el
  if (!el) {
    el = create()
    document.head.appendChild(el)
  }
  const previous = el.getAttribute(attr)
  el.setAttribute(attr, value)
  const tag = el
  return () => {
    if (created) tag.remove()
    else if (previous === null) tag.removeAttribute(attr)
    else tag.setAttribute(attr, previous)
  }
}

const metaTag = (key: 'name' | 'property', name: string) => () => {
  const el = document.createElement('meta')
  el.setAttribute(key, name)
  return el
}

/** Per-page title, description, canonical and share tags for the public pages. index.html holds the defaults. */
export function usePageMeta({ title, description, path }: PageMeta) {
  useEffect(() => {
    const previousTitle = document.title
    const url = `${SITE_URL}${path}`
    document.title = title
    const restore = [
      setTag('meta[name="description"]', metaTag('name', 'description'), 'content', description),
      setTag('meta[property="og:title"]', metaTag('property', 'og:title'), 'content', title),
      setTag('meta[property="og:description"]', metaTag('property', 'og:description'), 'content', description),
      setTag('meta[property="og:url"]', metaTag('property', 'og:url'), 'content', url),
      setTag('link[rel="canonical"]', () => Object.assign(document.createElement('link'), { rel: 'canonical' }), 'href', url),
    ]
    return () => {
      document.title = previousTitle
      restore.forEach((undo) => undo())
    }
  }, [title, description, path])
}
