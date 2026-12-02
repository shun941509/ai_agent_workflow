import type {Metadata} from 'next';
import { ThemeBootstrap } from '../ui/theme-preference';
import '@astryxdesign/core/reset.css';
import '@astryxdesign/core/astryx.css';
import '@astryxdesign/theme-neutral/theme.css';
import './studio-theme.css';
import './studio-astryx-theme.css';
import './studio.css';
export const metadata: Metadata = {
  title: 'Workflow Studio · AI Agent 작업실',
  description: '블록으로 직접 설계하고 시험하는 나만의 AI Agent 작업실',
  icons: { icon: '/studio-icon.svg' },
  other: { 'page-type': 'software', 'site-kind': 'software' },
};
export default function Layout({children}:{children:React.ReactNode}) {
  return (
    <html lang="ko" data-type="software" suppressHydrationWarning>
      <head><ThemeBootstrap /></head>
      <body data-astryx-theme="neutral">{children}</body>
    </html>
  );
}
