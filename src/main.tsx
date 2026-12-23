import { createRoot } from 'react-dom/client'
import './styles.css'
import { useS } from './store'
import { Home } from './Home'
import { Editor } from './Editor'
import { loadCustomFonts } from './db'
loadCustomFonts().catch(() => { })
function App() { const s = useS(); return <>{s.p ? <Editor key={s.p.id} /> : <Home />}{s.busy && <div className="busy" role="status"><i />{s.busy}</div>}{s.toast && <div className="toast" role="status">{s.toast}</div>}</> }
createRoot(document.getElementById('root')!).render(<App />)
