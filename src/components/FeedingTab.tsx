import React, { useState } from 'react';
import { CommunityStats } from '../types';
import { MOCK_FEEDING_DRIVES } from '../data/mockData';
import { OFFICIAL_OWNER } from '../config/ownerConfig';
import { GovernanceDocTab } from './LegalGovernanceModal';
import {
  UtensilsCrossed,
  Heart,
  GraduationCap,
  Sparkles,
  MapPin,
  Calendar,
  ShieldCheck,
  Mail,
  BookOpen,
} from 'lucide-react';

interface FeedingTabProps {
  stats: CommunityStats;
  onWatchAdToFeed: () => void;
  onOpenGovernance?: (tab: GovernanceDocTab) => void;
}

export const FeedingTab: React.FC<FeedingTabProps> = ({
  stats,
  onWatchAdToFeed,
  onOpenGovernance,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<'all' | 'children' | 'college'>('all');

  const filteredDrives = MOCK_FEEDING_DRIVES.filter((drive) => {
    if (selectedCategory === 'children') return drive.targetGroup === 'Children & Pupils';
    if (selectedCategory === 'college') return drive.targetGroup === 'College Youth';
    return true;
  });

  return (
    <div className="max-w-6xl mx-auto py-4 px-3 sm:px-4 space-y-6">
      {/* Hero Motto Header */}
      <div className="bg-gradient-to-r from-rose-600 via-amber-600 to-yellow-600 rounded-3xl text-white p-6 sm:p-8 shadow-lg relative overflow-hidden">
        <div className="relative z-10 max-w-3xl">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full text-xs font-black bg-white/20 uppercase tracking-wider mb-3">
            <Heart size={14} className="text-yellow-300 fill-yellow-300" />
            Non-Profit Community Outreach
          </div>
          <h2 className="text-3xl sm:text-4xl font-black font-['Fredoka',sans-serif] tracking-tight">
            &ldquo;EDUCATION IS THE KEY FOR CHANGE!&rdquo;
          </h2>
          <p className="mt-3 text-rose-50 text-sm sm:text-base leading-relaxed font-medium">
            A child learns best with encouragement, warm meals, and free study tools. And working college youth—who
            balance night shifts with tuition—deserve community support so they can finish their diplomas and uplift
            their families.
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              onClick={onWatchAdToFeed}
              className="bg-white text-rose-700 hover:bg-rose-50 font-black text-sm px-5 py-3 rounded-2xl shadow-md transition transform hover:scale-105 flex items-center gap-2 cursor-pointer"
            >
              <Sparkles size={18} className="text-amber-500" />
              <span>Watch Support Ad &rarr; Support Free AI</span>
            </button>

            {onOpenGovernance && (
              <button
                type="button"
                onClick={() => onOpenGovernance('owner')}
                className="bg-rose-950/55 hover:bg-rose-950 text-white font-bold text-sm px-4 py-3 rounded-2xl border border-rose-300/40 transition flex items-center gap-2 cursor-pointer"
              >
                <ShieldCheck size={16} />
                <span>Non-Profit Charter</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white p-4 rounded-2xl border border-rose-200 shadow-xs flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
            <UtensilsCrossed size={24} />
          </div>
          <div>
            <div className="text-2xl sm:text-3xl font-black text-stone-900 font-['Fredoka',sans-serif]">
              {stats.mealsServed.toLocaleString()}
            </div>
            <div className="text-xs font-semibold text-stone-500">Outreach Meals Reached</div>
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-amber-200 shadow-xs flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
            <GraduationCap size={24} />
          </div>
          <div>
            <div className="text-2xl sm:text-3xl font-black text-stone-900 font-['Fredoka',sans-serif]">
              {stats.collegeYouthSupported.toLocaleString()}
            </div>
            <div className="text-xs font-semibold text-stone-500">College Youth Supported</div>
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-yellow-200 shadow-xs flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-yellow-100 text-yellow-700 flex items-center justify-center shrink-0">
            <Sparkles size={24} />
          </div>
          <div>
            <div className="text-2xl sm:text-3xl font-black text-stone-900 font-['Fredoka',sans-serif]">
              {stats.adSponsoredMeals.toLocaleString()}
            </div>
            <div className="text-xs font-semibold text-stone-500">Free-Access Ad Views</div>
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-sky-200 shadow-xs flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-sky-100 text-sky-700 flex items-center justify-center shrink-0">
            <MapPin size={24} />
          </div>
          <div>
            <div className="text-2xl sm:text-3xl font-black text-stone-900 font-['Fredoka',sans-serif]">
              {stats.communitiesReached}
            </div>
            <div className="text-xs font-semibold text-stone-500">Community Learning Hubs</div>
          </div>
        </div>
      </div>

      {/* Official Owner & Non-Profit Stewardship Notice */}
      <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0">
            <ShieldCheck size={20} />
          </div>
          <div className="text-xs text-stone-700 space-y-0.5">
            <div className="font-black text-stone-900">
              Non-Profit Social Service Steward: {OFFICIAL_OWNER.fullName}
            </div>
            <p>{OFFICIAL_OWNER.policies.verificationNotice}</p>
          </div>
        </div>
        {onOpenGovernance && (
          <button
            type="button"
            onClick={() => onOpenGovernance('donations')}
            className="shrink-0 px-3 py-1.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-xs font-bold transition cursor-pointer"
          >
            View Non-Profit Charter
          </button>
        )}
      </div>

      {/* Target Audience Tabs */}
      <div className="flex items-center justify-between border-b border-stone-200 pb-2">
        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => setSelectedCategory('all')}
            className={`px-3 py-1.5 rounded-xl text-xs sm:text-sm font-bold transition cursor-pointer ${
              selectedCategory === 'all'
                ? 'bg-rose-500 text-white shadow-xs'
                : 'text-stone-600 hover:bg-stone-100'
            }`}
          >
            All Community Outreaches
          </button>
          <button
            onClick={() => setSelectedCategory('children')}
            className={`px-3 py-1.5 rounded-xl text-xs sm:text-sm font-bold transition cursor-pointer ${
              selectedCategory === 'children'
                ? 'bg-rose-500 text-white shadow-xs'
                : 'text-stone-600 hover:bg-stone-100'
            }`}
          >
            👶 Grade School Children
          </button>
          <button
            onClick={() => setSelectedCategory('college')}
            className={`px-3 py-1.5 rounded-xl text-xs sm:text-sm font-bold transition cursor-pointer ${
              selectedCategory === 'college'
                ? 'bg-rose-500 text-white shadow-xs'
                : 'text-stone-600 hover:bg-stone-100'
            }`}
          >
            🎓 College Youth &amp; Scholars
          </button>
        </div>
      </div>

      {/* Feeding Drives Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filteredDrives.map((drive) => (
          <div
            key={drive.id}
            className="bg-white rounded-2xl border border-stone-200 overflow-hidden shadow-xs hover:shadow-md transition flex flex-col justify-between"
          >
            <div>
              <div className="relative h-48 overflow-hidden bg-stone-100">
                <img
                  src={drive.image}
                  alt={drive.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover transform hover:scale-105 transition duration-500"
                />
                <span
                  className={`absolute top-3 right-3 text-xs font-extrabold px-3 py-1 rounded-full shadow ${
                    drive.status === 'Completed'
                      ? 'bg-emerald-600 text-white'
                      : drive.status === 'Daily Ongoing'
                      ? 'bg-amber-500 text-white'
                      : 'bg-rose-600 text-white'
                  }`}
                >
                  {drive.status}
                </span>

                <span className="absolute bottom-3 left-3 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-black/60 text-white backdrop-blur-xs">
                  {drive.targetGroup}
                </span>
              </div>

              <div className="p-4 sm:p-5">
                <h3 className="font-bold text-lg text-stone-900 font-['Fredoka',sans-serif]">
                  {drive.title}
                </h3>
                <p className="text-xs sm:text-sm text-stone-600 mt-2 leading-relaxed">
                  {drive.highlight}
                </p>

                <div className="mt-4 space-y-1.5 text-xs text-stone-500 border-t border-stone-100 pt-3">
                  <div className="flex items-center gap-1.5">
                    <Calendar size={13} className="text-rose-500" />
                    <span>{drive.date}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <MapPin size={13} className="text-amber-500" />
                    <span>{drive.location}</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="p-4 bg-stone-50 border-t border-stone-100 flex items-center justify-between">
              <span className="text-xs font-bold text-stone-700">
                🍲 {drive.mealsServed} warm meals distributed
              </span>
              <span className="text-xs font-bold text-emerald-700">
                100% Free Community Drive
              </span>
            </div>
          </div>
        ))}
      </div>

      {/* College Youth Spotlight Section */}
      <div className="bg-gradient-to-r from-amber-50 to-orange-50 border-2 border-amber-300 rounded-3xl p-6 sm:p-7">
        <div className="flex flex-col md:flex-row gap-6 items-center">
          <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-amber-500 text-white flex items-center justify-center shrink-0 shadow-md">
            <GraduationCap size={40} />
          </div>

          <div className="flex-1">
            <span className="text-xs font-black uppercase tracking-wider text-amber-800 bg-amber-200/80 px-2.5 py-0.5 rounded-full">
              Why We Support Students
            </span>
            <h3 className="text-xl sm:text-2xl font-black text-stone-900 mt-1 font-['Fredoka',sans-serif]">
              &ldquo;I have seen college students struggle just to stay in school.&rdquo;
            </h3>
            <p className="text-stone-700 text-xs sm:text-sm mt-2 leading-relaxed font-medium">
              In public state colleges, thousands of working youth work evening food stalls, tutor younger kids, or
              commute long hours to finish their degrees. Community study pantries provide warm nutritious arroz
              caldo with boiled eggs and free printable study modules so hardworking students can focus on their exams.
            </p>
          </div>
        </div>
      </div>

      {/* Volunteer Outreach Menu */}
      <div className="bg-white rounded-3xl border border-stone-200 p-6 sm:p-7 shadow-xs">
        <div className="flex items-center justify-between gap-2 mb-4">
          <div>
            <span className="text-xs font-black uppercase tracking-wider text-rose-700 bg-rose-100 px-2.5 py-0.5 rounded-full">
              Volunteer Kitchen Guide
            </span>
            <h3 className="text-xl sm:text-2xl font-black text-stone-900 mt-1 font-['Fredoka',sans-serif]">
              How Volunteer Meals Are Prepared
            </h3>
            <p className="text-xs sm:text-sm text-stone-600 mt-1">
              Community volunteer parents and teachers cook fresh, nutritious batches locally for barangay outreach hubs.
            </p>
          </div>
          <span className="hidden sm:inline-flex text-xs font-bold text-emerald-800 bg-emerald-100 px-3 py-1 rounded-full">
            100% Volunteer Cooked
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="bg-amber-50/70 p-4 rounded-2xl border border-amber-200">
            <div className="text-2xl mb-1">🌾</div>
            <div className="font-bold text-stone-900 text-sm">Warm Arroz Caldo Base</div>
            <p className="text-[11px] text-stone-600 mt-1">Hearty rice porridge prepared fresh to keep young pupils energized during class.</p>
          </div>

          <div className="bg-rose-50/70 p-4 rounded-2xl border border-rose-200">
            <div className="text-2xl mb-1">🥚</div>
            <div className="font-bold text-stone-900 text-sm">Boiled Eggs &amp; Protein</div>
            <p className="text-[11px] text-stone-600 mt-1">Simple protein and nutrients to support healthy growth and classroom focus.</p>
          </div>

          <div className="bg-emerald-50/70 p-4 rounded-2xl border border-emerald-200">
            <div className="text-2xl mb-1">🍗</div>
            <div className="font-bold text-stone-900 text-sm">Chicken &amp; Fresh Ginger</div>
            <p className="text-[11px] text-stone-600 mt-1">Comforting ginger and garlic broth cooked by barangay volunteer teams.</p>
          </div>

          <div className="bg-sky-50/70 p-4 rounded-2xl border border-sky-200">
            <div className="text-2xl mb-1">📚</div>
            <div className="font-bold text-stone-900 text-sm">Free Study Kits &amp; Notes</div>
            <p className="text-[11px] text-stone-600 mt-1">Paired with offline Chat Sir Lax study sheets and zero-cost DIY science activities.</p>
          </div>
        </div>
      </div>

      {/* Direct Barangay / School Coordination Contact */}
      <div className="bg-white rounded-3xl border border-stone-200 p-6 sm:p-7 shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="max-w-xl space-y-1.5">
          <span className="text-xs font-black uppercase tracking-wider text-rose-700 bg-rose-100 px-2.5 py-0.5 rounded-full">
            Barangay &amp; Campus Coordination
          </span>
          <h3 className="text-xl sm:text-2xl font-black text-stone-900 font-['Fredoka',sans-serif]">
            Coordinate Free Study Drives or Outreach
          </h3>
          <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
            Teachers, parents, or campus student leaders interested in hosting a free tutoring session or barangay
            outreach drive can reach founder <strong>{OFFICIAL_OWNER.fullName}</strong> directly by email. No app fees
            or forms required.
          </p>
        </div>

        <div className="flex flex-wrap gap-2 shrink-0">
          <a
            href={`mailto:${OFFICIAL_OWNER.email}?subject=${encodeURIComponent(
              'Chat Sir Lax - Community Outreach & Study Drive Inquiry'
            )}`}
            className="inline-flex items-center gap-2 bg-rose-600 hover:bg-rose-700 text-white text-xs sm:text-sm font-black px-4 py-3 rounded-2xl shadow-sm transition"
          >
            <Mail size={16} />
            <span>Email {OFFICIAL_OWNER.fullName}</span>
          </a>
          <span className="inline-flex items-center gap-1.5 bg-stone-100 text-stone-700 text-xs font-bold px-3.5 py-3 rounded-2xl">
            <BookOpen size={15} className="text-amber-600" />
            <span>Free Community Initiative</span>
          </span>
        </div>
      </div>
    </div>
  );
};
