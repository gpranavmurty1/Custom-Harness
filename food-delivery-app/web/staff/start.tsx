import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createWorkerAlarm } from '../parts/alarm.ts';
import { createAsker } from '../parts/ask.ts';
import { createOpenPage, PageProvider } from '../parts/page.tsx';
import { StaffPages } from './staff-pages.tsx';

const place = document.getElementById('page');
if (place === null) throw new Error('The page has no place to start in');
const page = createOpenPage({ asker: createAsker(), setAlarm: createWorkerAlarm() });
createRoot(place).render(
  <StrictMode>
    <PageProvider value={page}>
      <StaffPages />
    </PageProvider>
  </StrictMode>,
);
