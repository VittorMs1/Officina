import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { chooseBackend, initDataStore, isDesktopApp } from './data/dataStore';
import './index.css';

const root = createRoot(document.getElementById('root')!);

// Load all saved data into memory before the first render.
chooseBackend()
  .then((backend) => initDataStore(backend))
  .then(() => {
    root.render(<App />);
    if (isDesktopApp()) {
      // Automatic backups + safe close (desktop only, loaded on demand).
      import('./data/desktop')
        .then(({ startDesktopServices }) => startDesktopServices())
        .catch((error) => console.error(error));
    }
  })
  .catch((error) => {
    console.error(error);
    root.render(
      <div style={{ padding: 32, fontFamily: 'sans-serif' }}>
        <h1 style={{ fontSize: 18, fontWeight: 600 }}>
          Não foi possível abrir os dados do GestorAuto
        </h1>
        <p style={{ marginTop: 8, fontSize: 14 }}>
          Feche e abra o sistema novamente. Se o problema continuar, entre em
          contato com o suporte.
        </p>
      </div>
    );
  });
