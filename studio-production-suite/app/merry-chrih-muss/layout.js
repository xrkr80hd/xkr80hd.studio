import PageSwitchGate from '../../components/PageSwitchGate';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Merry Chrih-Muss | XRKR80HD',
  description: 'Play and download Merry Chrih-Muss, a very silly Christmas track from XRKR80HD.',
  // Share picture: swap public/assets/merry-chrih-muss/og-share-xrkr.jpg for Trav's own silly picture (1200x630).
  openGraph: { title: 'Merry Chrih-Muss from XRKR80HD', description: 'A free, very silly Christmas track. Press play, then take it home.', url: 'https://xrkr80hd.studio/merry-chrih-muss', type: 'website', images: [{ url: 'https://xrkr80hd.studio/assets/merry-chrih-muss/og-share-xrkr.jpg', width: 1200, height: 630, alt: 'XRKR80HD singing under a spotlight next to his light-up kart, with the Merry Chrihmusssss title' }] },
  twitter: { card: 'summary_large_image', title: 'Merry Chrih-Muss from XRKR80HD', description: 'A free, very silly Christmas track. Press play, then take it home.', images: ['https://xrkr80hd.studio/assets/merry-chrih-muss/og-share-xrkr.jpg'] },
};

export default function PageLayout({ children }) {
  // Vercel preview builds skip the On/Off switch so the page can be reviewed before it goes live.
  if (process.env.VERCEL_ENV === 'preview') return children;
  return <PageSwitchGate pageKey="merry-chrih-muss">{children}</PageSwitchGate>;
}
