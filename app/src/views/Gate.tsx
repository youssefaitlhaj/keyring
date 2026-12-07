import type { ReactNode } from 'react';
import { useStore } from '../data/Store';
import SignIn from './SignIn';
import { Mark } from '../ui/Shell';

const Notice = ({ title, children }: { title: string; children?: ReactNode }) => (
  <div className="auth"><div className="card"><div className="brand"><Mark />Keyring</div><h1>{title}</h1>{children}</div></div>
);

/** Shows sign-in, the joining states, or the app once this person's access is known. */
export function Gate({ children }: { children: ReactNode }) {
  const { phase, error, signOut, user } = useStore();
  if (phase === 'loading') return <p className="empty">Loading</p>;
  if (phase === 'signedOut') return <SignIn />;
  if (phase === 'joining' || phase === 'settingUp') return <Notice title="Setting up your access"><p className="sec">This takes a few seconds</p></Notice>;
  if (phase === 'noInvite')
    return (
      <Notice title="You are not in this workspace yet">
        <p className="sec">{error || 'Ask the owner to invite you'}</p>
        <p className="sec">Signed in as {user?.email}</p>
        <button className="btn" onClick={signOut}>Sign out</button>
      </Notice>
    );
  return <>{children}</>;
}
