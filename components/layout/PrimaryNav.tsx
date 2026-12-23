'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { PRIMARY_NAV, isActive } from './nav';

export function PrimaryNav({ variant }: { variant: 'top' | 'bottom' }) {
  const pathname = usePathname();
  return (
    <nav className={`${variant}-nav no-print`} aria-label="Menu utama">
      {PRIMARY_NAV.map(({ href, label, icon: Icon }) => (
        <Link key={href} href={href} aria-current={isActive(pathname, href) ? 'page' : undefined}>
          <Icon size={variant === 'bottom' ? 22 : 18} aria-hidden />
          {label}
        </Link>
      ))}
    </nav>
  );
}
