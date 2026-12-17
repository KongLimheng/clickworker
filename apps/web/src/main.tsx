import { createRoot } from 'react-dom/client';
import '@fortawesome/fontawesome-free/css/all.min.css';
import './styles.css';
import './tailwind.css';
import './print.css';
import App from './App';
import { installLegacyAuthBridge } from './auth/legacy-bridge';

// Install the API session bridge before App starts loading the legacy scripts.
installLegacyAuthBridge();

const rootElement = document.getElementById('root');
if (!rootElement) throw new Error('Root element #root not found');
createRoot(rootElement).render(<App />);
