import PageSwitchGate from '../../components/PageSwitchGate';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Merry Chrih-Muss | XRKR80HD',
  description: 'Play and download Merry Chrih-Muss, a very silly Christmas track from XRKR80HD.',
  openGraph: { title: 'Merry Chrih-Muss — XRKR80HD', description: 'A free, very silly Christmas track. Press play, then take it home.', url: 'https://xrkr80hd.studio/merry-chrih-muss', type: 'website' },
};

export default function PageLayout({ children }) {
  // Vercel preview builds skip the On/Off switch so the page can be reviewed before it goes live.
  if (process.env.VERCEL_ENV === 'preview') return children;
  return <PageSwitchGate pageKey="merry-chrih-muss">{children}</PageSwitchGate>;
}
