import assert from 'node:assert/strict'
import test from 'node:test'
import { RESOLUTION_CATEGORIES, summarizeResolutionTimes } from '../src/serviceRequests.js'

function resolvedAfter(days) {
  const opened = '2026-01-01T00:00:00Z'
  return {
    status: 'resolved',
    opened: { utc: opened },
    closed: { utc: new Date(Date.parse(opened) + days * 86400000).toISOString() },
  }
}

test('all seven duration bands handle exact boundaries without gaps or double counting', () => {
  const cases = [
    [0, 0], [0.999, 0], [1, 1], [2.999, 1], [3, 2], [6.999, 2],
    [7, 3], [13.999, 3], [14, 4], [27.999, 4], [28, 5], [30, 5], [90, 5], [90.001, 6], [365, 6],
  ]
  for (const [days, expectedIndex] of cases) {
    const result = summarizeResolutionTimes({ data: [resolvedAfter(days)] })
    assert.equal(result.classified, 1, `duration ${days} days`)
    assert.equal(result.unavailable, 0)
    assert.deepEqual(result.categories.filter(({ count }) => count > 0), [{
      type: RESOLUTION_CATEGORIES[expectedIndex], count: 1, percentage: 100,
    }])
  }
})

test('in-progress, open, and rejected statuses take precedence over timestamps', () => {
  const result = summarizeResolutionTimes({ data: [
    { ...resolvedAfter(200), status: 'in_progress' },
    { ...resolvedAfter(200), status: 'open' },
    { ...resolvedAfter(200), status: 'rejected' },
  ] })
  assert.equal(result.classified, 3)
  assert.ok(result.categories.slice(0, 7).every(({ count }) => count === 0))
  assert.deepEqual(result.categories.slice(7).map(({ type, count }) => ({ type, count })), [
    { type: 'Still in progress', count: 1 },
    { type: 'Ticket is still open', count: 1 },
    { type: 'Ticket was rejected', count: 1 },
  ])
})

test('all ten categories retain their requested order and share the classified denominator', () => {
  const data = [0.5, 2, 5, 10, 20, 60, 100].map(resolvedAfter)
  data.push({ status: 'in_progress' }, { status: 'open' }, { status: 'rejected' })
  const result = summarizeResolutionTimes({ data })
  assert.equal(result.classified, 10)
  assert.deepEqual(result.categories.map(({ type }) => type), RESOLUTION_CATEGORIES)
  assert.ok(result.categories.every(({ count, percentage }) => count === 1 && percentage === 10))
})

test('UTC timestamps are preferred and offset local timestamps are a safe fallback', () => {
  const preferredUtc = {
    ...resolvedAfter(2),
    opened: { utc: '2026-01-01T00:00:00Z', local: '2026-01-01T00:00:00-08:00' },
    closed: { utc: '2026-01-03T00:00:00Z', local: '2026-01-20T00:00:00-08:00' },
  }
  const localFallback = {
    status: 'resolved',
    opened: { utc: 'invalid', local: '2026-03-08T01:30:00-08:00' },
    closed: { local: '2026-03-09T01:30:00-07:00' },
  }
  const result = summarizeResolutionTimes({ data: [preferredUtc, localFallback] })
  assert.equal(result.classified, 2)
  assert.equal(result.categories[0].count, 1, 'DST changes produce 23 elapsed hours, not 24')
  assert.equal(result.categories[1].count, 1, 'UTC data takes precedence over conflicting local fields')
})

test('missing, malformed, negative, and timezone-ambiguous durations are unavailable', () => {
  const data = [
    { status: 'resolved', opened: null, closed: null },
    { ...resolvedAfter(2), closed: null },
    { ...resolvedAfter(2), opened: { utc: 'invalid' } },
    resolvedAfter(-1),
    { status: 'resolved', opened: { local: '2026-01-01T00:00:00' }, closed: { local: '2026-01-02T00:00:00' } },
    { ...resolvedAfter(2), opened: { utc: '2026-02-30T00:00:00Z' } },
    { status: 'unknown' }, {}, null,
  ]
  const result = summarizeResolutionTimes({ data: [...data, { status: 'open' }] })
  assert.equal(result.unavailable, data.length)
  assert.equal(result.classified, 1)
  assert.equal(result.categories[8].percentage, 100)
  assert.equal(result.categories[8].count, 1)
})

test('empty and entirely unclassifiable data have zero percentages and no invented durations', () => {
  for (const data of [[], [{ status: 'resolved', opened: null, closed: null }]]) {
    const result = summarizeResolutionTimes({ data })
    assert.equal(result.classified, 0)
    assert.equal(result.unavailable, data.length)
    assert.equal(result.categories.length, 10)
    assert.ok(result.categories.every(({ count, percentage }) => count === 0 && percentage === 0))
  }
  assert.throws(() => summarizeResolutionTimes({ data: null }), /unexpected response format/)
})

test('resolution charts include only the same first 1,000 requests', () => {
  const result = summarizeResolutionTimes({ data: [
    ...Array.from({ length: 1000 }, () => ({ status: 'open' })),
    ...Array.from({ length: 200 }, () => ({ status: 'rejected' })),
  ] })
  assert.equal(result.classified, 1000)
  assert.equal(result.categories[8].count, 1000)
  assert.equal(result.categories[9].count, 0)
})
