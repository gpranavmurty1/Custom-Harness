import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type Ref,
} from 'react';
import type { CustomerAnswer } from '../../shared/answers.ts';
import { showTime } from '../../shared/india-time.ts';
import { showMoney } from '../../shared/money.ts';
import { useOpenPage } from './page.tsx';
import type { Fresh } from './refresher.ts';
import { useStore } from './store.ts';

/** Small parts that customer and staff pages share. The look is in look.css. */

export function Button({
  children,
  testId,
  onPress,
  main = false,
  across = false,
  round = false,
  off = false,
  label,
  submits = false,
  buttonRef,
}: {
  children: ReactNode;
  testId: string;
  onPress?: () => void;
  main?: boolean;
  across?: boolean;
  round?: boolean;
  /** It cannot be pressed now. It keeps the keyboard's place, unlike a button that is taken away. */
  off?: boolean;
  /** The full spoken name, such as "Kitchen told, order 1043". */
  label?: string | undefined;
  submits?: boolean;
  buttonRef?: Ref<HTMLButtonElement>;
}): ReactNode {
  const look = ['button', main && 'main', across && 'across', round && 'round'];
  return (
    <button
      ref={buttonRef}
      type={submits ? 'submit' : 'button'}
      className={look.filter(Boolean).join(' ')}
      aria-disabled={off}
      aria-label={label}
      data-testid={testId}
      onClick={(event) => {
        if (off) event.preventDefault();
        else onPress?.();
      }}
    >
      {children}
    </button>
  );
}

export function CallButton({
  number,
  whom,
  main = false,
}: {
  number: string;
  /** "the restaurant" or "the customer". */
  whom: string;
  main?: boolean;
}): ReactNode {
  return (
    <a
      className={main ? 'button main across' : 'button across'}
      href={`tel:${number.replaceAll(/[^+0-9]/g, '')}`}
      data-testid={`call-${whom.split(' ').at(-1) ?? 'button'}-button`}
    >
      Call {whom}
    </a>
  );
}

interface FieldBasics {
  label: string;
  name: string;
  value: string;
  onType: (value: string) => void;
  onLeave?: () => void;
  mistake?: string | null | undefined;
  off?: boolean;
}

function FieldFrame({
  id,
  label,
  mistake,
  name,
  children,
  beside,
}: {
  id: string;
  label: string;
  mistake: string | null | undefined;
  name: string;
  children: ReactNode;
  beside?: ReactNode;
}): ReactNode {
  return (
    <div className={mistake ? 'field wrong' : 'field'}>
      <div className="box">
        <div className="typing">
          <label htmlFor={id}>{label}</label>
          {children}
        </div>
        {beside}
      </div>
      {mistake ? (
        <p id={`${id}-mistake`} className="mistake" data-testid={`${name}-mistake`}>
          {mistake}
        </p>
      ) : null}
    </div>
  );
}

export function TextField({
  label,
  name,
  value,
  onType,
  onLeave,
  mistake,
  off = false,
  needed = true,
  long = false,
  digits = false,
  autoComplete = 'off',
}: FieldBasics & {
  needed?: boolean;
  /** Several lines. */
  long?: boolean;
  /** The phone shows its number keys. */
  digits?: boolean;
  autoComplete?: string;
}): ReactNode {
  const id = useId();
  const both = {
    id,
    name,
    value,
    autoComplete,
    'data-testid': `${name}-field`,
    readOnly: off,
    'aria-required': needed,
    'aria-invalid': Boolean(mistake),
    'aria-describedby': mistake ? `${id}-mistake` : undefined,
    onBlur: onLeave,
  };
  return (
    <FieldFrame id={id} label={label} mistake={mistake} name={name}>
      {long ? (
        <textarea
          {...both}
          onChange={({ target }) => {
            onType(target.value);
          }}
        />
      ) : (
        <input
          {...both}
          type="text"
          inputMode={digits ? 'numeric' : 'text'}
          onChange={({ target }) => {
            onType(target.value);
          }}
        />
      )}
    </FieldFrame>
  );
}

export function PasswordField({
  label,
  name,
  value,
  onType,
  mistake,
  off = false,
}: FieldBasics): ReactNode {
  const id = useId();
  const [readable, setReadable] = useState(false);
  return (
    <FieldFrame
      id={id}
      label={label}
      mistake={mistake}
      name={name}
      beside={
        <button
          type="button"
          aria-pressed={readable}
          aria-label="Show password"
          data-testid="show-password-button"
          onClick={() => {
            setReadable(!readable);
          }}
        >
          Show
        </button>
      }
    >
      <input
        id={id}
        name={name}
        type={readable ? 'text' : 'password'}
        value={value}
        autoComplete="current-password"
        autoCapitalize="none"
        spellCheck={false}
        readOnly={off}
        aria-required
        aria-invalid={Boolean(mistake)}
        aria-describedby={mistake ? `${id}-mistake` : undefined}
        data-testid={`${name}-field`}
        onChange={({ target }) => {
          onType(target.value);
        }}
      />
    </FieldFrame>
  );
}

export function ChoiceField({
  label,
  name,
  value,
  onType,
  mistake,
  off = false,
  choices,
}: FieldBasics & { choices: { value: string; words: string }[] }): ReactNode {
  const id = useId();
  return (
    <FieldFrame id={id} label={label} mistake={mistake} name={name}>
      <select
        id={id}
        name={name}
        value={value}
        disabled={off}
        aria-invalid={Boolean(mistake)}
        aria-describedby={mistake ? `${id}-mistake` : undefined}
        data-testid={`${name}-field`}
        onChange={({ target }) => {
          onType(target.value);
        }}
      >
        {choices.map((choice) => (
          <option key={choice.value} value={choice.value}>
            {choice.words}
          </option>
        ))}
      </select>
    </FieldFrame>
  );
}

/** A message in words. With `loud`, screen readers say it at once. */
export function Notice({
  children,
  testId,
  kind,
  loud = false,
  across = false,
}: {
  children: ReactNode;
  testId: string;
  kind?: 'problem' | 'done';
  loud?: boolean;
  across?: boolean;
}): ReactNode {
  const look = ['notice', 'stack', 'tight', kind, across && 'across'];
  return (
    <div
      className={look.filter(Boolean).join(' ')}
      role={loud ? 'alert' : undefined}
      data-testid={testId}
    >
      {children}
    </div>
  );
}

/** The outline of a page while it loads. */
export function Outline({ rows = 4 }: { rows?: number }): ReactNode {
  return (
    <div data-testid="outline">
      <p className="hidden-text" role="status">
        Loading
      </p>
      <div className="outline" aria-hidden="true">
        {Array.from({ length: rows }, (_, row) => (
          <span key={row} />
        ))}
      </div>
    </div>
  );
}

export function CouldNotLoad({
  words,
  again,
  message,
}: {
  words: string;
  again: () => void;
  message?: string | undefined;
}): ReactNode {
  return (
    <Notice kind="problem" loud testId="could-not-load">
      <p>{words}</p>
      {message === undefined ? null : <p className="small">{message}</p>}
      <div className="buttons">
        <Button testId="load-again-button" onPress={again}>
          Try again
        </Button>
      </div>
    </Notice>
  );
}

/** "Last updated at 7:42 pm. This may be out of date", after 30 seconds without an answer (BR4.4). */
export function ConnectionNotice({ fresh }: { fresh: Fresh<unknown> }): ReactNode {
  const { asker } = useOpenPage();
  const { answer, asOf, outOfDate } = fresh;
  if (!outOfDate || answer === null || asOf === null) return null;
  return (
    <Notice loud testId="connection-notice">
      <p>Last updated at {showTime(asOf, asker.now())}. This may be out of date</p>
    </Notice>
  );
}

/** The heading of a page. When someone goes to another page, the keyboard and screen reader start here. */
export function PageHeading({
  children,
  title,
}: {
  children: ReactNode;
  title?: string;
}): ReactNode {
  const heading = useRef<HTMLHeadingElement>(null);
  const { hasMoved } = useOpenPage();
  useEffect(() => {
    if (hasMoved()) heading.current?.focus();
  }, [hasMoved]);
  const words = title ?? (typeof children === 'string' ? children : undefined);
  useEffect(() => {
    if (words !== undefined) document.title = words;
  }, [words]);
  return (
    <h1 ref={heading} tabIndex={-1}>
      {children}
    </h1>
  );
}

export interface FrameParts {
  /** The red bar at the top. */
  bar: ReactNode;
  /** Shown above the page, over its whole width. */
  above?: ReactNode;
  wide?: boolean;
  children: ReactNode;
}

/** What every page has: the way past the bar, the notices at the top, and the voice for changes. */
export function Frame({ bar, above, wide = false, children }: FrameParts): ReactNode {
  const { asker, spoken } = useOpenPage();
  const reloadNeeded = useStore(asker.reloadNeeded);
  const words = useStore(spoken);
  const content = useRef<HTMLElement>(null);
  return (
    <>
      <a
        className="skip-link"
        href="#content"
        data-testid="skip-link"
        onClick={(event) => {
          event.preventDefault();
          content.current?.focus();
        }}
      >
        Skip to content
      </a>
      <header>
        <p className="test-notice" data-testid="test-version-notice">
          Test version. Do not enter real details
        </p>
        {reloadNeeded ? (
          <Notice across loud kind="problem" testId="reload-notice">
            <p>This page is out of date</p>
            <div className="buttons">
              <Button
                testId="reload-button"
                onPress={() => {
                  window.location.reload();
                }}
              >
                Reload
              </Button>
            </div>
          </Notice>
        ) : null}
        <div className="top-bar">{bar}</div>
      </header>
      {above}
      <main id="content" ref={content} tabIndex={-1} className={wide ? 'wide' : undefined}>
        {children}
      </main>
      <p className="hidden-text" role="status" data-testid="spoken">
        {words}
      </p>
    </>
  );
}

/** The dishes of an order. Prices show where the person may see them. */
export function OrderLines({
  lines,
  total,
}: {
  lines: { dishName: string; quantity: number; unitPrice?: number }[];
  total?: number;
}): ReactNode {
  return (
    <div data-testid="order-lines">
      <ul className="lines">
        {lines.map((line, position) => (
          // Lines never change after checkout, so their place is a safe name.
          <li key={position}>
            <span>
              {line.quantity} × {line.dishName}
            </span>
            {line.unitPrice === undefined ? null : (
              <span>{showMoney(line.unitPrice * line.quantity)}</span>
            )}
          </li>
        ))}
      </ul>
      {total === undefined ? null : (
        <p className="sum">
          <span>Total</span>
          <span data-testid="order-total">{showMoney(total)}</span>
        </p>
      )}
    </div>
  );
}

/** Name and address, only for people who may see them. */
export function CustomerCard({
  customer,
  showsNumber = false,
}: {
  customer: CustomerAnswer;
  showsNumber?: boolean;
}): ReactNode {
  return (
    <section className="card stack tight" aria-labelledby="customer" data-testid="customer-card">
      <h2 id="customer">Customer</h2>
      <p>{customer.name}</p>
      {showsNumber ? <p>{customer.mobileNumber}</p> : null}
      <p className="kept-lines">
        {customer.address}
        {'\n'}
        {customer.pinCode}
      </p>
      {customer.landmark ? <p>Landmark: {customer.landmark}</p> : null}
    </section>
  );
}

/**
 * A question before something serious. The browser itself keeps the keyboard inside, closes it with
 * Escape and goes back to the button that opened it.
 */
export function Popup({
  question,
  onClose,
  children,
  testId,
}: {
  question: string;
  /** Not given while it must stay open. */
  onClose: (() => void) | undefined;
  children: ReactNode;
  testId: string;
}): ReactNode {
  const popup = useRef<HTMLDialogElement>(null);
  const heading = useId();
  // Closed before it is taken away, so that the browser can go back to the button that opened it.
  useLayoutEffect(() => {
    const dialog = popup.current;
    dialog?.showModal();
    return () => {
      dialog?.close();
    };
  }, []);
  return (
    <dialog
      ref={popup}
      aria-labelledby={heading}
      data-testid={testId}
      onCancel={(event) => {
        event.preventDefault();
        onClose?.();
      }}
    >
      <div className="stack loose">
        <h2 id={heading}>{question}</h2>
        {children}
      </div>
    </dialog>
  );
}
