import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { DgProvider } from 'dgclient/react'
import './index.css'
import App from './App'
import { dg } from './lib/dg' // creating the client also applies the saved light/dark mode to <html>

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <DgProvider client={dg}>
      <App />
    </DgProvider>
  </StrictMode>,
)
