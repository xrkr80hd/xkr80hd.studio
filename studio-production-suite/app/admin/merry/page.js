import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import styles from '../gleaux/admin-gleaux.module.css';
import { ADMIN_SESSION_COOKIE, ADMIN_SESSION_USER_COOKIE, isAdminSessionValid, isOwnerUsername } from '../../../lib/admin-auth';
import { getMerryStats, merrySetupSql } from '../../../lib/merry-stats';
export const metadata = { title: 'Merry Chrih-Muss Admin | xrkr80hd Studio' };
export const dynamic = 'force-dynamic';

const ROWS = [
  ['download', 'Downloads', 'Taps on the Download here button.'],
  ['play', 'Track plays', 'Each time someone starts the track on the radio. Pause and resume do not add a play.'],
  ['video_play', 'Video plays', 'Each time someone starts the music video.'],
  ['visit', 'Page visits', 'Each time the page is opened.'],
];

export default async function AdminMerryPage() {
  const jar = cookies();
  if (!isAdminSessionValid(jar.get(ADMIN_SESSION_COOKIE)?.value) || !isOwnerUsername(jar.get(ADMIN_SESSION_USER_COOKIE)?.value)) redirect('/admin/login');
  const stats = await getMerryStats();
  return <div className={styles.panel}>
    <header><span className={styles.tag}>OWNER CONTROLS / MERRY CHRIH-MUSS</span><h1>Merry Chrih-Muss</h1><p>How many people visit, play and download the track. Refresh to see the latest.</p><Link href="/merry-chrih-muss" target="_blank">View the page ↗</Link></header>
    {stats.ready ? <>
      {ROWS.map(([key, label, note]) => <div key={key} className={styles.stats}><strong>{stats.totals[key].toLocaleString()}</strong><span>{label}<br /><small>{stats.today[key].toLocaleString()} today (Central time). {note}</small></span></div>)}
      <section className={styles.settings}><h2>Where visits came from</h2>
        {stats.sources.length ? <ul>{stats.sources.map(([name, n]) => <li key={name}><strong>{n.toLocaleString()}</strong> {name}</li>)}</ul> : <p>No visits yet.</p>}
        <p><small>Tip: add ?ref=name to a link you share (for example ?ref=facebook-post) and it shows here under that name.</small></p>
      </section>
    </> : <section className={styles.settings}><h2>Counters need one setup step</h2><p>{stats.reason === 'storage' ? 'The site database could not be reached. Refresh in a moment.' : 'Run this once in the Supabase SQL editor for the site database, then refresh this page.'}</p>{stats.reason !== 'storage' && <pre style={{ whiteSpace: 'pre-wrap', fontSize: 12 }}>{merrySetupSql()}</pre>}</section>}
  </div>;
}
