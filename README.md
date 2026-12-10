# CommonSR

A React website showing the ten most frequent service request types in San Francisco, Baton Rouge, and Seattle for a selected date.

## Development

Run `npm install` once, then `npm run dev` to start the local Vite server. Run `npm test` for data and API behavior checks and `npm run build` for a production build in `dist/`.

## Data

The date picker supports January 1, 2023 through October 31, 2026, inclusive, and initially selects the last supported date. Changing the date queries each city independently at `https://api.servicerequest.org`, with `limit=1000` and `date=YYYYMMDD`.

Rankings count each request's `request.clean` value within the first 1,000 returned records. They sort by descending count, then alphabetically for ties, and show up to ten types. Records without a nonempty string category are excluded from rankings and reported separately. An empty response displays an empty state; network, HTTP, timeout, and invalid response failures display a city-specific error. Changing dates cancels obsolete requests.

The API must allow browser requests from the website's origin using CORS. Rankings describe the returned sample, which may contain fewer than 1,000 records, rather than full-day totals.

For failed API responses, the website displays the JSON `error` description in the affected city's panel. If the response has no usable error text, it displays a fallback message with the HTTP status.
