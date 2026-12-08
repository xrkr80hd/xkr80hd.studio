import { Arimo } from 'next/font/google';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import QRCode from 'qrcode';
import { ADMIN_SESSION_COOKIE, ADMIN_SESSION_USER_COOKIE, isAdminSessionValid, isOwnerUsername } from '../../../lib/admin-auth';
import { getPageVisibility } from '../../../lib/page-visibility';
import Walker100AdminTools from '../../../components/Walker100AdminTools';
import s from '../../walker-100/walker100.module.css';

const arimo = Arimo({ subsets: ['latin'], weight: ['400', '700'], display: 'swap' });

export const metadata = { title: 'Walker 100 QR | xrkr80hd Studio', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

// Presenter screen: the big QR code to put up in class. Owner only, because
// the QR carries the key that lets people in.
export default async function AdminWalker100Page() {
  const jar = cookies();
  if (!isAdminSessionValid(jar.get(ADMIN_SESSION_COOKIE)?.value) || !isOwnerUsername(jar.get(ADMIN_SESSION_USER_COOKIE)?.value)) redirect('/admin/login?next=/admin/walker-100');
  const key = process.env.WALKER100_QR_KEY || '';
  const host = headers().get('host') || 'xrkr80hd.studio';
  const origin = process.env.PROGRESS_SITE_URL ? process.env.PROGRESS_SITE_URL.replace(/\/$/, '') : `https://${host}`;
  const url = `${origin}/walker-100?k=${encodeURIComponent(key)}`;
  const svg = key ? await QRCode.toString(url, { type: 'svg', errorCorrectionLevel: 'M', margin: 2, color: { dark: '#000000', light: '#ffffff' } }) : '';
  const { enabled } = await getPageVisibility();
  const on = enabled['walker-100'] !== false;
  return (
    <div className={`${s.root} ${arimo.className}`}>
      <div className={s.wrap}>
        <div className={s.top}><span className={s.tag}>WALKER 100</span><span className={s.rule} /><a className={s.link} href="/admin">Admin</a></div>
        {!on ? <p className={s.off}>The survey page is OFF, so this code won&apos;t let anyone in yet. <a href="/admin?open=pages#page-switches">Turn it on</a></p> : null}
        <div className={s.main}>
          <div className={s.qrStage}>
            {svg ? <div className={s.qr} dangerouslySetInnerHTML={{ __html: svg }} /> : <p>The QR key is not set up yet.</p>}
            <div>
              <p className={s.big}>SCAN TO JOIN</p>
              <div className={s.bar} />
              <p className={s.lab}>CLASS SURVEY | IS BUSINESS BETTER BECAUSE OF YOU?</p>
              <p className={s.note}>Phone camera, enter your name and email, done. You stay in for 3 hours.</p>
              <div className={s.row}>
                <a className={s.btn} href="/walker-100?view=results">Show class results</a>
                {key ? <a className={`${s.btn} ${s.ghost}`} href={url}>Open the survey here</a> : null}
                {svg ? <a className={`${s.btn} ${s.ghost}`} href={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`} download="walker-100-qr.svg">Download QR</a> : null}
              </div>
            </div>
          </div>
          <details className={s.more}>
            <summary>Commission default and June check-in</summary>
            <Walker100AdminTools />
          </details>
        </div>
        <div className={s.foot}><span>SALES MEETING HANDOUT</span><span>QR</span></div>
      </div>
    </div>
  );
}
