import React, { useMemo, useState, useEffect } from 'react';
import { signInWithPopup, signOut, User } from 'firebase/auth';
import { auth, googleProvider } from '../firebase';
import { OFFICIAL_OWNER } from '../config/ownerConfig';
import {
  DistressAlert,
  DistressCategory,
  DistressSeverity,
  DistressStatus,
} from '../types';
import {
  createDistressAlert,
  deleteDistressAlert,
  FOUNDER_EMAIL,
  isFounderUser,
  updateDistressAlertByFounder,
} from '../services/distressService';
import {
  AlertTriangle,
  Archive,
  CheckCircle2,
  Clock,
  DollarSign,
  HeartHandshake,
  LogIn,
  LogOut,
  Mail,
  MapPin,
  Phone,
  Plus,
  School,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Utensils,
  X,
} from 'lucide-react';

interface FounderConsoleTabProps {
  authUser: User | null;
  authLoading: boolean;
  alerts: DistressAlert[];
  alertsLoading: boolean;
  alertsError: string | null;
  onClearAlertsError?: () => void;
}

type StatusFilter = 'active' | DistressStatus | 'all';
type CategoryFilter = 'all' | DistressCategory;

const CATEGORY_META: Record<
  DistressCategory,
  { label: string; chipClass: string; icon: React.ComponentType<{ size?: number; className?: string }> }
> = {
  danger: {
    label: 'Danger / Safety',
    chipClass: 'bg-rose-100 text-rose-900 border border-rose-200',
    icon: AlertTriangle,
  },
  hunger: {
    label: 'Hunger / Food',
    chipClass: 'bg-amber-100 text-amber-950 border border-amber-200',
    icon: Utensils,
  },
  financial: {
    label: 'Financial Crisis',
    chipClass: 'bg-indigo-100 text-indigo-900 border border-indigo-200',
    icon: DollarSign,
  },
  mixed: {
    label: 'Multiple Urgent Needs',
    chipClass: 'bg-purple-100 text-purple-900 border border-purple-200',
    icon: HeartHandshake,
  },
};

const SEVERITY_META: Record<DistressSeverity, { label: string; chipClass: string }> = {
  critical: {
    label: 'Critical',
    chipClass: 'bg-rose-600 text-white',
  },
  high: {
    label: 'High',
    chipClass: 'bg-amber-600 text-white',
  },
  medium: {
    label: 'Medium',
    chipClass: 'bg-sky-600 text-white',
  },
};

const STATUS_META: Record<DistressStatus, { label: string; chipClass: string }> = {
  new: {
    label: 'New',
    chipClass: 'bg-rose-50 text-rose-800 border border-rose-200',
  },
  'in-progress': {
    label: 'In Progress',
    chipClass: 'bg-amber-50 text-amber-900 border border-amber-200',
  },
  resolved: {
    label: 'Helped / Resolved',
    chipClass: 'bg-emerald-50 text-emerald-800 border border-emerald-200',
  },
  archived: {
    label: 'Archived',
    chipClass: 'bg-stone-100 text-stone-700 border border-stone-200',
  },
};

const GRADE_LABELS: Record<string, string> = {
  'grade-1': 'Elementary (Grades 1–3)',
  'grade-4': 'Elementary (Grades 4–6)',
  'junior-high': 'Junior High (Grades 7–10)',
  'senior-high': 'Senior High (Grades 11–12)',
  college: 'College / University',
  unknown: 'Unspecified Level',
};

export const FounderConsoleTab: React.FC<FounderConsoleTabProps> = ({
  authUser,
  authLoading,
  alerts,
  alertsLoading,
  alertsError,
  onClearAlertsError,
}) => {
  const isFounder = isFounderUser(authUser);

  const [authBusy, setAuthBusy] = useState(false);
  const [authMsg, setAuthMsg] = useState<string | null>(null);

  const [statusFilter, setStatusFilter] = useState<StatusFilter>('active');
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedAlertId, setSelectedAlertId] = useState<string | null>(null);

  const [notesDraft, setNotesDraft] = useState('');
  const [savingAction, setSavingAction] = useState(false);
  const [actionBanner, setActionBanner] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Founder test / field alert modal
  const [isManualModalOpen, setIsManualModalOpen] = useState(false);
  const [manualCategory, setManualCategory] = useState<DistressCategory>('hunger');
  const [manualSeverity, setManualSeverity] = useState<DistressSeverity>('high');
  const [manualStudentName, setManualStudentName] = useState('');
  const [manualSchool, setManualSchool] = useState('');
  const [manualLocation, setManualLocation] = useState('');
  const [manualContact, setManualContact] = useState('');
  const [manualMessage, setManualMessage] = useState('');
  const [manualSubmitting, setManualSubmitting] = useState(false);

  const handleFounderSignIn = async () => {
    setAuthBusy(true);
    setAuthMsg(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err: any) {
      setAuthMsg(err?.message || 'Google Sign-In was cancelled or failed.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    setAuthBusy(true);
    setAuthMsg(null);
    try {
      await signOut(auth);
    } catch (err: any) {
      setAuthMsg(err?.message || 'Unable to sign out right now.');
    } finally {
      setAuthBusy(false);
    }
  };

  const kpis = useMemo(() => {
    let activeCount = 0;
    let dangerCriticalCount = 0;
    let hungerCount = 0;
    let financialOrHelpedCount = 0;
    let resolvedCount = 0;

    for (const item of alerts) {
      const isActive = item.status === 'new' || item.status === 'in-progress';
      if (isActive) {
        activeCount += 1;
        if (item.category === 'danger' || item.severity === 'critical') {
          dangerCriticalCount += 1;
        }
        if (item.category === 'hunger' || item.category === 'mixed') {
          hungerCount += 1;
        }
        if (item.category === 'financial' || item.category === 'mixed') {
          financialOrHelpedCount += 1;
        }
      }
      if (item.status === 'resolved') {
        resolvedCount += 1;
      }
    }

    return {
      activeCount,
      dangerCriticalCount,
      hungerCount,
      financialActiveCount: financialOrHelpedCount,
      resolvedCount,
    };
  }, [alerts]);

  const filteredAlerts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return alerts.filter((item) => {
      if (statusFilter === 'active') {
        if (item.status !== 'new' && item.status !== 'in-progress') return false;
      } else if (statusFilter !== 'all' && item.status !== statusFilter) {
        return false;
      }

      if (categoryFilter !== 'all' && item.category !== categoryFilter) {
        return false;
      }

      if (!q) return true;
      return (
        item.studentName.toLowerCase().includes(q) ||
        item.studentEmail.toLowerCase().includes(q) ||
        (item.schoolName || '').toLowerCase().includes(q) ||
        (item.locationHint || '').toLowerCase().includes(q) ||
        (item.contactHint || '').toLowerCase().includes(q) ||
        item.messageText.toLowerCase().includes(q)
      );
    });
  }, [alerts, statusFilter, categoryFilter, searchQuery]);

  const selectedAlert = useMemo(() => {
    if (filteredAlerts.length === 0) return null;
    if (selectedAlertId) {
      const found = filteredAlerts.find((a) => a.id === selectedAlertId);
      if (found) return found;
    }
    return filteredAlerts[0];
  }, [filteredAlerts, selectedAlertId]);

  useEffect(() => {
    if (selectedAlert) {
      setNotesDraft(selectedAlert.founderNotes || '');
      setConfirmDeleteId(null);
    } else {
      setNotesDraft('');
    }
  }, [selectedAlert?.id]);

  const handleStatusUpdate = async (alert: DistressAlert, nextStatus: DistressStatus) => {
    if (!authUser || !isFounder) return;
    setSavingAction(true);
    setActionBanner(null);
    try {
      await updateDistressAlertByFounder(authUser, alert.id, {
        status: nextStatus,
        founderNotes: notesDraft,
      });
      setActionBanner(`Updated case for ${alert.studentName} to "${STATUS_META[nextStatus].label}".`);
    } catch (err: any) {
      setActionBanner(err?.message || 'Unable to update alert right now.');
    } finally {
      setSavingAction(false);
    }
  };

  const handleSaveNotesOnly = async (alert: DistressAlert) => {
    if (!authUser || !isFounder) return;
    setSavingAction(true);
    setActionBanner(null);
    try {
      await updateDistressAlertByFounder(authUser, alert.id, {
        status: alert.status,
        founderNotes: notesDraft,
      });
      setActionBanner(`Saved outreach notes for ${alert.studentName}.`);
    } catch (err: any) {
      setActionBanner(err?.message || 'Unable to save notes right now.');
    } finally {
      setSavingAction(false);
    }
  };

  const handleDelete = async (alert: DistressAlert) => {
    setSavingAction(true);
    setActionBanner(null);
    try {
      await deleteDistressAlert(alert.id);
      setConfirmDeleteId(null);
      setActionBanner(`Deleted distress record for ${alert.studentName}.`);
    } catch (err: any) {
      setActionBanner(err?.message || 'Unable to delete record.');
    } finally {
      setSavingAction(false);
    }
  };

  const handleCreateManualCase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authUser || !isFounder) return;
    const cleanMessage = manualMessage.trim();
    if (!cleanMessage) return;

    setManualSubmitting(true);
    setActionBanner(null);
    try {
      const newId = await createDistressAlert(authUser, {
        studentName: manualStudentName.trim() || 'Community Field Case',
        gradeLevel: 'unknown',
        schoolName: manualSchool.trim(),
        category: manualCategory,
        severity: manualSeverity,
        source: 'direct-help-form',
        messageText: cleanMessage,
        matchedSignals: 'founder-logged case',
        locationHint: manualLocation.trim(),
        contactHint: manualContact.trim(),
      });
      setSelectedAlertId(newId || null);
      setStatusFilter('active');
      setCategoryFilter('all');
      setManualStudentName('');
      setManualSchool('');
      setManualLocation('');
      setManualContact('');
      setManualMessage('');
      setIsManualModalOpen(false);
      setActionBanner('New urgent case logged to Founder Distress Console.');
    } catch (err: any) {
      setActionBanner(err?.message || 'Unable to log case.');
    } finally {
      setManualSubmitting(false);
    }
  };

  if (authLoading) {
    return (
      <div className="max-w-4xl mx-auto my-6 bg-white border border-stone-200 rounded-2xl p-8 text-center">
        <p className="text-sm font-semibold text-stone-600">Checking founder session...</p>
      </div>
    );
  }

  if (!isFounder) {
    return (
      <div className="max-w-2xl mx-auto my-6 bg-white border border-stone-200 rounded-2xl p-6 sm:p-8 shadow-xs space-y-5">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
            <ShieldAlert size={22} />
          </div>
          <div>
            <h2 className="text-xl font-black text-stone-900">Founder Distress Console</h2>
            <p className="text-xs sm:text-sm text-stone-600 mt-1 leading-relaxed">
              This private console receives real-time student distress alerts for hunger, physical danger,
              and severe financial emergencies so Founder <strong>{OFFICIAL_OWNER.fullName}</strong> can
              reach out and arrange assistance.
            </p>
          </div>
        </div>

        <div className="bg-stone-50 border border-stone-200 rounded-xl p-4 text-xs text-stone-700 space-y-1.5">
          <p className="font-bold text-stone-900">Authorized Founder Email:</p>
          <p className="font-mono text-stone-800">{FOUNDER_EMAIL}</p>
          {authUser && (
            <p className="text-rose-700 font-semibold pt-1">
              Currently signed in as: {authUser.email || 'Unknown user'} (not authorized for admin inbox).
            </p>
          )}
        </div>

        {authMsg && (
          <div className="bg-rose-50 border border-rose-200 text-rose-800 rounded-xl px-4 py-2.5 text-xs font-semibold">
            {authMsg}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleFounderSignIn}
            disabled={authBusy}
            className="inline-flex items-center gap-2 bg-stone-900 hover:bg-stone-800 text-white font-bold text-xs sm:text-sm px-4 py-2.5 rounded-xl transition cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            <LogIn size={16} />
            <span>Sign in as Founder with Google</span>
          </button>

          {authUser && (
            <button
              type="button"
              onClick={handleSignOut}
              disabled={authBusy}
              className="inline-flex items-center gap-2 bg-white hover:bg-stone-100 text-stone-700 border border-stone-300 font-bold text-xs sm:text-sm px-4 py-2.5 rounded-xl transition cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              <LogOut size={16} />
              <span>Sign Out</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto my-3 space-y-4">
      {/* Header Bar */}
      <div className="bg-white border border-stone-200 rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center shrink-0">
            <ShieldAlert size={22} />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg sm:text-xl font-black text-stone-900">
                Founder Distress Triage Console
              </h2>
              <span className="inline-flex items-center gap-1 bg-emerald-50 text-emerald-800 border border-emerald-200 text-[11px] font-bold px-2.5 py-0.5 rounded-full">
                <ShieldCheck size={12} /> Verified Founder: {authUser?.email}
              </span>
            </div>
            <p className="text-xs text-stone-600 mt-0.5">
              Live inbox for student hunger, safety/danger, and unusual financial crisis chats flagged by Sir Lax.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIsManualModalOpen(true)}
            className="inline-flex items-center gap-1.5 bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs px-3.5 py-2 rounded-xl transition cursor-pointer whitespace-nowrap shrink-0 shadow-xs"
          >
            <Plus size={14} />
            <span>Log Test / Field Case</span>
          </button>

          <button
            type="button"
            onClick={handleSignOut}
            disabled={authBusy}
            className="inline-flex items-center gap-1.5 bg-stone-100 hover:bg-stone-200 text-stone-700 font-bold text-xs px-3 py-2 rounded-xl transition cursor-pointer whitespace-nowrap shrink-0"
          >
            <LogOut size={14} />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white border border-stone-200 rounded-2xl p-4">
          <p className="text-xs font-semibold text-stone-500">Active Alerts</p>
          <p className="text-2xl font-black text-stone-900 mt-1 tabular-nums">{kpis.activeCount}</p>
          <p className="text-[11px] text-stone-500 mt-0.5">New or in-progress outreach</p>
        </div>

        <div className="bg-white border border-rose-200 rounded-2xl p-4">
          <p className="text-xs font-semibold text-rose-700">Danger / Critical</p>
          <p className="text-2xl font-black text-rose-700 mt-1 tabular-nums">{kpis.dangerCriticalCount}</p>
          <p className="text-[11px] text-stone-500 mt-0.5">Immediate safety attention</p>
        </div>

        <div className="bg-white border border-amber-200 rounded-2xl p-4">
          <p className="text-xs font-semibold text-amber-800">Hunger / No Food</p>
          <p className="text-2xl font-black text-amber-800 mt-1 tabular-nums">{kpis.hungerCount}</p>
          <p className="text-[11px] text-stone-500 mt-0.5">Meal or food relief needed</p>
        </div>

        <div className="bg-white border border-emerald-200 rounded-2xl p-4">
          <p className="text-xs font-semibold text-emerald-800">Financial Active / Helped</p>
          <p className="text-2xl font-black text-emerald-800 mt-1 tabular-nums">
            {kpis.financialActiveCount} <span className="text-sm font-bold text-stone-400">/</span> {kpis.resolvedCount}
          </p>
          <p className="text-[11px] text-stone-500 mt-0.5">Active hardship / resolved total</p>
        </div>
      </div>

      {/* Feedback / Error Bars */}
      {alertsError && (
        <div className="bg-rose-50 border border-rose-200 text-rose-900 rounded-xl px-4 py-2.5 text-xs font-semibold flex items-center justify-between gap-2">
          <span>{alertsError}</span>
          {onClearAlertsError && (
            <button
              type="button"
              onClick={onClearAlertsError}
              className="text-rose-700 hover:text-rose-950 font-bold cursor-pointer"
            >
              Dismiss
            </button>
          )}
        </div>
      )}

      {actionBanner && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-xl px-4 py-2.5 text-xs font-semibold flex items-center justify-between gap-2">
          <span>{actionBanner}</span>
          <button
            type="button"
            onClick={() => setActionBanner(null)}
            className="text-emerald-700 hover:text-emerald-950 font-bold cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Filter & Search Toolbar */}
      <div className="bg-white border border-stone-200 rounded-2xl p-3 sm:p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'active', label: 'Active Queue' },
              { id: 'new', label: 'New' },
              { id: 'in-progress', label: 'In Progress' },
              { id: 'resolved', label: 'Helped' },
              { id: 'all', label: 'All' },
            ] as Array<{ id: StatusFilter; label: string }>
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setStatusFilter(item.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer whitespace-nowrap shrink-0 ${
                statusFilter === item.id
                  ? 'bg-stone-900 text-white'
                  : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
              }`}
            >
              {item.label}
            </button>
          ))}

          <span className="h-4 w-px bg-stone-200 mx-1 hidden sm:inline-block" />

          {(
            [
              { id: 'all', label: 'All Needs' },
              { id: 'danger', label: 'Danger' },
              { id: 'hunger', label: 'Hunger' },
              { id: 'financial', label: 'Financial' },
              { id: 'mixed', label: 'Mixed' },
            ] as Array<{ id: CategoryFilter; label: string }>
          ).map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategoryFilter(cat.id)}
              className={`px-2.5 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer whitespace-nowrap shrink-0 ${
                categoryFilter === cat.id
                  ? 'bg-amber-500 text-white'
                  : 'bg-amber-50 text-amber-900 hover:bg-amber-100'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        <div className="relative w-full lg:w-72 shrink-0">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search name, school, message..."
            className="w-full bg-stone-50 border border-stone-200 rounded-xl pl-8 pr-3 py-1.5 text-xs text-stone-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
          />
        </div>
      </div>

      {/* Master-Detail Inbox */}
      {alertsLoading ? (
        <div className="bg-white border border-stone-200 rounded-2xl p-10 text-center text-sm text-stone-600 font-semibold">
          Loading student distress alerts...
        </div>
      ) : filteredAlerts.length === 0 ? (
        <div className="bg-white border border-stone-200 rounded-2xl p-10 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-stone-100 text-stone-500 flex items-center justify-center mx-auto">
            <HeartHandshake size={24} />
          </div>
          <h3 className="text-base font-bold text-stone-900">
            {alerts.length === 0
              ? 'No distress chats have been flagged yet'
              : 'No alerts match the current filter'}
          </h3>
          <p className="text-xs text-stone-600 max-w-md mx-auto leading-relaxed">
            {alerts.length === 0
              ? 'Whenever a signed-in learner writes about hunger, physical danger, or severe financial hardship in Chat Sir Lax or submits the Help Form, their alert appears here in real time.'
              : 'Try switching back to All Needs or Active Queue, or clear the search box.'}
          </p>
          <div className="flex items-center justify-center gap-2 pt-1">
            {alerts.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setStatusFilter('all');
                  setCategoryFilter('all');
                  setSearchQuery('');
                }}
                className="bg-stone-900 text-white text-xs font-bold px-3.5 py-2 rounded-xl cursor-pointer whitespace-nowrap shrink-0"
              >
                Reset Filters
              </button>
            )}
            <button
              type="button"
              onClick={() => setIsManualModalOpen(true)}
              className="bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold px-3.5 py-2 rounded-xl cursor-pointer whitespace-nowrap shrink-0"
            >
              Log Test Case
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Left Queue */}
          <div className="lg:col-span-5 bg-white border border-stone-200 rounded-2xl overflow-hidden">
            <div className="px-4 py-2.5 bg-stone-50 border-b border-stone-200 flex items-center justify-between text-xs font-bold text-stone-700">
              <span>Distress Queue</span>
              <span className="tabular-nums text-stone-500">{filteredAlerts.length} shown</span>
            </div>

            <div className="divide-y divide-stone-100 max-h-[580px] overflow-y-auto">
              {filteredAlerts.map((item) => {
                const catMeta = CATEGORY_META[item.category];
                const sevMeta = SEVERITY_META[item.severity];
                const statusMeta = STATUS_META[item.status];
                const CatIcon = catMeta.icon;
                const isSelected = selectedAlert?.id === item.id;

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedAlertId(item.id)}
                    className={`w-full text-left p-3.5 transition cursor-pointer ${
                      isSelected ? 'bg-amber-50/90 ring-1 ring-inset ring-amber-300' : 'hover:bg-stone-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span
                          className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full whitespace-nowrap ${catMeta.chipClass}`}
                        >
                          <CatIcon size={11} />
                          {catMeta.label}
                        </span>
                        <span
                          className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md whitespace-nowrap ${sevMeta.chipClass}`}
                        >
                          {sevMeta.label}
                        </span>
                      </div>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full whitespace-nowrap ${statusMeta.chipClass}`}
                      >
                        {statusMeta.label}
                      </span>
                    </div>

                    <div className="flex items-baseline justify-between gap-2">
                      <p className="text-sm font-bold text-stone-900 truncate">{item.studentName}</p>
                      <span className="text-[11px] text-stone-400 tabular-nums shrink-0">
                        {item.createdAtLabel}
                      </span>
                    </div>

                    <p className="text-xs text-stone-600 line-clamp-2 mt-1 leading-relaxed">
                      {item.messageText}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Detail & Triage Panel */}
          {selectedAlert && (
            <div className="lg:col-span-7 bg-white border border-stone-200 rounded-2xl p-4 sm:p-5 space-y-4">
              {/* Top Title & Meta */}
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-stone-100 pb-3.5">
                <div>
                  <div className="flex flex-wrap items-center gap-1.5 mb-1.5">
                    <span
                      className={`inline-flex items-center gap-1 text-xs font-bold px-2.5 py-0.5 rounded-full ${
                        CATEGORY_META[selectedAlert.category].chipClass
                      }`}
                    >
                      {CATEGORY_META[selectedAlert.category].label}
                    </span>
                    <span
                      className={`text-xs font-bold px-2 py-0.5 rounded-md ${
                        SEVERITY_META[selectedAlert.severity].chipClass
                      }`}
                    >
                      {SEVERITY_META[selectedAlert.severity].label} Priority
                    </span>
                    <span
                      className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${
                        STATUS_META[selectedAlert.status].chipClass
                      }`}
                    >
                      {STATUS_META[selectedAlert.status].label}
                    </span>
                  </div>
                  <h3 className="text-lg font-black text-stone-900">{selectedAlert.studentName}</h3>
                  <p className="text-xs text-stone-500">
                    {GRADE_LABELS[selectedAlert.gradeLevel] || selectedAlert.gradeLevel} &bull;{' '}
                    {selectedAlert.source === 'chat-auto'
                      ? 'Auto-flagged from Sir Lax Chat'
                      : 'Submitted via Urgent Help Form'}
                  </p>
                </div>

                <div className="text-right text-[11px] text-stone-500 tabular-nums">
                  <div className="flex items-center justify-end gap-1">
                    <Clock size={12} /> Received: {selectedAlert.createdAtLabel}
                  </div>
                  <div className="mt-0.5">Updated: {selectedAlert.updatedAtLabel}</div>
                </div>
              </div>

              {/* Message Content */}
              <div className="bg-stone-50 border border-stone-200 rounded-xl p-3.5 space-y-1.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-stone-500">
                  Learner Message / Situation
                </p>
                <p className="text-sm text-stone-900 whitespace-pre-line leading-relaxed select-text">
                  {selectedAlert.messageText}
                </p>
                {selectedAlert.matchedSignals && (
                  <p className="text-[11px] text-stone-500 pt-1">
                    Detected cues: <span className="font-semibold text-stone-700">{selectedAlert.matchedSignals}</span>
                  </p>
                )}
              </div>

              {/* Contact & Context Details */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                <div className="bg-stone-50 border border-stone-200 rounded-xl p-3 flex items-start gap-2">
                  <Mail size={14} className="text-amber-700 shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold text-stone-500">Verified Student Email</p>
                    <p className="font-semibold text-stone-900 break-all">{selectedAlert.studentEmail}</p>
                  </div>
                </div>

                <div className="bg-stone-50 border border-stone-200 rounded-xl p-3 flex items-start gap-2">
                  <School size={14} className="text-amber-700 shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold text-stone-500">School / University</p>
                    <p className="font-semibold text-stone-900">
                      {selectedAlert.schoolName || 'Not specified'}
                    </p>
                  </div>
                </div>

                <div className="bg-stone-50 border border-stone-200 rounded-xl p-3 flex items-start gap-2">
                  <MapPin size={14} className="text-amber-700 shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold text-stone-500">Location / Barangay Hint</p>
                    <p className="font-semibold text-stone-900">
                      {selectedAlert.locationHint || 'Not yet shared'}
                    </p>
                  </div>
                </div>

                <div className="bg-stone-50 border border-stone-200 rounded-xl p-3 flex items-start gap-2">
                  <Phone size={14} className="text-amber-700 shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold text-stone-500">Contact / Trusted Adult Hint</p>
                    <p className="font-semibold text-stone-900">
                      {selectedAlert.contactHint || 'Use verified Google email above'}
                    </p>
                  </div>
                </div>
              </div>

              {(selectedAlert.category === 'danger' || selectedAlert.severity === 'critical') && (
                <div className="bg-rose-50 border border-rose-200 rounded-xl p-3 text-xs text-rose-900">
                  <strong>Urgent Safety Protocol:</strong> If the student is in immediate danger, coordinate
                  with local Barangay/PNP Desk, dial <strong>911</strong>, or DSWD Crisis Line{' '}
                  <strong>1343 / (02) 8931-8101</strong> alongside direct outreach.
                </div>
              )}

              {/* Founder Outreach Notes */}
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-stone-800">
                  Founder Outreach Notes &amp; Action Plan
                </label>
                <textarea
                  rows={3}
                  maxLength={1000}
                  value={notesDraft}
                  onChange={(e) => setNotesDraft(e.target.value)}
                  placeholder="Record how you plan to help (e.g., food pack drop-off, GCash meal support, barangay referral, scholarship aid)..."
                  className="w-full bg-white border border-stone-300 rounded-xl p-3 text-xs text-stone-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
                <div className="flex items-center justify-between text-[11px] text-stone-400 tabular-nums">
                  <span>Only visible to Founder ({FOUNDER_EMAIL})</span>
                  <span>{notesDraft.length}/1000</span>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-stone-100">
                <div className="flex flex-wrap items-center gap-2">
                  <a
                    href={`mailto:${encodeURIComponent(
                      selectedAlert.studentEmail
                    )}?subject=${encodeURIComponent(
                      'Chat Sir Lax Support — Checking in on you'
                    )}&body=${encodeURIComponent(
                      `Hi ${selectedAlert.studentName},\n\nThis is ${OFFICIAL_OWNER.fullName}, founder of Chat Sir Lax. I received an urgent alert about your situation and want to see how we can help you right now.\n\nPlease reply with your barangay/location and the best way to reach you or a trusted adult.\n\nStay strong,\n${OFFICIAL_OWNER.fullName}`
                    )}`}
                    className="inline-flex items-center gap-1.5 bg-stone-900 hover:bg-stone-800 text-white text-xs font-bold px-3.5 py-2 rounded-xl transition whitespace-nowrap shrink-0"
                  >
                    <Mail size={14} />
                    <span>Email Student</span>
                  </a>

                  <button
                    type="button"
                    disabled={savingAction}
                    onClick={() => handleSaveNotesOnly(selectedAlert)}
                    className="inline-flex items-center gap-1.5 bg-stone-100 hover:bg-stone-200 text-stone-800 text-xs font-bold px-3 py-2 rounded-xl transition cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
                  >
                    <span>Save Notes</span>
                  </button>

                  {selectedAlert.status !== 'in-progress' && (
                    <button
                      type="button"
                      disabled={savingAction}
                      onClick={() => handleStatusUpdate(selectedAlert, 'in-progress')}
                      className="inline-flex items-center gap-1.5 bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold px-3 py-2 rounded-xl transition cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
                    >
                      <Clock size={14} />
                      <span>Mark In Progress</span>
                    </button>
                  )}

                  {selectedAlert.status !== 'resolved' && (
                    <button
                      type="button"
                      disabled={savingAction}
                      onClick={() => handleStatusUpdate(selectedAlert, 'resolved')}
                      className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-3 py-2 rounded-xl transition cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
                    >
                      <CheckCircle2 size={14} />
                      <span>Mark Helped</span>
                    </button>
                  )}

                  {selectedAlert.status !== 'archived' && (
                    <button
                      type="button"
                      disabled={savingAction}
                      onClick={() => handleStatusUpdate(selectedAlert, 'archived')}
                      className="inline-flex items-center gap-1.5 bg-stone-200 hover:bg-stone-300 text-stone-800 text-xs font-bold px-3 py-2 rounded-xl transition cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
                    >
                      <Archive size={14} />
                      <span>Archive</span>
                    </button>
                  )}
                </div>

                {/* Delete with inline confirmation */}
                <div>
                  {confirmDeleteId === selectedAlert.id ? (
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={savingAction}
                        onClick={() => handleDelete(selectedAlert)}
                        className="bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold px-3 py-1.5 rounded-lg cursor-pointer whitespace-nowrap shrink-0"
                      >
                        Confirm Delete
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="bg-stone-100 text-stone-700 text-xs font-bold px-2.5 py-1.5 rounded-lg cursor-pointer whitespace-nowrap shrink-0"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(selectedAlert.id)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-stone-500 hover:text-rose-700 px-2 py-1.5 rounded-lg cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <Trash2 size={13} />
                      <span>Delete</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Manual / Test Case Modal */}
      {isManualModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-5 sm:p-6 space-y-4 shadow-xl border border-stone-200">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-stone-900">Log Test or Field Distress Case</h3>
              <button
                type="button"
                onClick={() => setIsManualModalOpen(false)}
                className="text-stone-400 hover:text-stone-700 p-1 cursor-pointer"
                aria-label="Close modal"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCreateManualCase} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-stone-700 mb-1">Distress Category</label>
                  <select
                    value={manualCategory}
                    onChange={(e) => setManualCategory(e.target.value as DistressCategory)}
                    className="w-full border border-stone-300 rounded-xl px-3 py-2 font-semibold bg-white"
                  >
                    <option value="hunger">Hunger / No Food</option>
                    <option value="danger">Danger / Safety</option>
                    <option value="financial">Unusual Financial Problem</option>
                    <option value="mixed">Multiple Urgent Needs</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-stone-700 mb-1">Priority Severity</label>
                  <select
                    value={manualSeverity}
                    onChange={(e) => setManualSeverity(e.target.value as DistressSeverity)}
                    className="w-full border border-stone-300 rounded-xl px-3 py-2 font-semibold bg-white"
                  >
                    <option value="critical">Critical</option>
                    <option value="high">High</option>
                    <option value="medium">Medium</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-stone-700 mb-1">Student / Beneficiary Name</label>
                  <input
                    type="text"
                    maxLength={60}
                    value={manualStudentName}
                    onChange={(e) => setManualStudentName(e.target.value)}
                    placeholder="e.g., Juan Dela Cruz"
                    className="w-full border border-stone-300 rounded-xl px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-bold text-stone-700 mb-1">School / Barangay</label>
                  <input
                    type="text"
                    maxLength={100}
                    value={manualSchool}
                    onChange={(e) => setManualSchool(e.target.value)}
                    placeholder="Optional school or barangay"
                    className="w-full border border-stone-300 rounded-xl px-3 py-2"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-stone-700 mb-1">Location Hint</label>
                  <input
                    type="text"
                    maxLength={150}
                    value={manualLocation}
                    onChange={(e) => setManualLocation(e.target.value)}
                    placeholder="Barangay / City"
                    className="w-full border border-stone-300 rounded-xl px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-bold text-stone-700 mb-1">Contact Number / Handle</label>
                  <input
                    type="text"
                    maxLength={120}
                    value={manualContact}
                    onChange={(e) => setManualContact(e.target.value)}
                    placeholder="Optional mobile or contact"
                    className="w-full border border-stone-300 rounded-xl px-3 py-2"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-stone-700 mb-1">
                  Urgent Situation Details <span className="text-rose-600">*</span>
                </label>
                <textarea
                  rows={3}
                  required
                  maxLength={4000}
                  value={manualMessage}
                  onChange={(e) => setManualMessage(e.target.value)}
                  placeholder="Describe the hunger, safety threat, or financial crisis..."
                  className="w-full border border-stone-300 rounded-xl px-3 py-2"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsManualModalOpen(false)}
                  className="bg-stone-100 hover:bg-stone-200 text-stone-700 font-bold px-4 py-2 rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={manualSubmitting || !manualMessage.trim()}
                  className="bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white font-bold px-4 py-2 rounded-xl cursor-pointer"
                >
                  {manualSubmitting ? 'Saving...' : 'Save Distress Alert'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
