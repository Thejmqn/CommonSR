import { useState } from 'react'
import heroImg from './assets/hero.png'
import reactLogo from './assets/react.svg'
import viteLogo from './assets/vite.svg'
import './App.css'

function App() {
  const [count, setCount] = useState(0)
  const [item, setItem] = useState('')
  const [result, setResult] = useState('')
  const [error, setError] = useState('')
  const [isLoading, setIsLoading] = useState(false)

  async function queryItem(event) {
    event.preventDefault()
    setIsLoading(true)
    setResult('')
    setError('')

    try {
      const response = await fetch(
        `https://ejixjpjjecjtjrwew4yjietsxy0jzuaq.lambda-url.us-east-2.on.aws/items/${encodeURIComponent(item)}`,
      )

      if (!response.ok) {
        throw new Error(`Request failed: HTTP ${response.status}`)
      }

      setResult((await response.text()) || 'The request succeeded with an empty response.')
    } catch (error) {
      setError(error.message || 'Unable to query the item.')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <>
      <section id="center">
        <div className="hero">
          <img src={heroImg} className="base" width="170" height="179" alt="" />
          <img src={reactLogo} className="framework" alt="React logo" />
          <img src={viteLogo} className="vite" alt="Vite logo" />
        </div>
        <div>
          <h1>Service Request Template</h1>
          <p>
            Check back later for CommonSR. Vite template.
          </p>
          <p>
            The following is a test update.
          </p>
        </div>
        <button
          type="button"
          className="counter"
          onClick={() => setCount((count) => count + 1)}
        >
          Count is {count}
        </button>
        <form className="item-query" onSubmit={queryItem}>
          <label htmlFor="item">Item number</label>
          <input
            id="item"
            name="item"
            type="number"
            step="any"
            required
            value={item}
            onChange={(event) => setItem(event.target.value)}
            disabled={isLoading}
          />
          <button
            type="submit"
            className="counter"
            disabled={isLoading || item === ''}
          >
            {isLoading ? 'Querying…' : 'Query item'}
          </button>
          {error && <p role="alert">{error}</p>}
          <div role="status" aria-live="polite">
            {isLoading ? 'Loading item…' : result && <pre>{result}</pre>}
          </div>
        </form>
      </section>

      <div className="ticks"></div>

      <section id="next-steps">
        <div id="docs">
          <svg className="icon" role="presentation" aria-hidden="true">
            <use href="/icons.svg#documentation-icon"></use>
          </svg>
          <h2>Documentation</h2>
          <p>Your questions, answered</p>
          <ul>
            <li>
              <a href="https://vite.dev/" target="_blank">
                <img className="logo" src={viteLogo} alt="" />
                Explore Vite
              </a>
            </li>
            <li>
              <a href="https://react.dev/" target="_blank">
                <img className="button-icon" src={reactLogo} alt="" />
                Learn more
              </a>
            </li>
          </ul>
        </div>
        <div id="social">
          <svg className="icon" role="presentation" aria-hidden="true">
            <use href="/icons.svg#social-icon"></use>
          </svg>
          <h2>Connect with us</h2>
          <p>Join the Vite community</p>
          <ul>
            <li>
              <a href="https://github.com/vitejs/vite" target="_blank">
                <svg
                  className="button-icon"
                  role="presentation"
                  aria-hidden="true"
                >
                  <use href="/icons.svg#github-icon"></use>
                </svg>
                GitHub
              </a>
            </li>
            <li>
              <a href="https://chat.vite.dev/" target="_blank">
                <svg
                  className="button-icon"
                  role="presentation"
                  aria-hidden="true"
                >
                  <use href="/icons.svg#discord-icon"></use>
                </svg>
                Discord
              </a>
            </li>
            <li>
              <a href="https://x.com/vite_js" target="_blank">
                <svg
                  className="button-icon"
                  role="presentation"
                  aria-hidden="true"
                >
                  <use href="/icons.svg#x-icon"></use>
                </svg>
                X.com
              </a>
            </li>
            <li>
              <a href="https://bsky.app/profile/vite.dev" target="_blank">
                <svg
                  className="button-icon"
                  role="presentation"
                  aria-hidden="true"
                >
                  <use href="/icons.svg#bluesky-icon"></use>
                </svg>
                Bluesky
              </a>
            </li>
          </ul>
        </div>
      </section>

      <div className="ticks"></div>
      <section id="spacer"></section>
    </>
  )
}

export default App
