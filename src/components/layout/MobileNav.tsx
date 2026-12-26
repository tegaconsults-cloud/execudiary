'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  CalendarDays,
  Users2,
  Bell,
  User,
} from 'lucide-react';
import { cn } from '@/lib/utils';

const tabs = [
  { label: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
  { label: 'Diary', href: '/diary', icon: CalendarDays },
  { label: 'Meetings', href: '/meetings', icon: Users2 },
  { label: 'Notifications', href: '/notifications', icon: Bell },
  { label: 'Profile', href: '/profile', icon: User },
];

export default function MobileNav() {
  const pathname = usePathname();

  return (
    <nav className="fixed bottom-0 left-0 right-0 h-16 bg-surface border-t border-border flex items-stretch z-30 lg:hidden">
      {tabs.map((tab) => {
        const Icon = tab.icon;
        const active =
          pathname === tab.href || pathname.startsWith(tab.href + '/');
        return (
          <Link
            key={tab.href}
            href={tab.href}
            className={cn(
              'flex-1 flex flex-col items-center justify-center gap-0.5 text-[10px] transition',
              active ? 'text-primary' : 'text-textMuted hover:text-primary'
            )}
          >
            <Icon
              className={cn(
                'h-5 w-5',
                active && 'stroke-[2.5px]'
              )}
            />
            <span className={cn('font-medium', active && 'font-semibold')}>
              {tab.label}
            </span>
          </Link>
        );
      })}
    </nav>
  );
}
