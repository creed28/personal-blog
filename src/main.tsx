import { createRoot } from 'react-dom/client';

import './styles/style.css';
import App from './App';
import { createAppRouter } from './router';

const router = createAppRouter();

document.head
  .querySelectorAll('[data-prerender]')
  .forEach(element => element.remove());

createRoot(document.getElementById('root')!).render(<App router={router} />);
