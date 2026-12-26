'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';

const ROLE_DASHBOARD_MAP: Record<string, string> = {
  governor: '/dashboard/governor',
  deputy_governor: '/dashboard/governor',
  ssg: '/dashboard/ssg',
  secretary_to_state_government: '/dashboard/ssg',
  cabinet_secretary: '/dashboard/secretariat',
  diary_officer: '/dashboard/diary-officer',
  commissioner: '/dashboard/commissioner',
  system_administrator: '/dashboard/admin',
};

export default function DashboardRedirectPage() {
  const router = useRouter();
  const { user } = useAuth();

  useEffect(() => {
    const roleCode = user?.roles?.[0]?.code?.toLowerCase();
    const target =
      (roleCode && ROLE_DASHBOARD_MAP[roleCode]) ?? '/dashboard/secretariat';
    router.replace(target);
  }, [user, router]);

  return (
    <div className="flex items-center justify-center h-64">
      <div className="animate-pulse text-textMuted text-sm">
        Loading your dashboard…
      </div>
    </div>
  );
}
