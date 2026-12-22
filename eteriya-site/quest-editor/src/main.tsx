import React from 'react';
import ReactDOM from 'react-dom/client';
import '@fontsource-variable/manrope/index.css';
import '@fontsource-variable/literata/index.css';
import '@xyflow/react/dist/style.css';
import './styles.css';
import App from './App';

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
