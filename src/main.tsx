import { createRoot } from 'react-dom/client'
import { App } from './App'
import './styles/tokens.css'
import './styles/global.css'
import './styles/game.css'

const root = document.getElementById('root')
if (root === null) throw new Error('Missing #root application mount')

createRoot(root).render(<App />)
