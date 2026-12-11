# CommonSR

A React website showing the ten most frequent service request types in San Francisco, Baton Rouge, and Seattle for a selected date.

Chart.js pie charts show each city's request distribution by `agency.clean`. Charts reuse the same API responses as the rankings and update with the selected date. All agency types are included; missing types are grouped as Uncategorized. Slice proportions, tooltip percentages, and the accessible breakdown tables use the actual number of returned requests (up to 1,000) as the denominator. Percentages are displayed to one decimal place where needed.

Below the agency charts, resolution-time pie charts use the same requests and show ten categories, in order: under 1 day, 1–3 days, 3–7 days, 1–2 weeks, 2–4 weeks, 1–3 months, over 3 months, in progress, open, and rejected. Durations are computed from `opened` to `closed`, preferring UTC timestamps and falling back to local timestamps with an explicit timezone offset. A day is 24 hours; elapsed-day intervals are `[0,1)`, `[1,3)`, `[3,7)`, `[7,14)`, `[14,28)`, `[28,90]`, and `(90,infinity)`. Status categories take precedence over timestamps. Resolved requests with missing, invalid, or negative durations and requests with unknown statuses are reported as unavailable and excluded from the resolution pie. Its denominator is the number of classified requests, which is displayed for each city. All ten categories appear in the breakdown, including zero counts. Statuses are those returned by the API, not a historical end-of-day snapshot.

## Development

Run `npm install` once, then `npm run dev` to start the local Vite server. Run `npm test` for data and API behavior checks and `npm run build` for a production build in `dist/`.

## Data

The date picker supports January 1, 2023 through September 30, 2026, inclusive, and initially selects the last supported date. Changing the date queries each city independently at `https://api.servicerequest.org`, with `limit=1000` and `date=YYYYMMDD`.

Rankings count each request's `request.clean` value within the first 1,000 returned records. They sort by descending count, then alphabetically for ties, and show up to ten types. Records without a nonempty string category are excluded from rankings and reported separately. An empty response displays an empty state; network, HTTP, timeout, and invalid response failures display a city-specific error. Changing dates cancels obsolete requests.

The API must allow browser requests from the website's origin using CORS. Rankings describe the returned sample, which may contain fewer than 1,000 records, rather than full-day totals.

For failed API responses, the website displays the JSON `error` description in the affected city's panel. If the response has no usable error text, it displays a fallback message with the HTTP status.
