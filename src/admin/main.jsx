import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './admin.css'
import App from './App.jsx'
import { UiProvider } from './ui.jsx'

createRoot(document.getElementById('root')).render(<StrictMode><UiProvider><App /></UiProvider></StrictMode>)
