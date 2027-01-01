import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { CUSTOMER, expect, fillIn, handToRider, placeOrder, signIn, test } from './support/app.ts';

/** Every rule of WCAG 2.2, levels A and AA, that a program can check (NFR10.1). */
async function expectAccessible(page: Page, what: string): Promise<void> {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
    .analyze();
  const found = violations.map(
    ({ id, nodes }) => `${id}: ${nodes.map((node) => node.target.join(' ')).join(', ')}`,
  );
  expect(found, what).toEqual([]);
}

async function expectFits(page: Page, what: string): Promise<void> {
  const { inside, whole, tooSmall } = await page.evaluate(() => ({
    inside: document.documentElement.clientWidth,
    whole: document.documentElement.scrollWidth,
    // Links inside a sentence or a heading may be smaller. Buttons and fields may not (NFR10).
    tooSmall: [...document.querySelectorAll('button, .button, input, select, textarea')]
      .filter((element) => element.checkVisibility())
      .filter((element) => {
        const { width, height } = element.getBoundingClientRect();
        // Pressing the words above a field opens it too, so they belong to the place to press.
        const label = 'labels' in element ? (element.labels as NodeListOf<Element>)[0] : undefined;
        const above = label?.getBoundingClientRect().height ?? 0;
        return width < 47.5 || height + above < 47.5;
      })
      .map((element) => element.getAttribute('data-testid')),
  }));
  expect(whole, `${what} is wider than the screen`).toBeLessThanOrEqual(inside);
  expect(tooSmall, `${what} has parts that are hard to press`).toEqual([]);
}

test('Customers’ pages pass the accessibility check in every state', async ({ page, site }) => {
  await page.goto('/');
  await expect(page.getByTestId('see-menu-button')).toBeVisible();
  await expectAccessible(page, 'Welcome');
  await page.goto('/menu');
  await expect(page.getByTestId('place-order-button')).toBeVisible();
  await expectAccessible(page, 'Menu');
  await page.getByTestId('place-order-button').click();
  await expect(page.getByTestId('name-mistake')).toBeVisible();
  await expectAccessible(page, 'Menu with mistakes');

  await page.getByTestId('dish-dal-makhani-plus-button').click();
  await fillIn(page);
  site.web.loseAnswers('/api/orders');
  await page.getByTestId('place-order-button').click();
  await expect(page.getByTestId('pending-order-notice')).toBeVisible();
  site.web.loseAnswers(null);
  await expectAccessible(page, 'Not sure whether the order was made');
  await page.getByTestId('try-again-button').click();
  await expect(page.getByTestId('order-steps')).toBeVisible();
  await expectAccessible(page, 'Order status');

  await page.goto('/order/999999');
  await expect(page.getByTestId('cannot-show-order')).toBeVisible();
  await expectAccessible(page, 'An order that cannot be shown');
});

test('Staff pages pass the accessibility check in every state', async ({
  page: customer,
  newPhone,
  site,
}) => {
  const [admin, rider] = [await site.newPerson('administrator'), await site.newPerson('rider')];
  const orderNumber = await placeOrder(customer);
  const staff = await newPhone();
  await staff.goto('/staff');
  await expect(staff.getByTestId('sign-in-button')).toBeVisible();
  await expectAccessible(staff, 'Sign-in');
  await staff.getByTestId('username-field').fill(admin.username);
  await staff.getByTestId('password-field').fill('not the password');
  await staff.getByTestId('sign-in-button').click();
  await expect(staff.getByTestId('sign-in-problem')).toBeVisible();
  await expectAccessible(staff, 'Sign-in refused');

  await signIn(staff, admin);
  await expect(staff.getByTestId(`order-row-${orderNumber}`)).toBeVisible();
  await expectAccessible(staff, 'Orders');
  await staff.goto(`/staff/orders/${orderNumber}`);
  await staff.getByTestId('kitchen-told-button').click();
  await expect(staff.getByTestId('assign-rider-button')).toBeVisible();
  await staff.getByTestId('assign-rider-button').click();
  await expect(staff.getByTestId('rider-mistake')).toBeVisible();
  await expectAccessible(staff, 'Order details, no rider chosen');
  await staff.getByTestId('rider-field').selectOption({ label: rider.username });
  await staff.getByTestId('assign-rider-button').click();
  await expect(staff.getByTestId('rider-name')).toBeVisible();
  await expectAccessible(staff, 'Order details, with a rider');

  const phone = await newPhone();
  await signIn(phone, rider);
  await expect(phone.getByTestId(`delivery-${orderNumber}`)).toBeVisible();
  await expectAccessible(phone, 'My deliveries');
  await phone.getByTestId(`open-delivery-${orderNumber}-link`).click();
  await phone.getByTestId('picked-up-button').click();
  await expect(phone.getByTestId('delivered-button')).toBeVisible();
  await expectAccessible(phone, 'Delivery details');
  await phone.getByTestId('delivered-button').click();
  await expect(phone.getByTestId('confirm-cash-popup')).toBeVisible();
  await expectAccessible(phone, 'The cash question');
  await phone.getByTestId('yes-collected-button').click();
  await expect(phone.getByTestId('result-only')).toBeVisible();
  await expectAccessible(phone, 'A finished delivery');
});

test('Every page fits a screen that is 320 pixels wide', async ({ page, newPhone, site }) => {
  const [admin, rider] = [await site.newPerson('administrator'), await site.newPerson('rider')];
  const narrow = { width: 320, height: 640 };
  await page.setViewportSize(narrow);
  await page.goto('/');
  await expect(page.getByTestId('see-menu-button')).toBeVisible();
  await expectFits(page, 'Welcome');
  const orderNumber = await placeOrder(page);
  await expectFits(page, 'Order status');
  await page.goto('/menu');
  await expect(page.getByTestId('place-order-button')).toBeVisible();
  await expectFits(page, 'Menu');

  const staff = await newPhone();
  await staff.setViewportSize(narrow);
  await staff.goto('/staff');
  await expect(staff.getByTestId('sign-in-button')).toBeVisible();
  await expectFits(staff, 'Sign-in');
  await signIn(staff, admin);
  await expect(staff.getByTestId(`order-row-${orderNumber}`)).toBeVisible();
  await expectFits(staff, 'Orders');
  await handToRider(staff, orderNumber, rider.username);
  await expectFits(staff, 'Order details');

  const phone = await newPhone();
  await phone.setViewportSize(narrow);
  await signIn(phone, rider);
  await expect(phone.getByTestId(`delivery-${orderNumber}`)).toBeVisible();
  await expectFits(phone, 'My deliveries');
  await phone.getByTestId(`open-delivery-${orderNumber}-link`).click();
  await phone.getByTestId('picked-up-button').click();
  await phone.getByTestId('delivered-button').click();
  await expect(phone.getByTestId('confirm-cash-popup')).toBeVisible();
  await expectFits(phone, 'The cash question');
});

test('Everything works with the keyboard alone, and the place is always visible', async ({
  page,
  newPhone,
  site,
  browserName,
}) => {
  // Safari's engine reaches buttons and links with the option key held down.
  const next = browserName === 'webkit' ? 'Alt+Tab' : 'Tab';
  const focused = (on: Page): Promise<{ name: string | null; outline: number }> =>
    on.evaluate(() => {
      const element = document.activeElement;
      return {
        name: element?.getAttribute('data-testid') ?? null,
        outline: element === null ? 0 : parseFloat(getComputedStyle(element).outlineWidth),
      };
    });
  const goTo = async (on: Page, name: string): Promise<void> => {
    for (let presses = 0; presses < 40; presses += 1) {
      const now = await focused(on);
      if (now.name === name) {
        expect(now.outline, `${name} shows no outline`).toBeGreaterThanOrEqual(2);
        return;
      }
      await on.keyboard.press(next);
    }
    throw new Error(`The keyboard never reached ${name}`);
  };

  await page.goto('/menu');
  await expect(page.getByTestId('place-order-button')).toBeVisible();
  await page.keyboard.press(next);
  await expect(page.getByTestId('skip-link')).toBeFocused();
  await page.keyboard.press('Enter');
  await goTo(page, 'dish-sweet-lassi-plus-button');
  await page.keyboard.press('Space');
  await expect(page.getByTestId('dish-sweet-lassi-quantity')).toHaveText('1');
  await goTo(page, 'name-field');
  // Sending too early leads to the first mistake.
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('name-field')).toBeFocused();
  for (const [field, value] of Object.entries(CUSTOMER)) {
    await goTo(page, `${field}-field`);
    await page.keyboard.type(value);
  }
  await goTo(page, 'place-order-button');
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('order-steps')).toBeVisible();
  const orderNumber = new URL(page.url()).pathname.split('/').at(-1) ?? '';

  const [admin, rider] = [await site.newPerson('administrator'), await site.newPerson('rider')];
  const staff = await newPhone();
  await signIn(staff, admin);
  await handToRider(staff, orderNumber, rider.username);
  const phone = await newPhone();
  await signIn(phone, rider, `/staff/deliveries/${orderNumber}`);
  await expect(phone.getByTestId('picked-up-button')).toBeVisible();
  await goTo(phone, 'picked-up-button');
  await phone.keyboard.press('Enter');
  await expect(phone.getByTestId('delivery-state')).toBeFocused();
  await goTo(phone, 'delivered-button');
  await phone.keyboard.press('Enter');
  await expect(phone.getByTestId('confirm-cash-popup')).toBeVisible();
  // The rest of the page cannot be reached while the question is open.
  for (let presses = 0; presses < 4; presses += 1) {
    await phone.keyboard.press(next);
    // Engines differ in whether the pop-up itself, or the browser's own bar, is a stop on the way.
    const isOutside = await phone.evaluate(() => {
      const element = document.activeElement;
      return element !== null && element !== document.body && element.closest('dialog') === null;
    });
    expect(isOutside).toBe(false);
  }
  await phone.keyboard.press('Escape');
  await expect(phone.getByTestId('confirm-cash-popup')).toHaveCount(0);
  await expect(phone.getByTestId('delivered-button')).toBeFocused();
  expect(await site.history(orderNumber)).not.toContain('delivered');
  await phone.keyboard.press('Enter');
  await goTo(phone, 'yes-collected-button');
  await phone.keyboard.press('Enter');
  await expect(phone.getByTestId('result-only')).toContainText('Cash: ₹80');
});

test('NFR1.2: a first visit downloads at most 300 KB', async ({ page, newPhone, site }) => {
  const KB = 1024;
  const weigh = async (on: Page, address: string, ready: string): Promise<number> => {
    site.web.takeSent();
    await on.goto(address);
    await expect(on.getByTestId(ready)).toBeVisible();
    await on.waitForLoadState('networkidle');
    const sent = [...site.web.takeSent()];
    expect(sent.some(([url]) => url.endsWith('.js'))).toBe(true);
    return sent.reduce((sum, [, bytes]) => sum + bytes, 0) / KB;
  };
  const customer = await weigh(page, '/menu', 'place-order-button');
  const staff = await weigh(await newPhone(), '/staff', 'sign-in-button');
  test.info().annotations.push({
    type: 'weight',
    description: `customer ${customer.toFixed(0)} KB, staff ${staff.toFixed(0)} KB (goal 200 KB)`,
  });
  for (const weight of [customer, staff]) {
    expect(weight).toBeGreaterThan(20);
    expect(weight).toBeLessThanOrEqual(300);
  }
});

test('Pages ask nobody but the app, break none of its rules, and keep keys out of addresses', async ({
  page,
  site,
}) => {
  const elsewhere: string[] = [];
  const complaints: string[] = [];
  page.on('request', (request) => {
    const { origin, protocol } = new URL(request.url());
    if (protocol !== 'blob:' && origin !== site.web.address) elsewhere.push(request.url());
  });
  page.on('console', (message) => {
    if (message.type() === 'error' || /content.security/i.test(message.text())) {
      complaints.push(message.text());
    }
  });
  page.on('pageerror', (error) => complaints.push(error.message));
  await page.goto('/');
  await page.getByTestId('see-menu-button').click();
  const orderNumber = await placeOrder(page);
  await expect(page).toHaveTitle(new RegExp(`Order ${orderNumber}`));
  expect(new URL(page.url())).toMatchObject({ search: '', hash: '' });
  // A refresh of the page, and "back", show the same things again.
  await page.reload();
  await expect(page.getByTestId('order-steps')).toBeVisible();
  await page.goBack();
  await expect(page.getByTestId('place-order-button')).toBeVisible();
  // Placed, so the form does not offer the same order again.
  await expect(page.getByTestId('pending-order-notice')).toHaveCount(0);
  expect(elsewhere).toEqual([]);
  expect(complaints).toEqual([]);
  const cookies = await page.context().cookies();
  expect(cookies.every((cookie) => cookie.httpOnly && cookie.secure)).toBe(true);
});
