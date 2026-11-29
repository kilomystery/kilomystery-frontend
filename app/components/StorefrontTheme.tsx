'use client';

import { usePathname } from 'next/navigation';
import { ExperienceProvider } from './experiences/ExperienceProvider';
import styles from './experiences/experience.module.css';

// Scope the public storefront design away from the operational Poporama tools.
export default function StorefrontTheme({ children, className, lang, experiencePreview = false }: { children: React.ReactNode; className: string; lang: string; experiencePreview?: boolean }) {
  const pathname = usePathname() || `/${lang}`;
  const section = pathname.split('/')[2] || 'home';
  const internal = section.startsWith('poporama') || section === 'labels';
  const enabled = experiencePreview && !internal;
  return <div className={`${className}${internal ? '' : ' km-storefront'}${enabled ? ` ${styles.shell}` : ''}`} data-experience={enabled ? "v2" : undefined} data-lang-layout="1" data-lang={lang} data-storefront-page={section}><ExperienceProvider enabled={enabled}>{children}</ExperienceProvider></div>;
}
