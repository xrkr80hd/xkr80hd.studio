import { Luckiest_Guy } from 'next/font/google';
import MerryExperience from '../../components/MerryExperience';
import { MERRY } from '../../lib/merry-chrih-muss';

const silly = Luckiest_Guy({ subsets: ['latin'], weight: '400', variable: '--font-silly', display: 'swap' });

export const dynamic = 'force-dynamic';

export default function MerryChrihMussPage() {
  return <MerryExperience fontClass={silly.variable} {...MERRY} />;
}
