import React from 'react';
import {
  MessageSquareText,
  BookOpenCheck,
  UtensilsCrossed,
  Image as ImageIcon,
  BarChart3,
  HeartHandshake,
  Trophy,
  UserCheck,
  ShieldAlert,
  HardDrive,
} from 'lucide-react';

export type TabKey =
  | 'chat'
  | 'register'
  | 'offline-packs'
  | 'feeding'
  | 'media'
  | 'dashboard'
  | 'achievements'
  | 'monetization'
  | 'drive'
  | 'founder-admin';

interface NavigationProps {
  activeTab: TabKey;
  setActiveTab: (tab: TabKey) => void;
  downloadedCount: number;
  unlockedBadgesCount?: number;
  studentName?: string;
  isFounder?: boolean;
  founderAlertCount?: number;
}

export const Navigation: React.FC<NavigationProps> = ({
  activeTab,
  setActiveTab,
  downloadedCount,
  unlockedBadgesCount = 0,
  studentName,
  isFounder = false,
  founderAlertCount = 0,
}) => {
  const firstName = studentName ? studentName.trim().split(/\s+/)[0] : '';
  const tabs = [
    {
      id: 'chat' as TabKey,
      label: 'Chat Sir Lax',
      icon: MessageSquareText,
      badge: 'AI + Voice',
      badgeColor: 'bg-emerald-500 text-white',
    },
    {
      id: 'register' as TabKey,
      label: firstName ? 'My Profile' : 'Register / Memory',
      icon: UserCheck,
      badge: firstName || 'Save Memory',
      badgeColor: firstName ? 'bg-emerald-600 text-white' : 'bg-violet-600 text-white',
    },
    {
      id: 'achievements' as TabKey,
      label: 'Achievements',
      icon: Trophy,
      badge: `${unlockedBadgesCount} Badges`,
      badgeColor: 'bg-amber-600 text-white',
    },
    {
      id: 'offline-packs' as TabKey,
      label: 'Study Packs & DIY',
      icon: BookOpenCheck,
      badge: `${downloadedCount} Ready`,
      badgeColor: 'bg-sky-500 text-white',
    },
    {
      id: 'feeding' as TabKey,
      label: 'Community Outreach',
      icon: UtensilsCrossed,
      badge: 'Social Service',
      badgeColor: 'bg-rose-500 text-white',
    },
    {
      id: 'media' as TabKey,
      label: 'Videos & Pictures',
      icon: ImageIcon,
      badge: '20s AI Video',
      badgeColor: 'bg-amber-500 text-white',
    },
    {
      id: 'dashboard' as TabKey,
      label: 'Community Impact',
      icon: BarChart3,
      badge: 'Progress',
      badgeColor: 'bg-indigo-500 text-white',
    },
    {
      id: 'monetization' as TabKey,
      label: 'Free Access & Ads',
      icon: HeartHandshake,
      badge: 'Non-Profit',
      badgeColor: 'bg-emerald-600 text-white',
    },
    {
      id: 'drive' as TabKey,
      label: 'Google Drive',
      icon: HardDrive,
      badge: 'Sync & Backup',
      badgeColor: 'bg-sky-600 text-white',
    },
    ...(isFounder
      ? [
          {
            id: 'founder-admin' as TabKey,
            label: 'Founder Alerts',
            icon: ShieldAlert,
            badge: founderAlertCount > 0 ? `${founderAlertCount} Urgent` : 'Inbox',
            badgeColor: founderAlertCount > 0 ? 'bg-rose-600 text-white' : 'bg-stone-800 text-white',
          },
        ]
      : []),
  ];

  return (
    <nav className="bg-white border-b border-amber-200 sticky top-0 md:top-[96px] z-20 shadow-xs [@media(max-height:480px)]:static">
      <div className="max-w-7xl mx-auto px-2 sm:px-4">
        <div className="flex items-center space-x-1 sm:space-x-2 overflow-x-auto py-1.5 sm:py-2 no-scrollbar">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 px-3 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap transition cursor-pointer ${
                  isActive
                    ? 'bg-amber-500 text-white shadow-sm ring-2 ring-amber-300'
                    : 'text-stone-600 hover:text-amber-700 hover:bg-amber-50'
                }`}
              >
                <Icon size={17} className={isActive ? 'text-white' : 'text-amber-600'} />
                <span>{tab.label}</span>
                <span
                  className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${
                    isActive ? 'bg-white/25 text-white' : tab.badgeColor
                  }`}
                >
                  {tab.badge}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </nav>
  );
};
