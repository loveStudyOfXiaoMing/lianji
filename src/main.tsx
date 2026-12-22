import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/manrope/wght.css';
import './styles.css';
import App from './App';
import { FitnessProvider } from './store';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <FitnessProvider>
      <App />
    </FitnessProvider>
  </StrictMode>,
);
