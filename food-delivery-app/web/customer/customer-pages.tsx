import type { ReactNode } from 'react';
import { restaurantShape } from '../../shared/answers.ts';
import { PageLink, useOnce, useOpenPage } from '../parts/page.tsx';
import { Frame, PageHeading } from '../parts/pieces.tsx';
import { useStore } from '../parts/store.ts';
import { MenuPage } from './menu-page.tsx';
import type { PhoneMemory } from './on-this-phone.ts';
import { OrderStatusPage } from './order-status-page.tsx';
import { WelcomePage } from './welcome-page.tsx';

/** Chooses the customer's page from the address. */
export function CustomerPages({ phone }: { phone: PhoneMemory }): ReactNode {
  const path = useStore(useOpenPage().path);
  const { answer, failed } = useOnce('/api/restaurant', restaurantShape);
  const restaurant = failed ? undefined : answer;

  const [, orderNumber] = /^\/order\/([0-9]{1,9})$/.exec(path) ?? [];
  if (path === '/') {
    return (
      <Frame bar={<span>Welcome</span>}>
        <WelcomePage restaurant={restaurant} />
      </Frame>
    );
  }
  if (path === '/menu') {
    return (
      <Frame bar={<BackBar to="/" words="Back" name="Menu" />}>
        <MenuPage phone={phone} restaurant={restaurant} />
      </Frame>
    );
  }
  if (orderNumber !== undefined) {
    return (
      <Frame bar={<BackBar to="/" words="First page" name="Your order" />}>
        <OrderStatusPage
          key={orderNumber}
          orderNumber={orderNumber}
          phone={phone}
          restaurant={restaurant}
        />
      </Frame>
    );
  }
  return (
    <Frame bar={<span>Welcome</span>}>
      <div className="stack">
        <PageHeading>This page does not exist</PageHeading>
        <PageLink to="/" testId="welcome-page-button" className="button">
          Go to the first page
        </PageLink>
      </div>
    </Frame>
  );
}

function BackBar({ to, words, name }: { to: string; words: string; name: string }): ReactNode {
  return (
    <>
      <PageLink to={to} testId="back-link">
        {words}
      </PageLink>
      <span>{name}</span>
    </>
  );
}
