import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';

function Inventory() {
  const [status, setStatus] = useState('Checking connection…');
  useEffect(() => {
    async function checkHealth() {
      try {
        const response = await fetch('/api/v1/health');
        const health = await response.json();
        setStatus(response.ok && health.status === 'ok' ? 'Connected' : 'Unavailable');
      } catch {
        setStatus('Unavailable');
      }
    }
    void checkHealth();
  }, []);
  return <main><h1>Inventory</h1><p role="status">API connection: {status}</p></main>;
}

createRoot(document.getElementById('root')!).render(<Inventory />);
