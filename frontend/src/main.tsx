import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

const rootElement = document.getElementById('root')!;
rootElement.querySelector('[data-seo-snapshot]')?.remove();

createRoot(rootElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
