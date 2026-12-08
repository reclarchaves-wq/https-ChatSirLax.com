/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { Header } from './components/Header';
import { Navigation, TabKey } from './components/Navigation';
import { ChatTab } from './components/ChatTab';
import { RegisterTab } from './components/RegisterTab';
import { OfflinePacksTab } from './components/OfflinePacksTab';
import { FeedingTab } from './components/FeedingTab';
import { MediaGalleryTab } from './components/MediaGalleryTab';
import { DashboardTab } from './components/DashboardTab';
import { AdUnitsTab } from './components/AdUnitsTab';
import { Achievements } from './components/Achievements';
import { RewardedAdModal } from './components/RewardedAdModal';
import { InstallModal } from './components/InstallModal';
import { LegalGovernanceModal, GovernanceDocTab } from './components/LegalGovernanceModal';
import { BottomBannerAd } from './components/BottomBannerAd';
import { DancingDonationBox } from './components/DancingDonationBox';
import { Footer } from './components/Footer';
import { INITIAL_COMMUNITY_STATS, INITIAL_OFFLINE_PACKS } from './data/mockData';
import {
  ChatMessage,
  CommunityStats,
  LanguageMode,
  OfflineStudyPack,
  StudentProfile,
  StudyStreakState,
  UserActivityStats,
} from './types';
import { auth } from './firebase';
import {
  subscribeStudentMessages,
  subscribeStudentProfile,
} from './services/studentProfileService';
import { checkServerHealth, getApiBaseUrl } from './services/chatService';
import { showNativeBannerAd, showNativeRewardedAd } from './services/admobService';
import { syncAdSenseAccount } from './services/adsenseService';
import { pingLiveUsage } from './services/usageService';
import {
  getPlayStoreCleanMode,
  setPlayStoreCleanMode as persistPlayStoreCleanMode,
  STORE_MODE_EVENT,
} from './services/storeComplianceService';
import { SpeechService } from './services/speechService';
import {
  createInitialStreakState,
  recordProblemSolvedToday,
  simulateNextConsecutiveDay,
  syncStreakOnOpen,
} from './utils/streakUtils';
import confetti from 'canvas-confetti';

const VALID_TABS: TabKey[] = [
  'chat',
  'register',
  'offline-packs',
  'feeding',
  'media',
  'dashboard',
  'achievements',
  'monetization',
];

export default function App() {
  const [activeTab, setActiveTab] = useState<TabKey>(() => {
    if (typeof window !== 'undefined') {
      const tabParam = new URLSearchParams(window.location.search).get('tab') as TabKey | null;
      if (tabParam && VALID_TABS.includes(tabParam)) {
        return tabParam;
      }
    }
    return 'chat';
  });
  const [isOffline, setIsOffline] = useState<boolean>(() => {
    return typeof navigator !== 'undefined' ? !navigator.onLine : false;
  });
  const [geminiReady, setGeminiReady] = useState<boolean>(true);
  const [language, setLanguage] = useState<LanguageMode>('simple-english');
  const [fontSize, setFontSize] = useState<'normal' | 'large' | 'huge'>('normal');
  const [playStoreCleanMode, setPlayStoreCleanModeState] = useState<boolean>(() =>
    getPlayStoreCleanMode()
  );

  useEffect(() => {
    const syncCleanMode = () => setPlayStoreCleanModeState(getPlayStoreCleanMode());
    window.addEventListener(STORE_MODE_EVENT, syncCleanMode);
    return () => window.removeEventListener(STORE_MODE_EVENT, syncCleanMode);
  }, []);

  // Firebase Student Auth & Memory state
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const [studentProfile, setStudentProfile] = useState<StudentProfile | null>(null);
  const [savedMessages, setSavedMessages] = useState<ChatMessage[]>([]);

  // Stats state
  const [stats, setStats] = useState<CommunityStats>(() => {
    const saved = localStorage.getItem('csl_stats');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (_) {}
    }
    return INITIAL_COMMUNITY_STATS;
  });

  // Offline packs state
  const [packs, setPacks] = useState<OfflineStudyPack[]>(() => {
    const saved = localStorage.getItem('csl_packs');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (_) {}
    }
    return INITIAL_OFFLINE_PACKS;
  });

  // User personal achievement stats
  const [userStats, setUserStats] = useState<UserActivityStats>(() => {
    const saved = localStorage.getItem('csl_user_stats');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (_) {}
    }
    return {
      homeworksSolved: 7, // Seeded at 7 so the student can easily reach the 10 homeworks solved milestone!
      mealsSponsored: 12,
      packsDownloaded: 2,
      voiceListens: 4,
      diyProjectsViewed: 2,
    };
  });

  // Daily Study Streak state (persisted locally for offline & online)
  const [streakState, setStreakState] = useState<StudyStreakState>(() => {
    const saved = localStorage.getItem('csl_study_streak');
    if (saved) {
      try {
        const parsed = JSON.parse(saved) as StudyStreakState;
        const synced = syncStreakOnOpen(parsed);
        localStorage.setItem('csl_study_streak', JSON.stringify(synced));
        return synced;
      } catch (_) {}
    }
    const initial = createInitialStreakState();
    localStorage.setItem('csl_study_streak', JSON.stringify(initial));
    return initial;
  });

  const [streakCelebrationMessage, setStreakCelebrationMessage] = useState<string | null>(null);

  // Calculate unlocked badges count dynamically
  const unlockedBadgesCount = [
    userStats.homeworksSolved >= 1,
    userStats.homeworksSolved >= 5,
    userStats.homeworksSolved >= 10,
    userStats.homeworksSolved >= 25,
    userStats.mealsSponsored >= 1,
    userStats.mealsSponsored >= 10,
    userStats.mealsSponsored >= 50,
    userStats.mealsSponsored >= 100,
    userStats.packsDownloaded >= 1,
    userStats.packsDownloaded >= 3,
    userStats.voiceListens >= 3,
    userStats.diyProjectsViewed >= 1,
    streakState.longestStreak >= 3 || streakState.currentStreak >= 3,
    streakState.longestStreak >= 7 || streakState.currentStreak >= 7,
    streakState.longestStreak >= 14 || streakState.currentStreak >= 14,
  ].filter(Boolean).length;

  // Modals & Every-2-Chats Ad Gate
  const [isInstallModalOpen, setIsInstallModalOpen] = useState(false);
  const [isRewardedAdModalOpen, setIsRewardedAdModalOpen] = useState(false);
  const [rewardedAdPurpose, setRewardedAdPurpose] = useState<'feed' | 'continue-chat'>('feed');
  const [chatsSinceAd, setChatsSinceAd] = useState<number>(() => {
    const raw = Number(localStorage.getItem('csl_chats_since_ad'));
    return Number.isFinite(raw) && raw >= 0 ? raw : 0;
  });
  const chatsSinceAdRef = useRef<number>(chatsSinceAd);
  const [chatAdLocked, setChatAdLocked] = useState<boolean>(() => {
    return localStorage.getItem('csl_chat_ad_locked') === 'true';
  });
  const [governanceTab, setGovernanceTab] = useState<GovernanceDocTab>(() => {
    if (typeof window !== 'undefined') {
      const docParam = new URLSearchParams(window.location.search).get('doc') as GovernanceDocTab | null;
      if (docParam && ['owner', 'privacy', 'donations', 'terms'].includes(docParam)) {
        return docParam;
      }
    }
    return 'owner';
  });
  const [isGovernanceModalOpen, setIsGovernanceModalOpen] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      const docParam = new URLSearchParams(window.location.search).get('doc');
      return !!docParam && ['owner', 'privacy', 'donations', 'terms'].includes(docParam);
    }
    return false;
  });

  const handleOpenGovernance = (tab: GovernanceDocTab) => {
    setGovernanceTab(tab);
    setIsGovernanceModalOpen(true);
  };

  const syncOnlineStatus = useCallback(async () => {
    const browserSaysOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
    if (browserSaysOffline) {
      setIsOffline(true);
      return;
    }
    setIsOffline(false);
    const health = await checkServerHealth(10000, true);
    if (health.online) {
      setIsOffline(false);
      setGeminiReady(health.geminiAwake || health.geminiConfigured || health.openaiConfigured);
      pingLiveUsage().catch(() => {});
    }
  }, []);

  // Activate AdMob native banner (APK) and AdSense web verification/Auto Ads (browser)
  useEffect(() => {
    showNativeBannerAd().catch(() => {});
    syncAdSenseAccount().catch(() => {});

    const handleAdsUpdated = () => {
      syncAdSenseAccount().catch(() => {});
    };
    window.addEventListener('csl-ads-updated', handleAdsUpdated);
    return () => window.removeEventListener('csl-ads-updated', handleAdsUpdated);
  }, []);

  // Firebase Student Auth & Memory Subscriptions
  useEffect(() => {
    const unsubscribeAuth = onAuthStateChanged(auth, (user) => {
      setAuthUser(user);
      setAuthLoading(false);
      if (!user) {
        setStudentProfile(null);
        setSavedMessages([]);
      }
    });
    return () => unsubscribeAuth();
  }, []);

  useEffect(() => {
    if (!authUser) return;
    const unsubProfile = subscribeStudentProfile(
      authUser.uid,
      (profile) => {
        setStudentProfile(profile);
        if (profile?.preferredLanguage) {
          setLanguage(profile.preferredLanguage);
        }
      },
      (err) => console.warn('Student profile listener note:', err.message)
    );

    const unsubMessages = subscribeStudentMessages(
      authUser.uid,
      (msgs) => {
        setSavedMessages(msgs);
      },
      (err) => console.warn('Student messages listener note:', err.message)
    );

    return () => {
      unsubProfile();
      unsubMessages();
    };
  }, [authUser]);

  // Keep online status alert at all times via live heartbeat + browser events
  useEffect(() => {
    syncOnlineStatus();

    const handleOnline = () => {
      setIsOffline(false);
      syncOnlineStatus();
    };
    const handleOffline = () => setIsOffline(true);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    const heartbeatId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        syncOnlineStatus();
      }
    }, 40000);

    const handleDayAndConnectivitySync = () => {
      if (document.visibilityState === 'visible') {
        syncOnlineStatus();
        setStreakState((prev) => {
          const synced = syncStreakOnOpen(prev);
          if (
            synced.currentStreak !== prev.currentStreak ||
            synced.todaySolvedCount !== prev.todaySolvedCount ||
            synced.lastOpenedDate !== prev.lastOpenedDate
          ) {
            localStorage.setItem('csl_study_streak', JSON.stringify(synced));
            return synced;
          }
          return prev;
        });
      }
    };

    window.addEventListener('focus', handleDayAndConnectivitySync);
    window.addEventListener('pageshow', handleDayAndConnectivitySync);
    document.addEventListener('visibilitychange', handleDayAndConnectivitySync);

    return () => {
      window.clearInterval(heartbeatId);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('focus', handleDayAndConnectivitySync);
      window.removeEventListener('pageshow', handleDayAndConnectivitySync);
      document.removeEventListener('visibilitychange', handleDayAndConnectivitySync);
    };
  }, [syncOnlineStatus]);

  // Fetch live stats from server if online
  useEffect(() => {
    if (!isOffline) {
      fetch(`${getApiBaseUrl()}/api/impact`)
        .then((res) => res.json())
        .then((data) => {
          if (data?.stats) {
            setStats(data.stats);
            localStorage.setItem('csl_stats', JSON.stringify(data.stats));
          }
        })
        .catch((err) => console.log('Loaded local stats cache:', err));
    }
  }, [isOffline]);

  // Handle toggling pack download
  const handleToggleDownloadPack = (packId: string) => {
    setPacks((prev) => {
      const next = prev.map((p) => {
        if (p.id === packId) {
          const newState = !p.downloaded;
          if (newState) {
            try {
              confetti({
                particleCount: 50,
                spread: 60,
                origin: { y: 0.8 },
                colors: ['#0284c7', '#38bdf8', '#fbbf24'],
              });
            } catch (_) {}
          }
          return { ...p, downloaded: newState };
        }
        return p;
      });
      localStorage.setItem('csl_packs', JSON.stringify(next));
      return next;
    });

    setStats((prev) => {
      const updated = {
        ...prev,
        offlinePacksDownloaded: prev.offlinePacksDownloaded + 1,
      };
      localStorage.setItem('csl_stats', JSON.stringify(updated));
      return updated;
    });

    setUserStats((prev) => {
      const updated = {
        ...prev,
        packsDownloaded: prev.packsDownloaded + 1,
      };
      localStorage.setItem('csl_user_stats', JSON.stringify(updated));
      return updated;
    });
  };

  // Handle sponsoring meals
  const handleSponsorMeal = (count: number, donorName?: string) => {
    setStats((prev) => {
      const updated = {
        ...prev,
        mealsServed: prev.mealsServed + count,
      };
      localStorage.setItem('csl_stats', JSON.stringify(updated));
      return updated;
    });

    setUserStats((prev) => {
      const nextMeals = prev.mealsSponsored + count;
      const updated = {
        ...prev,
        mealsSponsored: nextMeals,
      };
      localStorage.setItem('csl_user_stats', JSON.stringify(updated));

      // Check for milestone: 100 Meals Sponsored!
      if (nextMeals >= 100 && prev.mealsSponsored < 100) {
        try {
          confetti({
            particleCount: 120,
            spread: 90,
            origin: { y: 0.5 },
            colors: ['#ef4444', '#f59e0b', '#10b981', '#3b82f6', '#ec4899'],
          });
        } catch (_) {}
      }
      return updated;
    });

    if (!isOffline) {
      fetch(`${getApiBaseUrl()}/api/support-meal`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'direct-sponsor', count, donorName }),
      }).catch((e) => console.log('Offline queue:', e));
    }
  };

  // Handle watching ad to feed or unlock next 2 Sir Lax chats
  const handleWatchAdReward = (type: 'ad-watch' | 'chat-ad-gate' = 'ad-watch') => {
    setStats((prev) => {
      const updated = {
        ...prev,
        mealsServed: prev.mealsServed + 1,
        adSponsoredMeals: prev.adSponsoredMeals + 1,
      };
      localStorage.setItem('csl_stats', JSON.stringify(updated));
      return updated;
    });

    setUserStats((prev) => {
      const nextMeals = prev.mealsSponsored + 1;
      const updated = {
        ...prev,
        mealsSponsored: nextMeals,
      };
      localStorage.setItem('csl_user_stats', JSON.stringify(updated));

      if (nextMeals >= 100 && prev.mealsSponsored < 100) {
        try {
          confetti({
            particleCount: 120,
            spread: 90,
            origin: { y: 0.5 },
            colors: ['#ef4444', '#f59e0b', '#10b981', '#3b82f6', '#ec4899'],
          });
        } catch (_) {}
      }
      return updated;
    });

    // Unlock the next 2 Sir Lax chat conversations after completing the ad
    chatsSinceAdRef.current = 0;
    setChatsSinceAd(0);
    setChatAdLocked(false);
    localStorage.setItem('csl_chats_since_ad', '0');
    localStorage.setItem('csl_chat_ad_locked', 'false');

    if (!isOffline) {
      fetch(`${getApiBaseUrl()}/api/support-meal`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type, count: 1 }),
      }).catch((e) => console.log('Offline queue:', e));
    }
  };

  const handleWatchOrRewardedAd = async () => {
    const nativeResult = await showNativeRewardedAd();
    if (nativeResult.supported) {
      if (nativeResult.rewarded) {
        handleWatchAdReward('ad-watch');
      }
      return;
    }
    setRewardedAdPurpose('feed');
    setIsRewardedAdModalOpen(true);
  };

  const triggerContinueChatAd = async () => {
    const nativeResult = await showNativeRewardedAd();
    if (nativeResult.supported) {
      if (nativeResult.rewarded) {
        handleWatchAdReward('chat-ad-gate');
      }
      return;
    }
    setRewardedAdPurpose('continue-chat');
    setIsRewardedAdModalOpen(true);
  };

  const handleChatTurnCompleted = () => {
    const next = chatsSinceAdRef.current + 1;
    chatsSinceAdRef.current = next;
    setChatsSinceAd(next);
    localStorage.setItem('csl_chats_since_ad', String(next));
    if (next >= 2) {
      setChatAdLocked(true);
      localStorage.setItem('csl_chat_ad_locked', 'true');
      window.setTimeout(() => {
        triggerContinueChatAd();
      }, 900);
    }
  };

  const handleSolveHomework = () => {
    setStats((prev) => {
      const updated = {
        ...prev,
        homeworkSolved: prev.homeworkSolved + 1,
      };
      localStorage.setItem('csl_stats', JSON.stringify(updated));
      return updated;
    });

    const nextHw = userStats.homeworksSolved + 1;
    setUserStats((prev) => {
      const updated = {
        ...prev,
        homeworksSolved: prev.homeworksSolved + 1,
      };
      localStorage.setItem('csl_user_stats', JSON.stringify(updated));
      return updated;
    });

    // Check for milestone: 10 Homeworks Solved!
    if (nextHw === 10) {
      try {
        confetti({
          particleCount: 100,
          spread: 80,
          origin: { y: 0.6 },
          colors: ['#f59e0b', '#10b981', '#3b82f6', '#ef4444', '#8b5cf6'],
        });
      } catch (_) {}
    }

    // Update Daily Study Streak cleanly without side effects inside updater
    const { nextState, unlockedThreeDayBadge, streakIncremented } = recordProblemSolvedToday(streakState);
    localStorage.setItem('csl_study_streak', JSON.stringify(nextState));
    setStreakState(nextState);

    if (unlockedThreeDayBadge) {
      try {
        confetti({
          particleCount: 130,
          spread: 90,
          origin: { y: 0.55 },
          colors: ['#f97316', '#f59e0b', '#fbbf24', '#10b981'],
        });
      } catch (_) {}
      setStreakCelebrationMessage(
        '🔥 Badge Unlocked: 3-Day Study Streak Flame! You solved problems for 3 consecutive days!'
      );
      SpeechService.speak(
        'Mabuhay! Congratulations anak! You unlocked the 3-Day Study Streak Flame badge for studying three days in a row!'
      );
    } else if (streakIncremented) {
      setStreakCelebrationMessage(
        `🔥 Day ${nextState.currentStreak} Study Streak! Keep going to unlock your 3-Day Flame Badge!`
      );
    }
  };

  const handleSimulateNextDay = () => {
    setStats((prev) => {
      const updated = { ...prev, homeworkSolved: prev.homeworkSolved + 1 };
      localStorage.setItem('csl_stats', JSON.stringify(updated));
      return updated;
    });

    setUserStats((prev) => {
      const updated = { ...prev, homeworksSolved: prev.homeworksSolved + 1 };
      localStorage.setItem('csl_user_stats', JSON.stringify(updated));
      return updated;
    });

    const { nextState, unlockedThreeDayBadge } = simulateNextConsecutiveDay(streakState);
    localStorage.setItem('csl_study_streak', JSON.stringify(nextState));
    setStreakState(nextState);

    if (unlockedThreeDayBadge) {
      try {
        confetti({
          particleCount: 140,
          spread: 95,
          origin: { y: 0.5 },
          colors: ['#f97316', '#f59e0b', '#fbbf24', '#10b981', '#ef4444'],
        });
      } catch (_) {}
      setStreakCelebrationMessage(
        '🔥 Badge Unlocked: 3-Day Study Streak Flame! You studied for 3 consecutive days!'
      );
      SpeechService.speak(
        'Amazing job anak! You reached 3 consecutive days of studying and unlocked the 3-Day Study Streak Flame badge!'
      );
    } else {
      try {
        confetti({ particleCount: 45, spread: 55, origin: { y: 0.7 } });
      } catch (_) {}
      setStreakCelebrationMessage(`🔥 Day ${nextState.currentStreak} Streak Recorded!`);
    }
  };

  const downloadedCount = packs.filter((p) => p.downloaded).length;

  return (
    <div className="min-h-screen bg-stone-100 flex flex-col font-sans selection:bg-amber-200 selection:text-amber-950">
      {/* Header */}
      <Header
        isOffline={isOffline}
        geminiReady={geminiReady}
        studentName={studentProfile?.displayName || authUser?.displayName || undefined}
        isSignedIn={Boolean(authUser)}
        onOpenRegister={() => setActiveTab('register')}
        language={language}
        setLanguage={setLanguage}
        fontSize={fontSize}
        setFontSize={setFontSize}
        onOpenAdUnits={() => setActiveTab('monetization')}
        onOpenFeedModal={() => setActiveTab('feeding')}
        onOpenInstallModal={() => setIsInstallModalOpen(true)}
        onOpenAchievements={() => setActiveTab('achievements')}
        unlockedBadgesCount={unlockedBadgesCount}
        currentStreak={streakState.currentStreak}
        solvedToday={streakState.todaySolvedCount > 0}
        mealsCount={stats.mealsServed}
        playStoreCleanMode={playStoreCleanMode}
      />

      {/* Navigation Bar */}
      <Navigation
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        downloadedCount={downloadedCount}
        unlockedBadgesCount={unlockedBadgesCount}
        studentName={studentProfile?.displayName || authUser?.displayName || undefined}
      />

      {/* Streak Celebration Banner */}
      {streakCelebrationMessage && (
        <div className="bg-gradient-to-r from-orange-500 to-amber-500 text-white px-4 py-2 text-xs sm:text-sm font-bold flex items-center justify-between gap-3 shadow-sm">
          <div className="max-w-7xl mx-auto w-full flex items-center justify-between gap-2">
            <span>{streakCelebrationMessage}</span>
            <div className="flex items-center gap-2 shrink-0">
              {activeTab !== 'achievements' && (
                <button
                  onClick={() => setActiveTab('achievements')}
                  className="bg-white text-orange-900 px-2.5 py-1 rounded-lg text-xs font-black hover:bg-orange-50 transition cursor-pointer"
                >
                  View Badge
                </button>
              )}
              <button
                onClick={() => setStreakCelebrationMessage(null)}
                className="text-white/80 hover:text-white px-1.5 font-bold cursor-pointer"
                aria-label="Dismiss notification"
              >
                &times;
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Tab Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-2 sm:px-4 py-2 pb-20">
        {activeTab === 'chat' && (
          <ChatTab
            language={language}
            fontSize={fontSize}
            onSolveHomework={handleSolveHomework}
            onChatTurnCompleted={handleChatTurnCompleted}
            chatAdLocked={chatAdLocked}
            chatsRemainingBeforeAd={Math.max(0, 2 - chatsSinceAd)}
            onTriggerContinueAd={triggerContinueChatAd}
            authUser={authUser}
            studentProfile={studentProfile}
            savedMessages={savedMessages}
            isOffline={isOffline}
            geminiReady={geminiReady}
            onOpenRegister={() => setActiveTab('register')}
          />
        )}

        {activeTab === 'register' && (
          <RegisterTab
            authUser={authUser}
            authLoading={authLoading}
            studentProfile={studentProfile}
            currentLanguage={language}
            savedMessagesCount={savedMessages.length}
            onProfileSaved={(preferredLanguage) => setLanguage(preferredLanguage)}
            onOpenChat={() => setActiveTab('chat')}
          />
        )}

        {activeTab === 'achievements' && (
          <Achievements
            userStats={userStats}
            communityStats={stats}
            streakState={streakState}
            onNavigateToTab={(tab) => setActiveTab(tab)}
            onSolveHomeworkQuick={handleSolveHomework}
            onSimulateNextDay={handleSimulateNextDay}
            onSponsorMealQuick={(count) => handleSponsorMeal(count)}
            onWatchAdQuick={handleWatchOrRewardedAd}
            playStoreCleanMode={playStoreCleanMode}
          />
        )}

        {activeTab === 'offline-packs' && (
          <OfflinePacksTab
            packs={packs}
            onToggleDownload={handleToggleDownloadPack}
            onSolveHomework={handleSolveHomework}
            fontSize={fontSize}
          />
        )}

        {activeTab === 'feeding' && (
          <FeedingTab
            stats={stats}
            onSponsorMeal={handleSponsorMeal}
            onWatchAdToFeed={handleWatchOrRewardedAd}
            onOpenGovernance={handleOpenGovernance}
            playStoreCleanMode={playStoreCleanMode}
          />
        )}

        {activeTab === 'media' && <MediaGalleryTab />}

        {activeTab === 'dashboard' && (
          <DashboardTab
            stats={stats}
            onOpenFeedModal={() => setActiveTab('feeding')}
            onWatchAdToFeed={handleWatchOrRewardedAd}
            onNavigateToAchievements={() => setActiveTab('achievements')}
            playStoreCleanMode={playStoreCleanMode}
          />
        )}

        {activeTab === 'monetization' && (
          <AdUnitsTab
            stats={stats}
            onWatchAdToFeed={handleWatchOrRewardedAd}
            onTestContinueChatAd={triggerContinueChatAd}
            onOpenGovernance={handleOpenGovernance}
            playStoreCleanMode={playStoreCleanMode}
            onTogglePlayStoreCleanMode={(next) => {
              const effective = persistPlayStoreCleanMode(next);
              setPlayStoreCleanModeState(effective);
            }}
          />
        )}
      </main>

      {/* Floating Animated Community Donation Box (hidden in Play Store Clean Mode) */}
      {!playStoreCleanMode && (
        <DancingDonationBox
          onDonationRecorded={(meals) => handleSponsorMeal(meals, 'Community Donation Box')}
          onWatchAd={handleWatchOrRewardedAd}
        />
      )}

      {/* Non-intrusive Bottom Banner Ad & AdMob Unit */}
      <BottomBannerAd onWatchAd={handleWatchOrRewardedAd} />

      {/* Footer */}
      <Footer
        onOpenInstallModal={() => setIsInstallModalOpen(true)}
        onOpenFeedModal={() => setActiveTab('feeding')}
        onOpenGovernance={handleOpenGovernance}
        playStoreCleanMode={playStoreCleanMode}
      />

      {/* Modals */}
      <RewardedAdModal
        isOpen={isRewardedAdModalOpen}
        onClose={() => setIsRewardedAdModalOpen(false)}
        onCompleted={() =>
          handleWatchAdReward(rewardedAdPurpose === 'continue-chat' ? 'chat-ad-gate' : 'ad-watch')
        }
        purpose={rewardedAdPurpose}
      />

      <InstallModal
        isOpen={isInstallModalOpen}
        onClose={() => setIsInstallModalOpen(false)}
      />

      <LegalGovernanceModal
        isOpen={isGovernanceModalOpen}
        initialTab={governanceTab}
        playStoreCleanMode={playStoreCleanMode}
        onClose={() => setIsGovernanceModalOpen(false)}
      />
    </div>
  );
}
