import type { ReactNode } from 'react';
import type { RestaurantAnswer } from '../../shared/answers.ts';
import { PageLink, Place } from '../parts/page.tsx';
import { Outline, PageHeading } from '../parts/pieces.tsx';

/** Plain on purpose: U3, U4 and U5 fill the named places. */
export function WelcomePage({
  restaurant,
}: {
  /** Null while loading, and undefined when it could not be loaded. */
  restaurant: RestaurantAnswer | null | undefined;
}): ReactNode {
  if (restaurant === null) return <Outline rows={3} />;
  return (
    <div className="stack loose">
      <PageHeading>{restaurant?.name ?? 'Welcome'}</PageHeading>
      <Place name="openingStatus" />
      <p>Free delivery. Pay in cash when it arrives</p>
      <PageLink to="/menu" testId="see-menu-button" className="button main across">
        See the menu
      </PageLink>
      <Place name="myOrders" />
      <Place name="licenceNumber" />
      <Place name="privacyLink" />
    </div>
  );
}
