'use client'
export default function GlobalError() {
  return (
    <html lang="en">
      <body>
        <main>
          <h1>GlobeGlotter is unavailable</h1>
          <p>We could not load your workspace. Check the API connection and try again.</p>
          <button onClick={() => window.location.reload()}>Reload</button>
        </main>
      </body>
    </html>
  )
}
