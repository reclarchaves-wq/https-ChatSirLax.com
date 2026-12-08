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
  playStoreCleanMode?: boolean;
  onClose: () => void;
}

export const LegalGovernanceModal: React.FC<LegalGovernanceModalProps> = ({
  isOpen,
  initialTab = 'owner',
  playStoreCleanMode = false,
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
                Official Ownership, Privacy &amp; Fund Governance
              </h3>
              <p className="text-xs text-amber-200">
                Rightful Owner: <strong>{OFFICIAL_OWNER.fullName}</strong> &bull; {OFFICIAL_OWNER.country}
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
            <span>{playStoreCleanMode ? 'Stewardship' : 'Social Aid'}</span>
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
                  Non-Commercial Community Social Service
                </div>
                <p className="text-xs text-emerald-950 font-medium leading-relaxed">
                  <strong>{OFFICIAL_OWNER.initiativeType}:</strong> {OFFICIAL_OWNER.socialMission} Chat Sir Lax is
                  <strong> not a commercial business</strong>—it charges ₱0 tuition, sells zero student data, and
                  exists solely as a volunteer educational social service for Filipino and underserved learners.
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
                  Intellectual Property &amp; Non-Commercial Protection
                </h4>
                <p className="text-xs text-stone-600">
                  All educational materials, outreach coordination, and official APK / Play Store publishing rights
                  belong to <strong>{OFFICIAL_OWNER.fullName}</strong> as a community social service. No external
                  reseller or third party is authorized to sell access or charge fees to students using Chat Sir Lax.
                </p>
              </div>
            </div>
          )}

          {activeTab === 'donations' && (
            <div className="space-y-4">
              {playStoreCleanMode && (
                <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 space-y-1">
                  <div className="font-black text-emerald-950 text-xs">
                    Play Store Clean Mode Active (Store-Compliant Build)
                  </div>
                  <p className="text-xs text-emerald-900 leading-relaxed">
                    In-app payment and donation checkout buttons are disabled in this build so Chat Sir Lax complies
                    with Google Play &amp; App Store policies as a free educational social service app. Community
                    volunteers and partners coordinate externally with {OFFICIAL_OWNER.fullName} via email.
                  </p>
                </div>
              )}

              <div className="bg-rose-50 border border-rose-200 rounded-2xl p-4 space-y-2">
                <h4 className="font-black text-rose-950 flex items-center gap-1.5">
                  <Scale size={16} className="text-rose-600" />
                  Non-Commercial Social Service &amp; Stewardship Policy
                </h4>
                <p className="text-xs text-stone-700">{OFFICIAL_OWNER.policies.conflictOfInterest}</p>
                {!playStoreCleanMode && (
                  <p className="text-xs text-stone-600 font-semibold">
                    {OFFICIAL_OWNER.fundAllocation.ownerAdminCapNote}
                  </p>
                )}
              </div>

              <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 space-y-2">
                <h4 className="font-black text-stone-900 flex items-center gap-1.5">
                  <CheckCircle2 size={16} className="text-emerald-600" />
                  How Community Outreach &amp; Student Aid Are Coordinated
                </h4>
                <ul className="list-disc pl-5 space-y-1.5 text-xs text-stone-700">
                  <li>
                    <strong>Direct Founder Coordination:</strong> Community volunteers, teachers, and school drives
                    coordinate directly with founder {OFFICIAL_OWNER.fullName} (
                    <a
                      href={`mailto:${OFFICIAL_OWNER.email}?subject=Chat%20Sir%20Lax%20-%20Community%20Outreach`}
                      className="text-amber-800 font-bold underline"
                    >
                      {OFFICIAL_OWNER.email}
                    </a>
                    ).
                  </li>
                  <li>
                    <strong>Free Core Education Always:</strong> Homework tutoring, voice explanations, study packs, and
                    DIY guides remain 100% free for every learner with zero subscriptions or paywalls.
                  </li>
                  <li>
                    <strong>Student Verification:</strong> Meal assistance requests are reviewed confidentially with local
                    schools, barangays, or verified community coordinators before outreach fulfillment.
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

              <div className="space-y-2 bg-stone-50 p-4 rounded-2xl border border-stone-200">
                <p>
                  <strong>1. Student &amp; Child Safety First:</strong> Chat Sir Lax is built for Grade 1–6 pupils and
                  college youth. We do not require account sign-ups or sell student personal data to third parties.
                </p>
                <p>
                  <strong>2. Local Storage &amp; Offline Mode:</strong> Homework chat history, Daily Study Streaks,
                  badges, downloaded study packs, and accessibility settings are stored locally on your own device so the
                  app works offline with zero mobile data.
                </p>
                <p>
                  <strong>3. Voice &amp; AI Questions:</strong> When online, typed or spoken homework questions are sent
                  to our server solely to generate a simple educational explanation. Voice recognition runs via your
                  device browser speech engine and audio recordings are not permanently stored.
                </p>
                <p>
                  <strong>4. Meal Assistance Requests:</strong> Any details voluntarily entered into the confidential food
                  assistance form are used solely to coordinate student meal support. Parents or students may request
                  deletion or help anytime at{' '}
                  <a
                    href={`mailto:${OFFICIAL_OWNER.email}?subject=Chat%20Sir%20Lax%20-%20Privacy%20Request`}
                    className="text-amber-700 font-bold underline"
                  >
                    {OFFICIAL_OWNER.email}
                  </a>
                  .
                </p>
                <p>
                  <strong>5. Third-Party Advertising &amp; Google AdSense Cookies:</strong> To keep Chat Sir Lax
                  free and help fund Filipino student aid, web pages may display ads served by{' '}
                  <strong>Google AdSense</strong> and Android builds may use <strong>Google AdMob</strong>. Third-party
                  vendors, including Google, use cookies to serve ads based on a visitor&apos;s prior visits to this
                  site or other websites. Google&apos;s use of advertising cookies enables it and its partners to serve
                  relevant ads; visitors can opt out of personalized advertising anytime through{' '}
                  <span className="font-semibold">Google Ads Settings (adssettings.google.com)</span> or{' '}
                  <span className="font-semibold">aboutads.info</span>.
                </p>
              </div>
            </div>
          )}

          {activeTab === 'terms' && (
            <div className="space-y-3 text-xs text-stone-700">
              <h4 className="font-black text-base text-stone-900 font-['Fredoka',sans-serif]">
                Terms of Use &amp; Community Social Service Mission
              </h4>
              <div className="space-y-2 bg-stone-50 p-4 rounded-2xl border border-stone-200">
                <p>
                  <strong>1. Non-Commercial Free Educational Access:</strong> Chat Sir Lax is provided free of charge
                  by <strong>{OFFICIAL_OWNER.fullName}</strong> as a community social service initiative—not a
                  commercial service—to empower underserved pupils and college scholars.
                </p>
                <p>
                  <strong>2. Responsible AI Guidance:</strong> Explanations are designed for learning and study support.
                  Parents and teachers are encouraged to supervise young pupils, especially during hands-on DIY school
                  crafts.
                </p>
                <p>
                  <strong>3. Authorized Outreach Stewardship:</strong> Only the founder ({OFFICIAL_OWNER.fullName}) may
                  coordinate official community outreach, ad sustainability units, or verified store releases for Chat
                  Sir Lax.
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
