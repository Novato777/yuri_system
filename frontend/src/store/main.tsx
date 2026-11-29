// Entrada de la tienda pública. No debe importar nada del sistema (sesión, panel ni datos internos).
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '../index.css';
import { StorefrontPage } from './StorefrontPage';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <StorefrontPage />
  </StrictMode>
);
