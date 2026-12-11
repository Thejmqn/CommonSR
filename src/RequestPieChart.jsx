import { useEffect, useRef } from 'react'
import { ArcElement, Chart, PieController, Tooltip } from 'chart.js'

Chart.register(PieController, ArcElement, Tooltip)

const percentFormat = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 })

export default function RequestPieChart({ city, segments, date, colors, kind, description, categoryHeading }) {
  const canvasRef = useRef(null)
  const hasData = segments.some(({ count }) => count > 0)

  useEffect(() => {
    if (!hasData) return
    const chart = new Chart(canvasRef.current, {
      type: 'pie',
      data: {
        labels: segments.map(({ type }) => type),
        datasets: [{
          label: 'Service requests',
          data: segments.map(({ count }) => count),
          backgroundColor: segments.map(({ type }) => colors.get(type)),
          borderColor: '#fff',
          borderWidth: 2,
          hoverOffset: 6,
        }],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: false,
        layout: { padding: 8 },
        plugins: {
          tooltip: {
            callbacks: {
              label: (context) => {
                const segment = segments[context.dataIndex]
                return `${percentFormat.format(segment.percentage)}% (${segment.count.toLocaleString('en-US')} requests)`
              },
            },
          },
        },
      },
    })

    return () => chart.destroy()
  }, [segments, colors, hasData])

  const breakdownId = `${city.slug}-${kind}-breakdown`
  return (
    <>
      {hasData && (
        <div className="request-pie-container">
          <canvas
            ref={canvasRef}
            role="img"
            aria-label={`${city.name}: ${description} on ${date}. Percentages and counts are listed below.`}
            aria-describedby={breakdownId}
          >
            Percentages and counts are listed in the table below.
          </canvas>
        </div>
      )}
      <table className="request-breakdown" id={breakdownId}>
        <caption className="sr-only">{city.name}: {description}</caption>
        <thead>
          <tr><th scope="col">{categoryHeading}</th><th scope="col">Share</th><th scope="col">Count</th></tr>
        </thead>
        <tbody>
          {segments.map(({ type, count, percentage }) => (
            <tr key={type}>
              <th scope="row">
                <span className="request-swatch" aria-hidden="true" style={{ backgroundColor: colors.get(type) }} />
                {type}
              </th>
              <td>{percentFormat.format(percentage)}%</td>
              <td>{count.toLocaleString('en-US')}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  )
}
