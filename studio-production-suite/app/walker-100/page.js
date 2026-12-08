import { Arimo } from 'next/font/google';
import { cookies } from 'next/headers';
import Walker100Survey from '../../components/Walker100Survey';
import { checkPageEnabled } from '../../lib/page-visibility';
import { ADMIN_SESSION_COOKIE, isAdminSessionValid } from '../../lib/admin-auth';
import { gateReady, readSession, readSettings, validQrKey, WALKER100_COOKIE } from '../../lib/walker100';

const arimo = Arimo({ subsets: ['latin'], weight: ['400', '700'], style: ['normal', 'italic'], display: 'swap' });

export const dynamic = 'force-dynamic';

export default async function Walker100Page({ searchParams }) {
  const { adminPreview } = await checkPageEnabled('walker-100');
  const session = readSession(cookies().get(WALKER100_COOKIE)?.value || '');
  const k = typeof searchParams?.k === 'string' ? searchParams.k : '';
  const qrOk = validQrKey(k);
  const admin = isAdminSessionValid(cookies().get(ADMIN_SESSION_COOKIE)?.value || '');
  const showResults = admin && searchParams?.view === 'results';
  const { defaultCommission } = await readSettings();
  return (
    <Walker100Survey
      fontClass={arimo.className}
      offPreview={adminPreview}
      ready={gateReady()}
      session={session ? { email: session.email, name: session.name, expiresAt: session.expiresAt } : null}
      qrKey={qrOk ? k : ''}
      startOnResults={showResults}
      defaultCommission={defaultCommission}
    />
  );
}
