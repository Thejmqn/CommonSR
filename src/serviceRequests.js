export const MIN_DATE = '2023-01-01'
export const MAX_DATE = '2026-09-30'
export const REQUEST_LIMIT = 1000

export const RESOLUTION_CATEGORIES = [
  'Under 1 day to resolve',
  '1-3 days to resolve',
  '3-7 days to resolve',
  '1-2 weeks to resolve',
  '2-4 weeks to resolve',
  '1-3 months to resolve',
  'Over 3 months to resolve',
  'Still in progress',
  'Ticket is still open',
  'Ticket was rejected',
]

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

export function summarizeAgencies(payload) {
  if (!Array.isArray(payload?.data)) {
    throw new Error('The API returned an unexpected response format. Please try again.')
  }

  const requests = payload.data.slice(0, REQUEST_LIMIT)
  const counts = new Map()
  for (const request of requests) {
    const clean = request?.agency?.clean
    const type = typeof clean === 'string' && clean.trim() ? clean.trim() : 'Uncategorized'
    counts.set(type, (counts.get(type) || 0) + 1)
  }

  return Array.from(counts, ([type, count]) => ({
    type, count, percentage: count / requests.length * 100,
  })).sort((a, b) => b.count - a.count || a.type.localeCompare(b.type, 'en'))
}

function requestTimestamp(timestamp) {
  // Prefer UTC; local timestamps must include an offset to avoid browser timezone assumptions.
  for (const value of [timestamp?.utc, timestamp?.local]) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/i.test(value)) continue
    const parsed = Date.parse(value)
    const calendarDate = new Date(`${value.slice(0, 10)}T00:00:00Z`)
    if (Number.isFinite(parsed) && !Number.isNaN(calendarDate.getTime())
      && calendarDate.toISOString().slice(0, 10) === value.slice(0, 10)) return parsed
  }
  return NaN
}

export function summarizeResolutionTimes(payload) {
  if (!Array.isArray(payload?.data)) {
    throw new Error('The API returned an unexpected response format. Please try again.')
  }

  const requests = payload.data.slice(0, REQUEST_LIMIT)
  const counts = Array(RESOLUTION_CATEGORIES.length).fill(0)
  let unavailable = 0

  for (const request of requests) {
    const status = typeof request?.status === 'string' ? request.status.trim().toLowerCase() : ''
    if (status === 'in_progress') counts[7] += 1
    else if (status === 'open') counts[8] += 1
    else if (status === 'rejected') counts[9] += 1
    else if (status === 'resolved') {
      const opened = requestTimestamp(request.opened)
      const closed = requestTimestamp(request.closed)
      const days = (closed - opened) / 86400000
      if (!Number.isFinite(days) || days < 0) {
        unavailable += 1
        continue
      }
      // Intervals are [0,1), [1,3), [3,7), [7,14), [14,28), [28,90], and (90,infinity).
      const category = days < 1 ? 0 : days < 3 ? 1 : days < 7 ? 2
        : days < 14 ? 3 : days < 28 ? 4 : days <= 90 ? 5 : 6
      counts[category] += 1
    } else unavailable += 1
  }

  const classified = requests.length - unavailable
  return {
    categories: RESOLUTION_CATEGORIES.map((type, index) => ({
      type, count: counts[index], percentage: classified > 0 ? counts[index] / classified * 100 : 0,
    })),
    classified,
    unavailable,
  }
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
    return {
      ...rankRequests(payload),
      agencies: summarizeAgencies(payload),
      resolution: summarizeResolutionTimes(payload),
    }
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
