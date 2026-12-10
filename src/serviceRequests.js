export const MIN_DATE = '2023-01-01'
export const MAX_DATE = '2026-10-31'
export const REQUEST_LIMIT = 1000

export const CITIES = [
  { name: 'San Francisco', state: 'California', slug: 'san-francisco', path: '/san-francisco' },
  { name: 'Baton Rouge', state: 'Louisiana', slug: 'baton-rouge', path: '/baton-rouge' },
  { name: 'Seattle', state: 'Washington', slug: 'seattle', path: '/seattle/' },
]

export function isValidDate(date) {
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return false
  if (date < MIN_DATE || date > MAX_DATE) return false
  const parsed = new Date(`${date}T00:00:00Z`)
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date
}

export function cityRequestUrl(city, date) {
  if (!isValidDate(date)) throw new Error('Choose a date within the supported range.')
  const url = new URL(city.path, 'https://api.servicerequest.org')
  url.searchParams.set('limit', String(REQUEST_LIMIT))
  url.searchParams.set('date', date.replaceAll('-', ''))
  return url.toString()
}

export function rankRequests(payload) {
  if (!Array.isArray(payload?.data)) {
    throw new Error('The API returned an unexpected response format. Please try again.')
  }

  const requests = payload.data.slice(0, REQUEST_LIMIT)
  const counts = new Map()
  let uncategorized = 0

  for (const request of requests) {
    const type = typeof request?.request?.clean === 'string' ? request.request.clean.trim() : ''
    if (!type) {
      uncategorized += 1
      continue
    }
    counts.set(type, (counts.get(type) || 0) + 1)
  }

  const ranking = Array.from(counts, ([type, count]) => ({ type, count }))
    .sort((a, b) => b.count - a.count || a.type.localeCompare(b.type, 'en'))
    .slice(0, 10)

  return { ranking, total: requests.length, uncategorized }
}

export async function loadCityRanking(city, date, { signal } = {}) {
  const requestSignal = AbortSignal.any([signal, AbortSignal.timeout(60000)].filter(Boolean))

  try {
    const response = await fetch(cityRequestUrl(city, date), {
      headers: { Accept: 'application/json' },
      signal: requestSignal,
    })

    if (!response.ok) {
      let errorPayload
      try {
        errorPayload = await response.json()
      } catch (error) {
        if (requestSignal.aborted) throw error
      }
      const message = typeof errorPayload?.error === 'string' && errorPayload.error.trim()
        ? errorPayload.error
        : `The service returned HTTP ${response.status}. Please try again.`
      throw new Error(message)
    }

    let payload
    try {
      payload = await response.json()
    } catch (error) {
      if (requestSignal.aborted) throw error
      throw new Error('The API returned unreadable data. Please try again.')
    }
    return rankRequests(payload)
  } catch (error) {
    if (signal?.aborted) throw error
    if (requestSignal.aborted) {
      throw new Error('The service took too long to respond. Please try again.')
    }
    if (error instanceof TypeError) {
      throw new Error('Unable to reach the service. Check your connection and try again.')
    }
    throw error
  }
}
