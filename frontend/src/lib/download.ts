import { ApiError, getAccessToken, refreshTokens, USE_MOCKS } from './api-client'

/** Saves a Blob through a temporary <a download>, then releases the object URL. */
export function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.rel = 'noopener'
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/**
 * Authenticated binary download (the API client only speaks JSON). Uses the in-memory bearer
 * token plus the refresh cookie; in mock mode the file is generated locally.
 */
export async function downloadAuthenticated(path: string, filename: string): Promise<void> {
  if (USE_MOCKS) {
    const match = /^\/reports\/landlord\/([^/]+)\/pdf$/.exec(path)
    if (!match) throw new ApiError(404, 'NOT_FOUND', `No mock download for ${path}`)
    const { mockReportPdf } = await import('./mock/reports')
    saveBlob(mockReportPdf(match[1]), filename)
    return
  }

  const base = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? '/api/v1'
  const attempt = () => {
    const token = getAccessToken()
    return fetch(new URL(`${base}${path}`, window.location.origin).toString(), {
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      credentials: 'include',
    })
  }
  let response = await attempt()
  // Expired, or ended by a password change: refresh once, like the JSON client does.
  if (response.status === 401 && (await refreshTokens())) response = await attempt()
  if (!response.ok) {
    let code = 'UNKNOWN_ERROR'
    let message = response.statusText || 'Download failed'
    try {
      const body = (await response.json()) as { detail?: { code?: string; message?: string } }
      code = body.detail?.code ?? code
      message = body.detail?.message ?? message
    } catch {
      // Non-JSON error body.
    }
    throw new ApiError(response.status, code, message)
  }
  saveBlob(await response.blob(), filename)
}
