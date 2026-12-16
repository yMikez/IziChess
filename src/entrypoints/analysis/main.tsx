import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { ErrorBoundary } from '../../features/app/ErrorBoundary';
import { IconContext } from '../../features/ui/icons';
import { applySavedBoardTheme } from '../../features/ui/useBoardSettings';
import { App } from './App';
import './style.css';

// O tema do tabuleiro antes do primeiro desenho, para as casas não piscarem.
applySavedBoardTheme();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {/* Phosphor cheio: gordinho como o traço dos personagens (os de traço puro ficam no bold, em icons.ts). 18 px em botões. */}
    <IconContext.Provider value={{ weight: 'fill', size: 18 }}>
      <ErrorBoundary>
        <App />
      </ErrorBoundary>
    </IconContext.Provider>
  </StrictMode>,
);
