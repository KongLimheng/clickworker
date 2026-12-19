import { createRoot } from 'react-dom/client';
import '@fortawesome/fontawesome-free/css/all.min.css';
import './styles.css';
import './tailwind.css';
import './print.css';
import App from './App';
import { installLegacyAuthBridge } from './auth/legacy-bridge';
import { installLegacyJobsBridge } from './jobs/bridge';
import { installLegacyErdBridge } from './erd/bridge';

// Install the API session and jobs bridges before App starts loading the legacy scripts.
installLegacyAuthBridge();
installLegacyJobsBridge();
installLegacyErdBridge();

const rootElement = document.getElementById('root');
if (!rootElement) throw new Error('Root element #root not found');
createRoot(rootElement).render(<App />);
