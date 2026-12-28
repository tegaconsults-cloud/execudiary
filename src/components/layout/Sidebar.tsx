'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  CalendarDays,
  Users2,
  Mic,
  Brain,
  FileText,
  Stamp,
  CheckSquare,
  FolderOpen,
  Bell,
  BarChart3,
  Settings,
  ChevronLeft,
  ChevronRight,
  LogOut,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAuth } from '@/contexts/AuthContext';

interface NavItem {
  label: string;
  href?: string;
  icon: React.ElementType;
  permission?: string;
  children?: { label: string; href: string }[];
}

const navItems: NavItem[] = [
  { label: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
  { label: 'Diary', href: '/diary', icon: CalendarDays },
  {
    label: 'Meetings',
    icon: Users2,
    children: [
      { label: 'All meetings', href: '/meetings' },
      { label: 'New meeting', href: '/meetings/new' },
    ],
  },
  { label: 'Recordings', href: '/recordings', icon: Mic },
  { label: 'Approvals', href: '/approvals', icon: Stamp, permission: 'minutes.review' },
  { label: 'Intelligence', href: '/intelligence', icon: Brain },
  { label: 'Minutes', href: '/minutes', icon: FileText },
  { label: 'Resolutions', href: '/resolutions', icon: Stamp },
  { label: 'Actions', href: '/actions', icon: CheckSquare },
  { label: 'Documents', href: '/documents', icon: FolderOpen },
  { label: 'Notifications', href: '/notifications', icon: Bell },
  { label: 'Briefing', href: '/briefing', icon: FileText },
  { label: 'Assistant', href: '/assistant', icon: Brain },
  { label: 'Analytics', href: '/analytics', icon: BarChart3 },
  { label: 'Reports', href: '/reports/ministry', icon: BarChart3 },
  {
    label: 'Administration',
    icon: Settings,
    permission: 'admin.access',
    children: [
      { label: 'Overview', href: '/admin' },
      { label: 'User management', href: '/admin/users' },
      { label: 'Roles & permissions', href: '/admin/roles' },
      { label: 'Audit logs', href: '/admin/audit' },
      { label: 'System settings', href: '/admin/settings' },
    ],
  },
];

interface SidebarProps {
  permissions?: string[];
}

export default function Sidebar({ permissions = [] }: SidebarProps) {
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const [collapsed, setCollapsed] = useState(false);
  const [openGroups, setOpenGroups] = useState<string[]>(['Meetings']);

  const toggleGroup = (label: string) => {
    setOpenGroups((prev) =>
      prev.includes(label) ? prev.filter((l) => l !== label) : [...prev, label]
    );
  };

  const visibleItems = navItems.filter(
    (item) => !item.permission || permissions.includes(item.permission)
  );

  const isActive = (href?: string) => {
    if (!href) return false;
    return pathname === href || pathname.startsWith(href + '/');
  };

  return (
    <aside
      className={cn(
        'flex flex-col bg-primary text-white h-full transition-all duration-300',
        collapsed ? 'w-16' : 'w-64'
      )}
    >
      {/* Logo */}
      <div className="flex items-center justify-between px-4 py-5 border-b border-white/10">
        {!collapsed && (
          <span className="text-lg font-bold tracking-tight text-accent">
            EXECUDIARY
          </span>
        )}
        <button
          onClick={() => setCollapsed(!collapsed)}
          className="p-1.5 rounded-lg text-white/60 hover:text-white hover:bg-white/10 transition"
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? (
            <ChevronRight className="h-4 w-4" />
          ) : (
            <ChevronLeft className="h-4 w-4" />
          )}
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto py-4 space-y-0.5 px-2">
        {visibleItems.map((item) => {
          const Icon = item.icon;

          if (item.children) {
            const groupOpen = openGroups.includes(item.label);
            const anyChildActive = item.children.some((c) => isActive(c.href));

            return (
              <div key={item.label}>
                <button
                  onClick={() => !collapsed && toggleGroup(item.label)}
                  title={collapsed ? item.label : undefined}
                  className={cn(
                    'w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition',
                    anyChildActive
                      ? 'text-accent bg-white/10'
                      : 'text-white/70 hover:text-white hover:bg-white/10',
                    collapsed && 'justify-center'
                  )}
                >
                  <Icon className="h-5 w-5 flex-shrink-0" />
                  {!collapsed && (
                    <>
                      <span className="flex-1 text-left">{item.label}</span>
                      {groupOpen ? (
                        <ChevronUp className="h-4 w-4" />
                      ) : (
                        <ChevronDown className="h-4 w-4" />
                      )}
                    </>
                  )}
                </button>
                {!collapsed && groupOpen && (
                  <div className="ml-8 mt-0.5 space-y-0.5">
                    {item.children.map((child) => (
                      <Link
                        key={child.href}
                        href={child.href}
                        className={cn(
                          'block px-3 py-1.5 rounded-lg text-sm transition',
                          isActive(child.href)
                            ? 'text-accent bg-white/10 font-medium'
                            : 'text-white/60 hover:text-white hover:bg-white/10'
                        )}
                      >
                        {child.label}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            );
          }

          return (
            <Link
              key={item.label}
              href={item.href!}
              title={collapsed ? item.label : undefined}
              className={cn(
                'flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition',
                isActive(item.href)
                  ? 'text-accent bg-white/10'
                  : 'text-white/70 hover:text-white hover:bg-white/10',
                collapsed && 'justify-center'
              )}
            >
              <Icon className="h-5 w-5 flex-shrink-0" />
              {!collapsed && <span>{item.label}</span>}
            </Link>
          );
        })}
      </nav>

      {/* User area */}
      <div className="border-t border-white/10 px-3 py-4">
        {!collapsed ? (
          <div className="flex items-center gap-3">
            <div className="h-8 w-8 rounded-full bg-accent/20 flex items-center justify-center flex-shrink-0">
              <span className="text-accent text-xs font-bold">
                {user?.firstName?.[0] ?? 'U'}
                {user?.lastName?.[0] ?? ''}
              </span>
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-white truncate">
                {user ? `${user.firstName} ${user.lastName}` : 'User'}
              </p>
              <p className="text-xs text-accent truncate">
                {user?.roles?.[0]?.name ?? 'Staff'}
              </p>
            </div>
            <button
              onClick={logout}
              title="Logout"
              className="p-1.5 rounded-lg text-white/60 hover:text-white hover:bg-white/10 transition"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <button
            onClick={logout}
            title="Logout"
            className="w-full flex justify-center p-2 rounded-lg text-white/60 hover:text-white hover:bg-white/10 transition"
          >
            <LogOut className="h-5 w-5" />
          </button>
        )}
      </div>
    </aside>
  );
}
