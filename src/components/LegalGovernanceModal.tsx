import React, { useState, useEffect } from 'react';
import { OFFICIAL_OWNER } from '../config/ownerConfig';
import {
  ShieldCheck,
  UserCheck,
  Mail,
  Scale,
  FileText,
  Lock,
  HeartHandshake,
  X,
  CheckCircle2,
  Building2,
} from 'lucide-react';

export type GovernanceDocTab = 'owner' | 'privacy' | 'donations' | 'terms';

interface LegalGovernanceModalProps {
  isOpen: boolean;
  initialTab?: GovernanceDocTab;
  onClose: () => void;
}

export const LegalGovernanceModal: React.FC<LegalGovernanceModalProps> = ({
  isOpen,
  initialTab = 'owner',
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<GovernanceDocTab>(initialTab);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab, isOpen]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white rounded-3xl max-w-2xl w-full overflow-hidden shadow-2xl border border-stone-200 max-h-[90vh] flex flex-col">
        {/* Modal Header */}
        <div className="bg-gradient-to-r from-stone-900 via-amber-900 to-stone-900 p-4 sm:p-5 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-amber-400 text-stone-950 flex items-center justify-center shadow shrink-0">
              <ShieldCheck size={24} />
            </div>
            <div>
              <h3 className="font-black text-base sm:text-lg font-['Fredoka',sans-serif]">
                Non-Profit Charter, Privacy &amp; Stewardship
              </h3>
              <p className="text-xs text-amber-200">
                Founder &amp; Steward: <strong>{OFFICIAL_OWNER.fullName}</strong> &bull; {OFFICIAL_OWNER.country}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer transition shrink-0"
            aria-label="Close legal governance modal"
          >
            <X size={16} />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="grid grid-cols-4 gap-1 bg-stone-100 p-2 border-b border-stone-200 shrink-0">
          <button
            onClick={() => setActiveTab('owner')}
            className={`py-2 px-2 rounded-xl text-[11px] sm:text-xs font-bold transition flex items-center justify-center gap-1 cursor-pointer ${
              activeTab === 'owner'
                ? 'bg-stone-900 text-white shadow-xs'
                : 'text-stone-600 hover:bg-white'
            }`}
          >
            <UserCheck size={14} />
            <span>Official Owner</span>
          </button>

          <button
            onClick={() => setActiveTab('donations')}
            className={`py-2 px-2 rounded-xl text-[11px] sm:text-xs font-bold transition flex items-center justify-center gap-1 cursor-pointer ${
              activeTab === 'donations'
                ? 'bg-amber-600 text-white shadow-xs'
                : 'text-stone-600 hover:bg-white'
            }`}
          >
            <HeartHandshake size={14} />
            <span>Non-Profit</span>
          </button>

          <button
            onClick={() => setActiveTab('privacy')}
            className={`py-2 px-2 rounded-xl text-[11px] sm:text-xs font-bold transition flex items-center justify-center gap-1 cursor-pointer ${
              activeTab === 'privacy'
                ? 'bg-stone-900 text-white shadow-xs'
                : 'text-stone-600 hover:bg-white'
            }`}
          >
            <Lock size={14} />
            <span>Privacy Policy</span>
          </button>

          <button
            onClick={() => setActiveTab('terms')}
            className={`py-2 px-2 rounded-xl text-[11px] sm:text-xs font-bold transition flex items-center justify-center gap-1 cursor-pointer ${
              activeTab === 'terms'
                ? 'bg-stone-900 text-white shadow-xs'
                : 'text-stone-600 hover:bg-white'
            }`}
          >
            <FileText size={14} />
            <span>Terms</span>
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-4 text-xs sm:text-sm text-stone-700 leading-relaxed">
          {activeTab === 'owner' && (
            <div className="space-y-4">
              <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 space-y-1.5">
                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-black uppercase tracking-wider">
                  Non-Profit Community Social Service
                </div>
                <p className="text-xs text-emerald-950 font-medium leading-relaxed">
                  <strong>{OFFICIAL_OWNER.initiativeType}:</strong> {OFFICIAL_OWNER.socialMission} Chat Sir Lax is
                  <strong> not a commercial storefront</strong>—it charges ₱0 tuition, has no in-app purchases or
                  cash donation checkouts, sells zero student data, and operates solely as a free educational social
                  service.
                </p>
              </div>

              <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 space-y-2">
                <div className="flex items-center gap-2 text-amber-950 font-black text-base font-['Fredoka',sans-serif]">
                  <UserCheck size={18} className="text-amber-700" />
                  <span>Rightful Owner &amp; Social Service Declaration</span>
                </div>
                <p className="text-xs sm:text-sm text-stone-700">
                  <strong>{OFFICIAL_OWNER.appName}</strong> (Android Package ID:{' '}
                  <code>{OFFICIAL_OWNER.packageId}</code>) is created, owned, and stewarded as a non-commercial
                  community outreach by:
                </p>
                <div className="bg-white rounded-xl p-3 border border-amber-200 space-y-1 text-xs">
                  <div>
                    <strong className="text-stone-900">Official Founder &amp; Steward:</strong> {OFFICIAL_OWNER.fullName}
                  </div>
                  <div>
                    <strong className="text-stone-900">Classification:</strong> {OFFICIAL_OWNER.initiativeType}
                  </div>
                  <div>
                    <strong className="text-stone-900">Designation:</strong> {OFFICIAL_OWNER.role}
                  </div>
                  <div>
                    <strong className="text-stone-900">Official Contact:</strong>{' '}
                    <a
                      href={`mailto:${OFFICIAL_OWNER.email}?subject=Chat%20Sir%20Lax%20-%20Official%20Inquiry`}
                      className="text-amber-700 font-bold underline"
                    >
                      {OFFICIAL_OWNER.email}
                    </a>
                  </div>
                  <div>
                    <strong className="text-stone-900">Jurisdiction:</strong> {OFFICIAL_OWNER.country}
                  </div>
                  <div>
                    <strong className="text-stone-900">Effective Date:</strong> {OFFICIAL_OWNER.effectiveDate}
                  </div>
                </div>
              </div>

              <div className="bg-stone-50 border border-stone-200 rounded-2xl p-4 space-y-2">
                <h4 className="font-black text-stone-900 flex items-center gap-1.5">
                  <Building2 size={16} className="text-amber-600" />
                  Intellectual Property &amp; Free Access Guarantee
                </h4>
                <p className="text-xs text-stone-600">
                  All educational materials, outreach coordination, and official Google Play publishing rights belong to{' '}
                  <strong>{OFFICIAL_OWNER.fullName}</strong> as a community social service. No external reseller or
                  third party is authorized to sell access or charge fees to students using Chat Sir Lax.
                </p>
              </div>
            </div>
          )}

          {activeTab === 'donations' && (
            <div className="space-y-4">
              <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 space-y-1">
                <div className="font-black text-emerald-950 text-xs">
                  100% Non-Profit App — Zero In-App Payments or Donations
                </div>
                <p className="text-xs text-emerald-900 leading-relaxed">
                  Chat Sir Lax does not collect money, donations, subscriptions, or paid transactions inside the app.
                  Community outreach drives and volunteer partnerships are coordinated offline by founder{' '}
                  {OFFICIAL_OWNER.fullName}.
                </p>
              </div>

              <div className="bg-rose-50 border border-rose-200 rounded-2xl p-4 space-y-2">
                <h4 className="font-black text-rose-950 flex items-center gap-1.5">
                  <Scale size={16} className="text-rose-600" />
                  Non-Commercial Social Service &amp; Stewardship Policy
                </h4>
                <p className="text-xs text-stone-700">{OFFICIAL_OWNER.policies.conflictOfInterest}</p>
              </div>

              <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 space-y-2">
                <h4 className="font-black text-stone-900 flex items-center gap-1.5">
                  <CheckCircle2 size={16} className="text-emerald-600" />
                  How Free Access &amp; Community Outreach Operate
                </h4>
                <ul className="list-disc pl-5 space-y-1.5 text-xs text-stone-700">
                  <li>
                    <strong>Free Core Education Always:</strong> Homework tutoring, voice explanations, study packs, and
                    DIY guides remain 100% free for every learner with zero paywalls.
                  </li>
                  <li>
                    <strong>Optional Ad Support:</strong> Non-intrusive Google AdMob (Android) and Google AdSense (Web)
                    ads help cover AI tutoring server hosting costs so learners never pay.
                  </li>
                  <li>
                    <strong>Community Outreach Coordination:</strong> Schools, barangay coordinators, or families seeking
                    local volunteer outreach may email {OFFICIAL_OWNER.fullName} directly at{' '}
                    <a
                      href={`mailto:${OFFICIAL_OWNER.email}?subject=Chat%20Sir%20Lax%20-%20Community%20Outreach`}
                      className="text-amber-800 font-bold underline"
                    >
                      {OFFICIAL_OWNER.email}
                    </a>
                    .
                  </li>
                </ul>
              </div>

              <div className="bg-stone-50 border border-stone-200 rounded-2xl p-3.5 text-xs text-stone-600">
                <strong>Transparency Notice:</strong> {OFFICIAL_OWNER.policies.verificationNotice}
              </div>
            </div>
          )}

          {activeTab === 'privacy' && (
            <div className="space-y-3 text-xs text-stone-700">
              <h4 className="font-black text-base text-stone-900 font-['Fredoka',sans-serif]">
                Privacy Policy — {OFFICIAL_OWNER.appName}
              </h4>
              <p className="text-stone-500">
                Owner &amp; Data Controller: <strong>{OFFICIAL_OWNER.fullName}</strong> ({OFFICIAL_OWNER.email}) &bull;
                Updated {OFFICIAL_OWNER.effectiveDate}
              </p>

              <div className="space-y-2.5 bg-stone-50 p-4 rounded-2xl border border-stone-200">
                <p>
                  <strong>1. Student &amp; Child Safety First:</strong> Chat Sir Lax is built for K–12 pupils and
                  college youth. We never sell student personal data to third parties, and signing in is completely
                  optional—all offline study packs and AI homework chat work without creating an account.
                </p>
                <p>
                  <strong>2. Optional Student Profile &amp; Chat Memory (Firebase):</strong> If you choose to sign in
                  with Google under the Register tab, we store your chosen display name, email, grade level, course
                  track, optional school/learning goal, and saved chat messages privately under your own account UID so
                  your study preferences sync across devices.
                </p>
                <p>
                  <strong>3. Local Storage &amp; Offline Mode:</strong> Daily Study Streaks, badges, downloaded study
                  packs, and accessibility settings are stored locally on your own device so the app works offline with
                  zero mobile data.
                </p>
                <p>
                  <strong>4. Microphone &amp; Voice Input (RECORD_AUDIO):</strong> Microphone access is requested only
                  when you tap the voice button to speak a homework question. Speech recognition runs through your
                  device&apos;s speech engine; raw audio recordings are not stored or uploaded by us. Typed/transcribed
                  questions are sent over HTTPS solely to generate an educational explanation.
                </p>
                <p>
                  <strong>5. Google AdMob &amp; AdSense Disclosures:</strong> To keep AI tutoring free, Android builds
                  may display ads served by <strong>Google AdMob</strong> (which may access the device Advertising ID in
                  accordance with Google Play policies) and web pages may display ads served by{' '}
                  <strong>Google AdSense</strong>. You can opt out or reset ad personalization anytime in your Android
                  device settings or at{' '}
                  <span className="font-semibold">adssettings.google.com</span>.
                </p>
                <p>
                  <strong>6. Account &amp; Data Deletion:</strong> Signed-in students can permanently delete their
                  chat history, profile data, and login account anytime inside the app under{' '}
                  <strong>My Profile &rarr; Delete Account &amp; Data</strong>, or request manual deletion by emailing{' '}
                  <a
                    href={`mailto:${OFFICIAL_OWNER.email}?subject=Chat%20Sir%20Lax%20-%20Account%20and%20Data%20Deletion%20Request`}
                    className="text-amber-700 font-bold underline"
                  >
                    {OFFICIAL_OWNER.email}
                  </a>
                  .
                </p>
              </div>
            </div>
          )}

          {activeTab === 'terms' && (
            <div className="space-y-3 text-xs text-stone-700">
              <h4 className="font-black text-base text-stone-900 font-['Fredoka',sans-serif]">
                Terms of Use &amp; Non-Profit Social Service Charter
              </h4>
              <div className="space-y-2 bg-stone-50 p-4 rounded-2xl border border-stone-200">
                <p>
                  <strong>1. Non-Commercial Free Educational Access:</strong> Chat Sir Lax is provided free of charge
                  by <strong>{OFFICIAL_OWNER.fullName}</strong> as a non-profit community social service initiative—never
                  charging fees, offering paid upgrades, or collecting in-app donations.
                </p>
                <p>
                  <strong>2. Responsible AI Guidance:</strong> Explanations are designed for learning and study support.
                  Parents and teachers are encouraged to supervise young pupils, especially during hands-on DIY school
                  crafts.
                </p>
                <p>
                  <strong>3. Authorized Publishing &amp; Outreach:</strong> Official Google Play releases and community
                  outreach coordination for Chat Sir Lax are managed solely by founder {OFFICIAL_OWNER.fullName}.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-3.5 bg-stone-50 border-t border-stone-200 flex flex-wrap items-center justify-between gap-2 text-xs shrink-0">
          <a
            href={`mailto:${OFFICIAL_OWNER.email}?subject=Chat%20Sir%20Lax%20-%20Message%20for%20Reclar%20D.%20Chaves`}
            className="inline-flex items-center gap-1.5 text-amber-800 hover:text-amber-900 font-bold"
          >
            <Mail size={14} />
            <span>Contact {OFFICIAL_OWNER.fullName}</span>
          </a>

          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-xl bg-stone-900 text-white font-bold hover:bg-stone-800 transition cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
