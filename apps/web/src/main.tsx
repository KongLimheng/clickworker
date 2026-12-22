import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import '@fortawesome/fontawesome-free/css/all.min.css';
import './styles.css';
import './tailwind.css';
import './print.css';
import App from './App';
import { installLegacyAuthBridge } from './auth/legacy-bridge';
import { installLegacyJobsBridge } from './jobs/bridge';
import { installLegacyChatBridge } from './chat/bridge';
import { installLegacyResumeBridge } from './resume/bridge';
import { installLegacyFilesBridge } from './files/bridge';
import { installLegacyUiHelpers } from './ui/toasts';

// Install legacy-compatible helpers and API bridges before classic scripts load.
installLegacyUiHelpers();
installLegacyAuthBridge();
installLegacyJobsBridge();
installLegacyChatBridge();
installLegacyResumeBridge();
installLegacyFilesBridge();

const rootElement = document.getElementById('root');
if (!rootElement) throw new Error('Root element #root not found');
createRoot(rootElement).render(
  <BrowserRouter>
    <App />
  </BrowserRouter>,
);
