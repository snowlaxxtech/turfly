import type { Metadata } from 'next';
import { InteractiveOwnerConsoleDemo } from '@/components/demo/InteractiveOwnerConsoleDemo';

export const metadata: Metadata = {
  title: 'Interactive Owner Console Demo | BookTurfly',
  description:
    'Try the live mobile-first BookTurfly turf owner console: add 2-tap walk-ins, edit day/time price grids, approve shift cash handovers, and test monsoon rain credits with zero signup.',
  robots: { index: false, follow: false },
};

export default function DemoOwnerConsolePage() {
  return <InteractiveOwnerConsoleDemo />;
}
