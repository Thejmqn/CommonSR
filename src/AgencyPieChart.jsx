import RequestPieChart from './RequestPieChart.jsx'

export default function AgencyPieChart({ city, result, date, agencyColors }) {
  return (
    <article className="city-card" aria-labelledby={`${city.slug}-agency-heading`}>
      <header className="city-header">
        <p className="state-label">{city.state}</p>
        <h3 id={`${city.slug}-agency-heading`}>{city.name}</h3>
      </header>
      <div className="city-content" aria-live="polite" aria-busy={result?.status === 'loading'}>
        {!result && <p>Select a valid date to see agency types.</p>}
        {result?.status === 'loading' && <p role="status">Loading agency types…</p>}
        {result?.status === 'error' && (
          <div role="alert" className="error-message">
            <p>Could not load {city.name}.</p>
            <p>{result.error}</p>
          </div>
        )}
        {result?.status === 'success' && (
          result.total > 0 ? (
            <>
              <p className="sample-count">Based on {result.total.toLocaleString('en-US')} returned requests</p>
              <RequestPieChart
                city={city}
                segments={result.agencies}
                date={date}
                colors={agencyColors}
                kind="agency"
                description="service requests by agency"
                categoryHeading="Agency type"
              />
            </>
          ) : <p>No service requests were returned for this date.</p>
        )}
      </div>
    </article>
  )
}
