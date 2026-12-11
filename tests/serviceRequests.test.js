import assert from 'node:assert/strict'
import test from 'node:test'
import {
  CITIES,
  MIN_DATE,
  MAX_DATE,
  cityRequestUrl,
  isValidDate,
  loadCityRanking,
  rankRequests,
  summarizeAgencies,
  RESOLUTION_CATEGORIES,
} from '../src/serviceRequests.js'

const record = (clean) => ({ request: { raw: 'Original city label', clean } })

test('date validation includes both boundaries and real leap days', () => {
  for (const date of [MIN_DATE, MAX_DATE, '2024-02-29', '2026-09-26']) {
    assert.equal(isValidDate(date), true, date)
  }
  for (const date of ['', null, '2022-12-31', '2026-09-31', '2026-10-01', '2023-02-29', '2026-04-31', '2026-1-01']) {
    assert.equal(isValidDate(date), false, String(date))
  }
})

test('each city URL requests 1,000 records with a compact date', () => {
  const paths = ['/san-francisco', '/baton-rouge', '/seattle/']
  CITIES.forEach((city, index) => {
    const url = new URL(cityRequestUrl(city, '2026-09-26'))
    assert.equal(url.origin, 'https://api.servicerequest.org')
    assert.equal(url.pathname, paths[index])
    assert.equal(url.searchParams.get('limit'), '1000')
    assert.equal(url.searchParams.get('date'), '20260926')
  })
  assert.throws(() => cityRequestUrl(CITIES[0], '2026-11-01'), /supported range/)
})

test('rankings count normalized types and break frequency ties alphabetically', () => {
  assert.deepEqual(rankRequests({ data: [
    record('Pothole Repair'), record('Illegal Parking'), record('Graffiti Removal'),
    record('Illegal Parking'), record('Pothole Repair'), record(' Illegal Parking '),
  ] }), {
    total: 6,
    uncategorized: 0,
    ranking: [
      { type: 'Illegal Parking', count: 3 },
      { type: 'Pothole Repair', count: 2 },
      { type: 'Graffiti Removal', count: 1 },
    ],
  })
  assert.deepEqual(rankRequests({ data: [record('Zebra'), record('Alpha')] }).ranking, [
    { type: 'Alpha', count: 1 }, { type: 'Zebra', count: 1 },
  ])
})

test('only the ten most frequent types appear', () => {
  const data = Array.from({ length: 12 }, (_, index) =>
    Array.from({ length: index + 1 }, () => record(`Type ${index + 1}`)),
  ).flat()
  const result = rankRequests({ data })
  assert.equal(result.ranking.length, 10)
  assert.deepEqual(result.ranking[0], { type: 'Type 12', count: 12 })
  assert.deepEqual(result.ranking[9], { type: 'Type 3', count: 3 })
  assert.equal(result.total, 78)
})

test('rankings never include records after the first thousand', () => {
  const data = [
    ...Array.from({ length: 1000 }, () => record('Illegal Parking')),
    ...Array.from({ length: 2000 }, () => record('Beyond the sample')),
  ]
  assert.deepEqual(rankRequests({ data }), {
    ranking: [{ type: 'Illegal Parking', count: 1000 }], total: 1000, uncategorized: 0,
  })
})

test('missing and null categories are reported separately without using raw labels', () => {
  assert.deepEqual(rankRequests({ data: [
    record(null), record(''), record('  '), record(123), {}, null, record('Streetlight Repair'),
  ] }), {
    total: 7, uncategorized: 6, ranking: [{ type: 'Streetlight Repair', count: 1 }],
  })
})

test('empty data is valid but malformed response envelopes fail', () => {
  assert.deepEqual(rankRequests({ data: [] }), { total: 0, uncategorized: 0, ranking: [] })
  for (const payload of [null, {}, { data: null }, { data: {} }]) {
    assert.throws(() => rankRequests(payload), /unexpected response format/)
  }
})

test('a successful API response is parsed using the specified data envelope', async (context) => {
  context.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url, cityRequestUrl(CITIES[1], MIN_DATE))
    assert.equal(options.headers.Accept, 'application/json')
    assert.ok(options.signal instanceof AbortSignal)
    return new Response(JSON.stringify({
      cities: ['baton_rouge'], meta: {}, data: [record('Missed Recycling Collection')],
    }), { status: 200 })
  })
  assert.deepEqual(await loadCityRanking(CITIES[1], MIN_DATE), {
    total: 1, uncategorized: 0, ranking: [{ type: 'Missed Recycling Collection', count: 1 }],
    agencies: [{ type: 'Uncategorized', count: 1, percentage: 100 }],
    resolution: {
      categories: RESOLUTION_CATEGORIES.map((type) => ({ type, count: 0, percentage: 0 })),
      classified: 0,
      unavailable: 1,
    },
  })
})

test('agency shares use agency.clean and the returned sample as their denominator', () => {
  const data = [
    { ...record('Pothole Repair'), agency: { raw: 'Public Works', clean: 'Transportation' } },
    { ...record('Litter Cleanup'), agency: { raw: 'Street Cleaning', clean: ' Sanitation ' } },
    { ...record('Graffiti Removal'), agency: { raw: 'Street Cleaning', clean: 'Sanitation' } },
    { ...record('Streetlight Repair'), agency: { raw: 'Unmapped department', clean: null } },
  ]
  const agencies = summarizeAgencies({ data })
  assert.deepEqual(agencies, [
    { type: 'Sanitation', count: 2, percentage: 50 },
    { type: 'Transportation', count: 1, percentage: 25 },
    { type: 'Uncategorized', count: 1, percentage: 25 },
  ])
  assert.equal(agencies.reduce((sum, agency) => sum + agency.percentage, 0), 100)
})

test('agency breakdown includes all types and excludes requests after the first 1,000', () => {
  const data = Array.from({ length: 1000 }, (_, index) => ({
    agency: { clean: `Agency ${index % 20}` },
  }))
  data.push(...Array.from({ length: 100 }, () => ({ agency: { clean: 'Outside sample' } })))
  const agencies = summarizeAgencies({ data })
  assert.equal(agencies.length, 20)
  assert.ok(agencies.every(({ count, percentage }) => count === 50 && percentage === 5))
  assert.equal(agencies.reduce((sum, agency) => sum + agency.count, 0), 1000)
  assert.ok(!agencies.some(({ type }) => type === 'Outside sample'))
})

test('missing or invalid agency types count toward an Uncategorized slice', () => {
  assert.deepEqual(summarizeAgencies({ data: [
    null, {}, { agency: null }, { agency: { clean: '' } },
    { agency: { clean: '  ' } }, { agency: { clean: 123 } },
  ] }), [{ type: 'Uncategorized', count: 6, percentage: 100 }])
  assert.deepEqual(summarizeAgencies({ data: [] }), [])
  assert.throws(() => summarizeAgencies({ data: null }), /unexpected response format/)
})

test('one city query provides rankings and both pie breakdowns without another fetch', async (context) => {
  const fetchMock = context.mock.method(globalThis, 'fetch', async () => new Response(JSON.stringify({
    data: [{ status: 'open', request: { clean: 'Streetlight Repair' }, agency: { clean: 'Utilities' } }],
  })))
  const result = await loadCityRanking(CITIES[2], MAX_DATE)
  assert.equal(fetchMock.mock.callCount(), 1)
  assert.deepEqual(result.ranking, [{ type: 'Streetlight Repair', count: 1 }])
  assert.deepEqual(result.agencies, [{ type: 'Utilities', count: 1, percentage: 100 }])
  assert.equal(result.resolution.classified, 1)
  assert.deepEqual(result.resolution.categories[8], { type: 'Ticket is still open', count: 1, percentage: 100 })
})

test('one city failing does not prevent another city returning a ranking', async (context) => {
  context.mock.method(globalThis, 'fetch', async (url) => url.includes('san-francisco')
    ? new Response(JSON.stringify({ city: 1, error: 'Unable to retrieve SF 311 requests' }), { status: 502 })
    : new Response(JSON.stringify({ data: [record('Streetlight Repair')] })),
  )
  const results = await Promise.allSettled(CITIES.map((city) => loadCityRanking(city, MAX_DATE)))
  assert.equal(results[0].status, 'rejected')
  assert.equal(results[0].reason.message, 'Unable to retrieve SF 311 requests')
  assert.equal(results[1].status, 'fulfilled')
  assert.equal(results[2].status, 'fulfilled')
})

test('server error descriptions are passed through for each city', async (context) => {
  const fetchMock = context.mock.method(globalThis, 'fetch')
  const failures = [
    { city: 1, status: 502, error: 'Unable to retrieve SF 311 requests' },
    { city: 3, status: 500, error: 'Baton Rouge data is temporarily unavailable' },
    { city: 2, status: 503, error: 'Unable to retrieve Seattle requests' },
  ]
  for (const [index, failure] of failures.entries()) {
    fetchMock.mock.mockImplementation(async () => new Response(JSON.stringify({
      city: failure.city, error: failure.error,
    }), { status: failure.status }))
    await assert.rejects(loadCityRanking(CITIES[index], MAX_DATE), { message: failure.error })
  }
})

test('server errors without usable JSON error text retain the HTTP fallback', async (context) => {
  const fetchMock = context.mock.method(globalThis, 'fetch')
  const bodies = [
    '', '<html>Bad gateway</html>', 'null', '{}',
    JSON.stringify({ city: 1, error: null }),
    JSON.stringify({ city: 1, error: '' }),
    JSON.stringify({ city: 1, error: '  ' }),
    JSON.stringify({ city: 1, error: 502 }),
  ]
  for (const body of bodies) {
    fetchMock.mock.mockImplementation(async () => new Response(body, { status: 502 }))
    await assert.rejects(loadCityRanking(CITIES[0], MAX_DATE), {
      message: 'The service returned HTTP 502. Please try again.',
    })
  }
})

test('HTTP failures, invalid JSON, and network failures have readable errors', async (context) => {
  const fetchMock = context.mock.method(globalThis, 'fetch')
  fetchMock.mock.mockImplementation(async () => new Response('Rate limited', { status: 429 }))
  await assert.rejects(loadCityRanking(CITIES[0], MAX_DATE), /HTTP 429/)
  fetchMock.mock.mockImplementation(async () => new Response('<html>Not JSON</html>'))
  await assert.rejects(loadCityRanking(CITIES[0], MAX_DATE), /unreadable data/)
  fetchMock.mock.mockImplementation(async () => { throw new TypeError('Failed to fetch') })
  await assert.rejects(loadCityRanking(CITIES[0], MAX_DATE), /Unable to reach the service/)
})

test('changing dates can cancel an in-flight city request', async (context) => {
  context.mock.method(globalThis, 'fetch', async (_url, { signal }) => new Promise((resolve, reject) => {
    signal.addEventListener('abort', () => reject(signal.reason), { once: true })
  }))
  const controller = new AbortController()
  const request = loadCityRanking(CITIES[0], MAX_DATE, { signal: controller.signal })
  controller.abort()
  await assert.rejects(request, { name: 'AbortError' })
})

test('requests that time out show a retry message', async (context) => {
  context.mock.method(AbortSignal, 'timeout', () => AbortSignal.abort(new DOMException('Timed out', 'TimeoutError')))
  context.mock.method(globalThis, 'fetch', async (_url, { signal }) => { throw signal.reason })
  await assert.rejects(loadCityRanking(CITIES[0], MAX_DATE), /too long to respond/)
})
