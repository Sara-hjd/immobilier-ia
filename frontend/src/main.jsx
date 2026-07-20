import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { v4 as uuidv4 } from 'uuid'
import 'bootstrap/dist/css/bootstrap.min.css'
import './styles/variables.css'
import './styles/global.css'
import App from './App.jsx'

if (!localStorage.getItem('immo_session_id')) {
  localStorage.setItem('immo_session_id', uuidv4())
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
