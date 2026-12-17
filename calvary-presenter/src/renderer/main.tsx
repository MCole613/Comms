import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import { OperatorApp } from '@/operator/OperatorApp';
import { IdentifyView, OutputApp } from '@/output/OutputApp';

const role = new URLSearchParams(window.location.search).get('role');

function Root() {
  if (role === 'operator') return <OperatorApp />;
  if (role === 'identify') return <IdentifyView />;
  return <OutputApp />;
}

const container = document.getElementById('root');
if (container) {
  createRoot(container).render(
    <StrictMode>
      <Root />
    </StrictMode>,
  );
}
