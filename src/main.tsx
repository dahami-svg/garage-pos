import React, { useState, useEffect } from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import LoadingScreen from './LoadingScreen'
import LoginPage from './LoginPage'
import './index.css'

type View = 'loading' | 'login' | 'app'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <Router />
  </React.StrictMode>,
)

function Router() {
  const [view, setView] = useState<View>('loading')
  const [theme, setTheme] = useState<'light' | 'dark'>('light')

  // Load saved theme preference and apply it to the document root.
  useEffect(() => {
    const saved = localStorage.getItem('garage-theme') as 'light' | 'dark' | null
    const preferred = saved ?? (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
    setTheme(preferred)
    document.documentElement.dataset.theme = preferred
  }, [])

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    localStorage.setItem('garage-theme', theme)
  }, [theme])

  const toggleTheme = () => setTheme((t) => (t === 'light' ? 'dark' : 'light'))

  return (
    <div className="app-root">
      {view === 'loading' && (
        <LoadingScreen onComplete={() => setView('login')} />
      )}
      {view === 'login' && <LoginPage onLogin={() => setView('app')} />}
      {view === 'app' && <App onLogout={() => setView('login')} theme={theme} toggleTheme={toggleTheme} />}
    </div>
  )
}
