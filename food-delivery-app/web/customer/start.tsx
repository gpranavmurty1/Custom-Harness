import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { setPageAlarm } from '../parts/alarm.ts';
import { createAsker } from '../parts/ask.ts';
import { createOpenPage, PageProvider } from '../parts/page.tsx';
import { CustomerPages } from './customer-pages.tsx';
import { createPhoneMemory } from './on-this-phone.ts';

const place = document.getElementById('page');
if (place === null) throw new Error('The page has no place to start in');
const page = createOpenPage({ asker: createAsker(), setAlarm: setPageAlarm });
createRoot(place).render(
  <StrictMode>
    <PageProvider value={page}>
      <CustomerPages phone={createPhoneMemory()} />
    </PageProvider>
  </StrictMode>,
);
