import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';
import { initAppUpdates } from './utils/appUpdates';
import { PublicPage, publicPathOf } from './components/legal/PublicPages';

// Páginas públicas (privacidade, termos, lista de espera) abrem sem o app em volta
const publicPath = publicPathOf(window.location.pathname);

// Procura versão nova ao abrir e ao voltar para o app (essencial no iPhone)
if (!publicPath) initAppUpdates();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>{publicPath ? <PublicPage path={publicPath} /> : <App />}</React.StrictMode>,
);
