import { useEffect, useRef, useState, type ReactNode } from 'react';
import { staffMeShape, type StaffMeAnswer } from '../../shared/answers.ts';
import { showTime } from '../../shared/india-time.ts';
import { REFUSAL_MESSAGES } from '../../shared/refusals.ts';
import { hasCode } from '../parts/ask.ts';
import { useOpenPage } from '../parts/page.tsx';
import { Button, Notice, PageHeading, PasswordField, TextField } from '../parts/pieces.tsx';

interface Mistakes {
  username?: string;
  password?: string;
}

/** S1. After signing in, the same address shows the page that the person came for. */
export function SignInPage({
  hasEnded,
  onSignedIn,
}: {
  /** The page opened because a sign-in ended (BR4.14). */
  hasEnded: boolean;
  onSignedIn: (me: StaffMeAnswer) => void;
}): ReactNode {
  const { asker } = useOpenPage();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [mistakes, setMistakes] = useState<Mistakes>({});
  const [problem, setProblem] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);
  const [checks, setChecks] = useState(0);
  const form = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (checks > 0) form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [checks]);

  const signIn = async (): Promise<void> => {
    if (isSending) return;
    const found: Mistakes = {
      ...(username.trim() === '' ? { username: 'Enter your username' } : {}),
      ...(password === '' ? { password: 'Enter your password' } : {}),
    };
    setMistakes(found);
    setProblem(null);
    if (Object.keys(found).length > 0) {
      setChecks((count) => count + 1);
      return;
    }
    setIsSending(true);
    const outcome = await asker.ask('/api/staff/sign-in', {
      body: { username: username.trim(), password },
      shape: staffMeShape,
    });
    setIsSending(false);
    if (outcome.kind === 'answer') {
      onSignedIn(outcome.answer);
      return;
    }
    if (outcome.kind !== 'refused') {
      setProblem('We could not sign you in. Check your connection and try again.');
      return;
    }
    if (hasCode(outcome, 'TOO_MANY_TRIES')) {
      const { tryAgainAt } = outcome;
      setProblem(
        tryAgainAt === undefined
          ? REFUSAL_MESSAGES.TOO_MANY_TRIES
          : `Too many tries. Try again at ${showTime(new Date(tryAgainAt), asker.now())}`,
      );
    } else if (hasCode(outcome, 'NOT_ALLOWED')) {
      setProblem('That username or password is not right');
      setPassword('');
    }
  };

  return (
    <div className="stack loose">
      <PageHeading>Staff sign-in</PageHeading>
      {hasEnded ? (
        <Notice loud testId="sign-in-ended">
          <p>Your sign-in has ended. Sign in again</p>
        </Notice>
      ) : null}
      <form
        ref={form}
        className="stack"
        noValidate
        aria-label="Sign in"
        onSubmit={(event) => {
          event.preventDefault();
          void signIn();
        }}
      >
        <TextField
          label="Username"
          name="username"
          autoComplete="username"
          value={username}
          mistake={mistakes.username}
          off={isSending}
          onType={setUsername}
        />
        <PasswordField
          label="Password"
          name="password"
          value={password}
          mistake={mistakes.password}
          off={isSending}
          onType={setPassword}
        />
        {problem === null ? null : (
          <Notice kind="problem" loud testId="sign-in-problem">
            <p>{problem}</p>
          </Notice>
        )}
        <Button testId="sign-in-button" main across submits off={isSending}>
          {isSending ? 'Signing in' : 'Sign in'}
        </Button>
      </form>
    </div>
  );
}
