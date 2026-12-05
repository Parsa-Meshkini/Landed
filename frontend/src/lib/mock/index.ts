/**
 * Offline backend for `VITE_USE_MOCKS=true`. Loaded lazily by api-client.ts.
 *
 * It behaves like the real API contract (`src/types/api.d.ts`): bearer-token auth, a refresh
 * "cookie" (a stored session id), `{ detail: { code, message } }` errors, and state that survives
 * a page reload. Each feature owns ONE module in this folder and exports `routes: MockRoute[]`;
 * add handlers there, never here. Shared helpers live in `./db` and are re-exported below.
 */
import type { RequestOptions } from '../api-client'
import { fail, type MockRoute } from './db'
import { routes as admin } from './admin'
import { routes as billing } from './billing'
import { routes as budget } from './budget'
import { routes as checklist } from './checklist'
import { routes as core } from './core'
import { routes as credit } from './credit'
import { routes as lessons } from './lessons'
import { routes as partners } from './partners'
import { routes as privacy } from './privacy'
import { routes as reports } from './reports'

export * from './db'

const LATENCY_MS = 120

const routes: MockRoute[] = [
  ...core,
  ...checklist,
  ...lessons,
  ...credit,
  ...reports,
  ...budget,
  ...billing,
  ...partners,
  ...privacy,
  ...admin,
]

export async function mockRequest<T>(path: string, options: RequestOptions): Promise<T> {
  await new Promise((resolve) => setTimeout(resolve, LATENCY_MS))
  const method = options.method ?? 'GET'
  for (const [routeMethod, pattern, handler] of routes) {
    const match = pattern.exec(path)
    if (routeMethod === method && match) {
      return handler({ params: match.slice(1), body: options.body, query: options.query ?? {} }) as T
    }
  }
  return fail(404, 'NOT_FOUND', `No mock for ${method} ${path}`)
}
