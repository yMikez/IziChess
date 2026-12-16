import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { EngineLab } from '../../features/engine-lab/EngineLab';
import './style.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <EngineLab />
  </StrictMode>,
);
