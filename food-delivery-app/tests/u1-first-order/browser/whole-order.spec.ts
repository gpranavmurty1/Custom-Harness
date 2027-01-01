import { CUSTOMER, expect, fillIn, handToRider, placeOrder, signIn, test } from './support/app.ts';

test('NFR12.3: one order goes from "Place order" to "Delivered and paid"', async ({
  page: customer,
  newPhone,
  site,
}) => {
  const [admin, rider] = [await site.newPerson('administrator'), await site.newPerson('rider')];
  await customer.goto('/');
  await customer.getByTestId('see-menu-button').click();
  await expect(customer).toHaveURL(/\/menu$/);
  const orderNumber = await placeOrder(customer);
  await expect(customer.getByTestId('order-total')).toHaveText('₹340');
  await expect(customer.getByTestId('step-placed')).toHaveAttribute('aria-current', 'step');

  const orders = await newPhone();
  await signIn(orders, admin);
  await expect(orders).toHaveURL(/\/staff\/orders$/);
  const row = orders.getByTestId(`order-row-${orderNumber}`);
  await row.getByTestId(`kitchen-told-${orderNumber}-button`).click();
  await row.getByTestId(`assign-rider-${orderNumber}-link`).click();
  await expect(orders.getByTestId('customer-card')).toContainText(CUSTOMER.address);
  await orders.getByTestId('rider-field').selectOption({ label: rider.username });
  await orders.getByTestId('assign-rider-button').click();
  await expect(orders.getByTestId('rider-name')).toHaveText(rider.username);
  // Nobody touches the customer's phone from here on.
  await expect(customer.getByTestId('step-riderAssigned')).toHaveAttribute('aria-current', 'step');

  const deliveries = await newPhone();
  await signIn(deliveries, rider);
  await deliveries.getByTestId(`open-delivery-${orderNumber}-link`).click();
  await expect(deliveries.getByTestId('customer-card')).toContainText(CUSTOMER.landmark);
  await expect(deliveries.getByTestId('call-customer-button')).toHaveAttribute(
    'href',
    new RegExp(`^tel:.*${CUSTOMER.mobileNumber}$`),
  );
  await deliveries.getByTestId('picked-up-button').click();
  await expect(deliveries.getByTestId('delivery-state')).toHaveText('On the way');
  await expect(customer.getByTestId('step-onItsWay')).toHaveAttribute('aria-current', 'step');

  await deliveries.getByTestId('delivered-button').click();
  await expect(deliveries.getByTestId('confirm-cash-popup')).toContainText('₹340');
  await deliveries.getByTestId('yes-collected-button').click();
  await expect(deliveries.getByTestId('result-only')).toContainText('Cash: ₹340');
  await expect(deliveries.getByText(CUSTOMER.address)).toHaveCount(0);
  await expect(customer.getByTestId('cash-card')).toHaveCount(0);
  await expect(customer.getByTestId('step-delivered')).toHaveAttribute('aria-current', 'step');
  await expect(orders.getByTestId('order-step')).toHaveText(/delivered/i);

  expect(await site.history(orderNumber)).toEqual([
    'placed',
    'kitchenTold',
    'riderAssigned',
    'pickedUp',
    'delivered',
  ]);
});

test('45 seconds without a connection: the page says so, and then catches up by itself', async ({
  page: customer,
  newPhone,
  site,
}) => {
  const [admin, rider] = [await site.newPerson('administrator'), await site.newPerson('rider')];
  const orderNumber = await placeOrder(customer);
  const orders = await newPhone();
  await signIn(orders, admin);
  await handToRider(orders, orderNumber, rider.username);
  await expect(customer.getByTestId('step-riderAssigned')).toHaveAttribute('aria-current', 'step');
  await orders.close();

  site.web.cut(true);
  try {
    // Somebody acts while this phone hears nothing.
    const cutAt = Date.now();
    await site.pickUp(orderNumber, rider);
    // The last answer came at most 9 seconds before, and the page waits for 30.
    await customer.waitForTimeout(15_000);
    await expect(customer.getByTestId('connection-notice')).toHaveCount(0);
    await expect(customer.getByTestId('connection-notice')).toBeVisible({ timeout: 20_000 });
    // What it showed stays, with the time of the last answer.
    await expect(customer.getByTestId('step-riderAssigned')).toHaveAttribute(
      'aria-current',
      'step',
    );
    await customer.waitForTimeout(cutAt + 45_000 - Date.now());
  } finally {
    site.web.cut(false);
  }
  await expect(customer.getByTestId('step-onItsWay')).toHaveAttribute('aria-current', 'step');
  await expect(customer.getByTestId('connection-notice')).toHaveCount(0);
});

test('AC4.3.2: the connection drops while cash is confirmed, and nothing is counted twice', async ({
  page: customer,
  newPhone,
  site,
}) => {
  const [admin, rider] = [await site.newPerson('administrator'), await site.newPerson('rider')];
  const orderNumber = await placeOrder(customer);
  const orders = await newPhone();
  await signIn(orders, admin);
  await handToRider(orders, orderNumber, rider.username);
  const deliveries = await newPhone();
  await signIn(deliveries, rider, `/staff/deliveries/${orderNumber}`);
  await deliveries.getByTestId('picked-up-button').click();
  await deliveries.getByTestId('delivered-button').click();

  // First nothing gets through: nothing may look delivered.
  site.web.cut(true);
  await deliveries.getByTestId('yes-collected-button').click();
  await expect(deliveries.getByTestId('action-problem')).toContainText('Not confirmed');
  await expect(deliveries.getByTestId('delivery-state')).toHaveText('On the way');
  expect(await site.history(orderNumber)).not.toContain('delivered');

  // Then the app saves it, but the answer is lost on its way to the phone.
  site.web.loseAnswers('/actions');
  site.web.cut(false);
  await deliveries.getByTestId('try-again-button').click();
  await expect(deliveries.getByTestId('result-only')).toContainText('Cash: ₹340');
  site.web.loseAnswers(null);
  const history = await site.history(orderNumber);
  expect(history.filter((happened) => happened === 'delivered')).toHaveLength(1);
});

test('BR2.9: an order whose answer was lost is kept on the phone, and made only once', async ({
  page,
  site,
}) => {
  const count = async (): Promise<number> =>
    (await site.database.query('SELECT FROM orders')).rowCount ?? 0;
  const before = await count();
  await page.goto('/menu');
  await page.getByTestId('dish-sweet-lassi-plus-button').click();
  await fillIn(page);
  site.web.loseAnswers('/api/orders');
  await page.getByTestId('place-order-button').click();
  await expect(page.getByTestId('pending-order-notice')).toContainText('We are not sure');
  site.web.loseAnswers(null);
  expect(await count()).toBe(before + 1);

  await page.reload();
  await expect(page.getByTestId('pending-order-notice')).toBeVisible();
  await expect(page.getByTestId('name-field')).toHaveValue(CUSTOMER.name);
  await page.getByTestId('try-again-button').click();
  await expect(page.getByTestId('order-steps')).toBeVisible();
  await expect(page.getByTestId('order-total')).toHaveText('₹80');
  expect(await count()).toBe(before + 1);
});
