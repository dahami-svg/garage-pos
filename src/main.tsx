import React, { useState } from 'react'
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

  return (
    <div className="app-root">
      {view === 'loading' && (
        <LoadingScreen onComplete={() => setView('login')} />
      )}
      {view === 'login' && <LoginPage onLogin={() => setView('app')} />}
      {view === 'app' && <App onLogout={() => setView('login')} />}
    </div>
  )
}
