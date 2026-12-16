import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { ErrorBoundary } from '../../features/app/ErrorBoundary';
import { IconContext } from '../../features/ui/icons';
import { App } from './App';
import './style.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {/* Phosphor bold: o traço grosso combina com o contorno dos personagens. 18 px em botões. */}
    <IconContext.Provider value={{ weight: 'bold', size: 18 }}>
      <ErrorBoundary>
        <App />
      </ErrorBoundary>
    </IconContext.Provider>
  </StrictMode>,
);
