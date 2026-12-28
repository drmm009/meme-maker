import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './styles/theme.css'
import './index.css'
import './styles/core.css'
import './styles/noGlass.css'
import App from './App'
import { applyGlassMode } from './utils/glassMode'
import { installStaleChunkReload } from './utils/staleChunkReload'
import { installNativeShare } from './utils/nativeFiles'
import { installCrashReports } from './utils/crashReport'
import { watchStandaloneViewport } from './utils/standaloneViewport'
import CrashScreen from './components/CrashScreen'

applyGlassMode();
watchStandaloneViewport();
// A screen that fails to load after an update: reload once into the new version.
installStaleChunkReload();
// Trouble nobody sees on screen is reported too, in published builds (utils/crashReport.ts).
installCrashReports();
// The Android app has no web share: this gives it the phone's own share sheet.
installNativeShare();

createRoot(document.getElementById('root') as HTMLElement).render(
  <StrictMode>
    <CrashScreen>
      <App />
    </CrashScreen>
  </StrictMode>,
)
