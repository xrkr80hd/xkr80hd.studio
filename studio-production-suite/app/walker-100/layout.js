import PageSwitchGate from '../../components/PageSwitchGate';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Walker 100 | Is business better because of you?',
  description: 'Walker 100 sales meeting survey and class results.',
};

export default function PageLayout({ children }) {
  return <PageSwitchGate pageKey="walker-100">{children}</PageSwitchGate>;
}
