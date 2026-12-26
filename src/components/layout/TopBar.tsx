'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Bell, Menu, ChevronDown, User, Settings, LogOut } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { cn } from '@/lib/utils';

interface TopBarProps {
  organizationName?: string;
  pageTitle?: string;
  unreadCount?: number;
  onMenuClick?: () => void;
}

export default function TopBar({
  organizationName = 'EXECUDIARY',
  pageTitle,
  unreadCount = 0,
  onMenuClick,
}: TopBarProps) {
  const { user, logout } = useAuth();
  const [dropdownOpen, setDropdownOpen] = useState(false);

  return (
    <header className="h-16 bg-surface border-b border-border flex items-center px-4 gap-4 relative z-20">
      {/* Mobile hamburger */}
      {onMenuClick && (
        <button
          onClick={onMenuClick}
          className="lg:hidden p-2 rounded-lg text-textMuted hover:text-primary hover:bg-background transition"
          aria-label="Open menu"
        >
          <Menu className="h-5 w-5" />
        </button>
      )}

      {/* Organization name */}
      <div className="flex-1 min-w-0">
        <span className="text-sm font-semibold text-primary truncate">
          {organizationName}
        </span>
        {pageTitle && (
          <span className="hidden sm:inline text-textMuted text-sm ml-2 before:content-['/'] before:mx-2 before:text-border">
            {pageTitle}
          </span>
        )}
      </div>

      {/* Right: notifications + user */}
      <div className="flex items-center gap-2">
        {/* Notification bell */}
        <Link
          href="/notifications"
          className="relative p-2 rounded-lg text-textMuted hover:text-primary hover:bg-background transition"
          aria-label="Notifications"
        >
          <Bell className="h-5 w-5" />
          {unreadCount > 0 && (
            <span className="absolute top-1 right-1 h-4 w-4 rounded-full bg-danger text-white text-[10px] font-bold flex items-center justify-center">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </Link>

        {/* User dropdown */}
        <div className="relative">
          <button
            onClick={() => setDropdownOpen(!dropdownOpen)}
            className="flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-background transition"
          >
            <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center">
              <span className="text-primary text-xs font-bold">
                {user?.firstName?.[0] ?? 'U'}
                {user?.lastName?.[0] ?? ''}
              </span>
            </div>
            <div className="hidden sm:flex flex-col text-left">
              <span className="text-sm font-medium text-primary leading-tight">
                {user ? `${user.firstName} ${user.lastName}` : 'User'}
              </span>
              <span className="text-xs text-textMuted leading-tight">
                {user?.roles?.[0]?.name ?? 'Staff'}
              </span>
            </div>
            <ChevronDown
              className={cn(
                'h-4 w-4 text-textMuted transition-transform',
                dropdownOpen && 'rotate-180'
              )}
            />
          </button>

          {dropdownOpen && (
            <>
              {/* Backdrop */}
              <div
                className="fixed inset-0 z-10"
                onClick={() => setDropdownOpen(false)}
              />
              {/* Dropdown */}
              <div className="absolute right-0 mt-1 w-48 bg-surface rounded-xl shadow-lg border border-border py-1 z-20">
                <Link
                  href="/profile"
                  onClick={() => setDropdownOpen(false)}
                  className="flex items-center gap-3 px-4 py-2.5 text-sm text-primary hover:bg-background transition"
                >
                  <User className="h-4 w-4 text-textMuted" />
                  Profile
                </Link>
                <Link
                  href="/settings"
                  onClick={() => setDropdownOpen(false)}
                  className="flex items-center gap-3 px-4 py-2.5 text-sm text-primary hover:bg-background transition"
                >
                  <Settings className="h-4 w-4 text-textMuted" />
                  Settings
                </Link>
                <hr className="my-1 border-border" />
                <button
                  onClick={() => {
                    setDropdownOpen(false);
                    logout();
                  }}
                  className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-danger hover:bg-red-50 transition"
                >
                  <LogOut className="h-4 w-4" />
                  Sign out
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
