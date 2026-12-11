import RequestPieChart from './RequestPieChart.jsx'

export default function ResolutionPieChart({ city, result, date, resolutionColors }) {
  return (
    <article className="city-card" aria-labelledby={`${city.slug}-resolution-heading`}>
      <header className="city-header">
        <p className="state-label">{city.state}</p>
        <h3 id={`${city.slug}-resolution-heading`}>{city.name}</h3>
      </header>
      <div className="city-content" aria-live="polite" aria-busy={result?.status === 'loading'}>
        {!result && <p>Select a valid date to see resolution times.</p>}
        {result?.status === 'loading' && <p role="status">Loading resolution times…</p>}
        {result?.status === 'error' && (
          <div role="alert" className="error-message">
            <p>Could not load {city.name}.</p>
            <p>{result.error}</p>
          </div>
        )}
        {result?.status === 'success' && (
          result.total > 0 ? (
            <>
              <p className="sample-count">
                Classified {result.resolution.classified.toLocaleString('en-US')} of {result.total.toLocaleString('en-US')} returned requests
              </p>
              {result.resolution.unavailable > 0 && (
                <p className="data-note">
                  {result.resolution.unavailable.toLocaleString('en-US')} requests have missing or invalid resolution timestamps or status and are excluded from this chart.
                </p>
              )}
              {result.resolution.classified === 0 && (
                <p className="empty-message">No requests have enough data for these categories.</p>
              )}
              <RequestPieChart
                city={city}
                segments={result.resolution.categories}
                date={date}
                colors={resolutionColors}
                kind="resolution"
                description="service request resolution times"
                categoryHeading="Resolution time / status"
              />
            </>
          ) : <p>No service requests were returned for this date.</p>
        )}
      </div>
    </article>
  )
}
