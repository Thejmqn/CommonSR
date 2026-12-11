import { useEffect, useState } from 'react'
import AgencyPieChart from './AgencyPieChart.jsx'
import ResolutionPieChart from './ResolutionPieChart.jsx'
import {
  CITIES,
  MAX_DATE,
  MIN_DATE,
  RESOLUTION_CATEGORIES,
  isValidDate,
  loadCityRanking,
} from './serviceRequests.js'
import './App.css'

const AGENCY_PALETTE = [
  '#235bb0', '#16816a', '#b02771', '#b96612', '#7a51b3', '#c23b40',
  '#087e9e', '#748020', '#584bb1', '#a84115', '#9a397c', '#486466',
]
const RESOLUTION_PALETTE = [
  '#16816a', '#087e9e', '#235bb0', '#584bb1', '#7a51b3',
  '#b96612', '#a84115', '#b02771', '#748020', '#c23b40',
]
const RESOLUTION_COLORS = new Map(RESOLUTION_CATEGORIES.map((type, index) => [type, RESOLUTION_PALETTE[index]]))

function CityResults({ city, result }) {
  return (
    <article className="city-card" aria-labelledby={`${city.slug}-heading`}>
      <header className="city-header">
        <p className="state-label">{city.state}</p>
        <h3 id={`${city.slug}-heading`}>{city.name}</h3>
      </header>
      <div className="city-content" aria-live="polite" aria-busy={result?.status === 'loading'}>
        {!result && <p>Select a valid date to see service requests.</p>}
        {result?.status === 'loading' && <p role="status">Loading service requests…</p>}
        {result?.status === 'error' && (
          <div role="alert" className="error-message">
            <p>Could not load {city.name}.</p>
            <p>{result.error}</p>
          </div>
        )}
        {result?.status === 'success' && (
          <>
            <p className="sample-count">
              {result.total.toLocaleString('en-US')} requests returned · up to 1,000 sampled
            </p>
            {result.ranking.length > 0 ? (
              <>
                <div className="list-heading" aria-hidden="true">
                  <span>Request type</span><span>Count</span>
                </div>
                <ol className="ranking" aria-label={`Top request types in ${city.name}`}>
                  {result.ranking.map(({ type, count }) => (
                    <li key={type}>
                      <div className="ranking-row">
                        <span>{type}</span>
                        <strong>{count.toLocaleString('en-US')}<span className="sr-only"> requests</span></strong>
                      </div>
                    </li>
                  ))}
                </ol>
              </>
            ) : (
              <p className="empty-message">
                {result.total === 0
                  ? 'No service requests were returned for this date.'
                  : 'No requests with a categorized type were returned for this date.'}
              </p>
            )}
            {result.uncategorized > 0 && (
              <p className="data-note">
                {result.uncategorized.toLocaleString('en-US')} requests without a categorized type are excluded from the ranking.
              </p>
            )}
          </>
        )}
      </div>
    </article>
  )
}

function App() {
  const [date, setDate] = useState(MAX_DATE)
  const [attempt, setAttempt] = useState(0)
  const [results, setResults] = useState({})
  const validDate = isValidDate(date)

  useEffect(() => {
    if (!isValidDate(date)) return

    const controller = new AbortController()

    // City requests finish independently. Aborting prevents older dates replacing new results.
    for (const city of CITIES) {
      loadCityRanking(city, date, { signal: controller.signal })
        .then((result) => {
          if (!controller.signal.aborted) {
            setResults((previous) => ({
              ...previous,
              [city.slug]: { ...result, date, attempt, status: 'success' },
            }))
          }
        })
        .catch((error) => {
          if (!controller.signal.aborted) {
            setResults((previous) => ({
              ...previous,
              [city.slug]: { date, attempt, status: 'error', error: error.message },
            }))
          }
        })
    }

    return () => controller.abort()
  }, [date, attempt])

  const displayDate = validDate
    ? new Date(`${date}T12:00:00`).toLocaleDateString('en-US', {
        year: 'numeric', month: 'long', day: 'numeric',
      })
    : null

  const cityResults = CITIES.map((city) => {
    const result = results[city.slug]
    return {
      city,
      result: !validDate
        ? null
        : result?.date === date && result?.attempt === attempt
          ? result
          : { status: 'loading' },
    }
  })
  const agencyTypes = Array.from(new Set(cityResults.flatMap(({ result }) =>
    result?.status === 'success' ? result.agencies.map(({ type }) => type) : [],
  ))).sort((a, b) => a.localeCompare(b, 'en'))
  const agencyColors = new Map(agencyTypes.map((type, index) => [
    type,
    type === 'Uncategorized'
      ? '#7b879a'
      : AGENCY_PALETTE[index] ?? `hsl(${index * 137.5 % 360}, 65%, 43%)`,
  ]))

  return (
    <div className="app-shell">
      <header className="site-header">
        <a className="wordmark" href="/" aria-label="CommonSR home">Common<span>SR</span></a>
        <p>City service requests, in common.</p>
      </header>

      <main>
        <section className="introduction" aria-labelledby="page-title">
          <p className="eyebrow">Explore service requests</p>
          <h1 id="page-title">One day. Three cities.</h1>
          <p className="intro-copy">
            See the most common service request types in San Francisco, Baton Rouge, and Seattle.
          </p>
        </section>

        <section className="date-panel" aria-label="Choose a date">
          <div className="date-field">
            <label htmlFor="request-date">Service request date</label>
            <input
              id="request-date"
              name="date"
              type="date"
              min={MIN_DATE}
              max={MAX_DATE}
              required
              value={date}
              onChange={(event) => setDate(event.target.value)}
              aria-describedby="date-help"
              aria-invalid={!validDate}
            />
          </div>
          <p id="date-help">Choose any date from January 1, 2023 to September 30, 2026. Results update automatically.</p>
          <button type="button" onClick={() => setAttempt((value) => value + 1)} disabled={!validDate}>
            Refresh results
          </button>
        </section>
        {!validDate && <p role="alert" className="date-error">Enter a date between January 1, 2023 and September 30, 2026.</p>}

        <section className="results-section" aria-labelledby="results-title">
          <div className="results-heading">
            <h2 id="results-title">Top 10 request types</h2>
            <p>{displayDate ? <time dateTime={date}>{displayDate}</time> : 'Choose a date above'}</p>
          </div>
          <p className="method-note">
            Ranked by frequency among the first 1,000 requests returned for each city on the selected date.
            Counts describe this sample and may not represent the full day.
          </p>
          <div className="city-grid">
            {cityResults.map(({ city, result }) => (
              <CityResults key={city.slug} city={city} result={result} />
            ))}
          </div>
        </section>

        <section className="agency-section" aria-labelledby="agency-title">
          <div className="results-heading">
            <h2 id="agency-title">Requests by agency</h2>
            <p>{displayDate ? <time dateTime={date}>{displayDate}</time> : 'Choose a date above'}</p>
          </div>
          <p className="method-note">
            Each slice shows an agency type’s share of the same sample of up to 1,000 requests.
            Requests without an agency type appear as Uncategorized. Hover over a slice or read the breakdown below each chart.
          </p>
          <div className="city-grid">
            {cityResults.map(({ city, result }) => (
              <AgencyPieChart key={city.slug} city={city} result={result} date={date} agencyColors={agencyColors} />
            ))}
          </div>
        </section>
        <section className="resolution-section" aria-labelledby="resolution-title">
          <div className="results-heading">
            <h2 id="resolution-title">Time to resolve</h2>
            <p>{displayDate ? <time dateTime={date}>{displayDate}</time> : 'Choose a date above'}</p>
          </div>
          <p className="method-note">
            Resolution times run from opening to closure for the same requests returned for the selected day.
            Open, in-progress, and rejected tickets use their reported status. Percentages use only requests that can be classified.
          </p>
          <p className="method-note">
            Days are 24 hours and weeks are 7 days; the 1–3 month band covers 28–90 days.
            Statuses reflect the API response, rather than a snapshot at the end of the selected day.
          </p>
          <div className="city-grid">
            {cityResults.map(({ city, result }) => (
              <ResolutionPieChart key={city.slug} city={city} result={result} date={date} resolutionColors={RESOLUTION_COLORS} />
            ))}
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <p>CommonSR · A shared view of city service requests.</p>
        <p>Types with equal counts are ordered alphabetically.</p>
      </footer>
    </div>
  )
}

export default App
