import React, { useState, useRef, useEffect, useCallback } from 'react';
import { getApiBaseUrl } from '../services/chatService';
import confetti from 'canvas-confetti';
import phElementaryChildrenImg from '../assets/images/ph_elementary_children_1795703285063.jpg';
import phBarangayFeedingImg from '../assets/images/ph_barangay_feeding_1795703286990.jpg';
import phHighschoolStudentsImg from '../assets/images/ph_highschool_students_1795703287012.jpg';
import phCollegeScholarsImg from '../assets/images/ph_college_scholars_1795703286889.jpg';
import {
  HeartHandshake,
  Sparkles,
  X,
  CheckCircle2,
  ExternalLink,
  UtensilsCrossed,
  Cpu,
  UserCheck,
  PlayCircle,
  Gift,
  Smartphone,
  QrCode,
  CreditCard,
  Landmark,
  PackageOpen,
  Wallet,
  Heart,
  GripVertical,
  Mail,
} from 'lucide-react';
import { OFFICIAL_OWNER } from '../config/ownerConfig';

interface DancingDonationBoxProps {
  onDonationRecorded?: (mealsEstimate: number) => void;
  onWatchAd: () => void;
}

type DonationMethodId = 'gcash' | 'paymaya' | 'qrph' | 'dob' | 'card' | 'in-kind';

interface DonationResult {
  mode: 'checkout' | 'pledge';
  paymentMethod?: DonationMethodId;
  checkoutUrl: string | null;
  referenceId: string;
  notice?: string;
  allocation: {
    totalPhp: number;
    geminiAiPhp: number;
    creatorSharePhp: number;
    studentFundPhp: number;
  };
}

const STUDENT_STORIES = [
  {
    id: 'feeding',
    img: phBarangayFeedingImg,
    title: 'Hot Lugaw & Egg Feeding',
    subtitle: 'Barangay kids lining up before class so nobody studies on an empty stomach.',
  },
  {
    id: 'elementary',
    img: phElementaryChildrenImg,
    title: 'Sharing One Phone to Learn',
    subtitle: 'Elementary learners huddling over borrowed phones, paper, and pencils.',
  },
  {
    id: 'highschool',
    img: phHighschoolStudentsImg,
    title: 'Public High School Achievers',
    subtitle: 'Teens solving algebra and science projects with recycled bottles & grit.',
  },
  {
    id: 'college',
    img: phCollegeScholarsImg,
    title: 'Night-Time Working Scholars',
    subtitle: 'College youth reviewing under street bulbs while stretching every peso.',
  },
];

const PAYMENT_OPTIONS: Array<{
  id: DonationMethodId;
  label: string;
  sublabel: string;
  icon: React.ReactNode;
  badgeColor: string;
}> = [
  {
    id: 'gcash',
    label: 'GCash',
    sublabel: 'Instant auto-split',
    icon: <Smartphone size={15} className="text-sky-600" />,
    badgeColor: 'border-sky-200 bg-sky-50 text-sky-900',
  },
  {
    id: 'paymaya',
    label: 'Maya',
    sublabel: 'Maya e-wallet',
    icon: <Wallet size={15} className="text-emerald-600" />,
    badgeColor: 'border-emerald-200 bg-emerald-50 text-emerald-900',
  },
  {
    id: 'qrph',
    label: 'QR Ph / Any Wallet',
    sublabel: 'SeaBank, GoTyme, ShopeePay',
    icon: <QrCode size={15} className="text-rose-600" />,
    badgeColor: 'border-rose-200 bg-rose-50 text-rose-900',
  },
  {
    id: 'dob',
    label: 'Online Banking',
    sublabel: 'BPI, UnionBank, BDO',
    icon: <Landmark size={15} className="text-indigo-600" />,
    badgeColor: 'border-indigo-200 bg-indigo-50 text-indigo-900',
  },
  {
    id: 'card',
    label: 'Credit / Debit Card',
    sublabel: 'Visa & Mastercard (OFW/Intl)',
    icon: <CreditCard size={15} className="text-amber-600" />,
    badgeColor: 'border-amber-200 bg-amber-50 text-amber-900',
  },
  {
    id: 'in-kind',
    label: 'Rice / Supplies',
    sublabel: 'Notebooks, pens, food packs',
    icon: <PackageOpen size={15} className="text-teal-600" />,
    badgeColor: 'border-teal-200 bg-teal-50 text-teal-900',
  },
];

export const DancingDonationBox: React.FC<DancingDonationBoxProps> = ({
  onDonationRecorded,
  onWatchAd,
}) => {
  const [dismissed, setDismissed] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedMethod, setSelectedMethod] = useState<DonationMethodId>('gcash');
  const [amountInput, setAmountInput] = useState<string>('20');
  const [donorName, setDonorName] = useState('');
  const [note, setNote] = useState('');
  const [activeStoryIndex, setActiveStoryIndex] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<DonationResult | null>(null);

  const parsedAmount = Number(amountInput);
  const amountPhp = Number.isFinite(parsedAmount) ? parsedAmount : 0;

  const [position, setPosition] = useState<{ x: number; y: number } | null>(() => {
    if (typeof window === 'undefined') return null;
    try {
      const raw = localStorage.getItem('csl_donate_box_pos');
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (typeof parsed?.x === 'number' && typeof parsed?.y === 'number') {
        return { x: parsed.x, y: parsed.y };
      }
    } catch {}
    return null;
  });
  const [isDragging, setIsDragging] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const dragStateRef = useRef<{
    active: boolean;
    pointerId: number | null;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    moved: boolean;
  }>({
    active: false,
    pointerId: null,
    startX: 0,
    startY: 0,
    originX: 0,
    originY: 0,
    moved: false,
  });

  const clampToViewport = useCallback((x: number, y: number) => {
    if (typeof window === 'undefined') return { x, y };
    const rect = containerRef.current?.getBoundingClientRect();
    const width = rect?.width || 220;
    const height = rect?.height || 58;
    const pad = 8;
    const maxX = Math.max(pad, window.innerWidth - width - pad);
    const maxY = Math.max(pad, window.innerHeight - height - pad);
    return {
      x: Math.min(Math.max(pad, x), maxX),
      y: Math.min(Math.max(pad, y), maxY),
    };
  }, []);

  useEffect(() => {
    if (!position) return;
    const handleResize = () => {
      setPosition((prev) => {
        if (!prev) return prev;
        const clamped = clampToViewport(prev.x, prev.y);
        try {
          localStorage.setItem('csl_donate_box_pos', JSON.stringify(clamped));
        } catch {}
        return clamped;
      });
    };
    window.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', handleResize);
    handleResize();
    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('orientationchange', handleResize);
    };
  }, [clampToViewport, position !== null]);

  useEffect(() => {
    const handlePointerMove = (e: PointerEvent) => {
      const st = dragStateRef.current;
      if (!st.active || (st.pointerId !== null && e.pointerId !== st.pointerId)) return;

      const dx = e.clientX - st.startX;
      const dy = e.clientY - st.startY;
      if (!st.moved && Math.hypot(dx, dy) > 6) {
        st.moved = true;
        setIsDragging(true);
      }

      if (st.moved) {
        const clamped = clampToViewport(st.originX + dx, st.originY + dy);
        setPosition(clamped);
      }
    };

    const handlePointerEnd = (e: PointerEvent) => {
      const st = dragStateRef.current;
      if (!st.active || (st.pointerId !== null && e.pointerId !== st.pointerId)) return;
      const didMove = st.moved;
      st.active = false;
      st.pointerId = null;
      setIsDragging(false);

      if (didMove) {
        setPosition((prev) => {
          if (prev) {
            try {
              localStorage.setItem('csl_donate_box_pos', JSON.stringify(prev));
            } catch {}
          }
          return prev;
        });
        // Keep st.moved true briefly so the trailing click event after drag is ignored
        setTimeout(() => {
          dragStateRef.current.moved = false;
        }, 80);
      } else {
        st.moved = false;
      }
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerup', handlePointerEnd);
    window.addEventListener('pointercancel', handlePointerEnd);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerEnd);
      window.removeEventListener('pointercancel', handlePointerEnd);
    };
  }, [clampToViewport]);

  const handleBoxPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    const rect = containerRef.current?.getBoundingClientRect();
    const originX = position ? position.x : rect ? rect.left : window.innerWidth - 230;
    const originY = position ? position.y : rect ? rect.top : window.innerHeight - 130;

    dragStateRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originX,
      originY,
      moved: false,
    };
  };

  useEffect(() => {
    const handleOpenFromExternal = () => {
      setError(null);
      setResult(null);
      setIsModalOpen(true);
    };
    window.addEventListener('csl-open-donation-box', handleOpenFromExternal);
    return () => window.removeEventListener('csl-open-donation-box', handleOpenFromExternal);
  }, []);

  if (dismissed && !isModalOpen) return null;

  const validAmount = Number.isFinite(amountPhp) && amountPhp >= 1 ? amountPhp : 1;
  const geminiShare = Math.round(validAmount * 0.05 * 100) / 100;
  const creatorShare = Math.round(validAmount * 0.20 * 100) / 100;
  const studentShare = Math.round((validAmount - geminiShare - creatorShare) * 100) / 100;

  const handleOpenModal = () => {
    if (dragStateRef.current.moved) return;
    setError(null);
    setResult(null);
    setIsModalOpen(true);
  };

  const handleDonateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    if (!Number.isFinite(amountPhp) || amountPhp < 1 || amountPhp > 100000) {
      setError('Please enter an amount between ₱1 and ₱100,000.');
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch(`${getApiBaseUrl()}/api/donate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amountPhp,
          paymentMethod: selectedMethod,
          donorName: donorName.trim() || undefined,
          note: note.trim() || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.error || 'Could not process support request right now.');
      }
      setResult(data as DonationResult);

      if (onDonationRecorded) {
        const mealsCredit = Math.max(1, Math.floor((amountPhp * 0.75) / 25));
        onDonationRecorded(mealsCredit);
      }

      try {
        confetti({
          particleCount: 75,
          spread: 70,
          origin: { y: 0.7 },
          colors: ['#ef4444', '#f59e0b', '#10b981', '#3b82f6'],
        });
      } catch (_) {}
    } catch (err: any) {
      setError(err?.message || 'Unable to connect right now. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const activeStory = STUDENT_STORIES[activeStoryIndex];

  return (
    <>
      {/* Small Dancing Floating Donation Box (Movable Anywhere) */}
      {!dismissed && (
        <div
          ref={containerRef}
          onPointerDown={handleBoxPointerDown}
          style={position ? { left: `${position.x}px`, top: `${position.y}px` } : undefined}
          className={`fixed z-30 flex items-end gap-1 touch-none select-none ${
            position
              ? ''
              : 'bottom-[calc(4.1rem+env(safe-area-inset-bottom))] sm:bottom-[calc(4.7rem+env(safe-area-inset-bottom))] right-2.5 sm:right-3'
          }`}
        >
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => setDismissed(true)}
            className="w-5 h-5 rounded-full bg-stone-800/80 hover:bg-stone-900 text-white flex items-center justify-center shadow cursor-pointer mb-11"
            title="Hide donation box"
            aria-label="Hide donation box"
          >
            <X size={11} />
          </button>

          <button
            type="button"
            onClick={handleOpenModal}
            className={`group relative bg-gradient-to-br from-rose-600 via-amber-500 to-yellow-500 hover:from-rose-700 hover:to-amber-600 text-white rounded-2xl px-2.5 py-2 shadow-xl border-2 border-yellow-200 flex items-center gap-1.5 transition-transform ${
              isDragging
                ? 'cursor-grabbing scale-105 shadow-2xl ring-2 ring-yellow-300'
                : 'cursor-grab animate-bounce hover:scale-105'
            }`}
            title="Drag to move anywhere • Tap to donate!"
          >
            <GripVertical size={13} className="text-yellow-100/80 shrink-0 -ml-1" />
            <div className="relative flex items-center -space-x-2 shrink-0 pointer-events-none">
              <img
                src={phElementaryChildrenImg}
                alt="Filipino elementary students studying"
                draggable={false}
                className="w-7 h-7 rounded-full object-cover border-2 border-yellow-200 shadow-xs"
              />
              <img
                src={phBarangayFeedingImg}
                alt="Students receiving hot meals"
                draggable={false}
                className="w-7 h-7 rounded-full object-cover border-2 border-white shadow-xs"
              />
              <span className="absolute -top-1 -right-1 flex h-2.5 w-2.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-yellow-200 opacity-85"></span>
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-yellow-300"></span>
              </span>
            </div>
            <div className="text-left leading-tight pointer-events-none">
              <div className="text-[11px] font-black tracking-tight flex items-center gap-1">
                <Gift size={11} className="text-yellow-100 shrink-0" />
                <span>Piso Donate Box</span>
                <Sparkles size={10} className="text-yellow-100 shrink-0" />
              </div>
              <div className="text-[9px] font-bold text-amber-50 max-w-[140px] truncate">
                Piso ay mahalagang tulong!
              </div>
            </div>
          </button>
        </div>
      )}

      {/* Full All-Options Donation Modal + Filipino Student Gallery (zero private numbers shown) */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-2.5 sm:p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full max-h-[92vh] overflow-y-auto shadow-2xl border-2 border-amber-300 animate-in zoom-in-95 duration-200">
            {/* Header */}
            <div className="sticky top-0 z-10 bg-gradient-to-r from-rose-600 via-amber-600 to-yellow-600 p-4 text-white flex items-center justify-between shadow-sm">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-white/20 flex items-center justify-center shrink-0">
                  <HeartHandshake size={22} className="text-yellow-200" />
                </div>
                <div>
                  <h3 className="font-black text-sm sm:text-base font-['Fredoka',sans-serif] leading-tight">
                    &ldquo;Piso ay mahalagang tulong sa kabataang estudyante!&rdquo;
                  </h3>
                  <p className="text-[11px] text-amber-100 mt-0.5">
                    75% Student Food &amp; Supplies &bull; 20% Effort &bull; 5% Gemini AI
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="w-8 h-8 rounded-full bg-white/20 hover:bg-white/30 flex items-center justify-center cursor-pointer shrink-0"
                aria-label="Close donation dialog"
              >
                <X size={16} />
              </button>
            </div>

            <div className="p-4 sm:p-5 space-y-4">
              {/* Real Photos of Poor Filipino Students Being Helped */}
              <div className="bg-stone-900 rounded-2xl overflow-hidden border border-amber-200 shadow-sm">
                <div className="relative h-44 sm:h-48 w-full">
                  <img
                    src={activeStory.img}
                    alt={activeStory.title}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent" />
                  <div className="absolute top-2.5 left-2.5 inline-flex items-center gap-1 bg-rose-600/95 text-white text-[10px] font-black px-2.5 py-1 rounded-full shadow">
                    <Heart size={11} className="fill-yellow-300 text-yellow-300" />
                    <span>Mga Kabataang Estudyante</span>
                  </div>
                  <div className="absolute bottom-2.5 left-3 right-3 text-white">
                    <div className="text-xs sm:text-sm font-black">{activeStory.title}</div>
                    <p className="text-[11px] text-stone-200 leading-snug">{activeStory.subtitle}</p>
                  </div>
                </div>

                {/* 4 Clickable Photo Thumbnails */}
                <div className="grid grid-cols-4 gap-1.5 p-2 bg-stone-950">
                  {STUDENT_STORIES.map((story, idx) => (
                    <button
                      key={story.id}
                      type="button"
                      onClick={() => setActiveStoryIndex(idx)}
                      className={`relative rounded-xl overflow-hidden h-12 sm:h-14 border-2 transition cursor-pointer ${
                        idx === activeStoryIndex
                          ? 'border-amber-400 scale-[1.02] shadow'
                          : 'border-transparent opacity-70 hover:opacity-100'
                      }`}
                    >
                      <img
                        src={story.img}
                        alt={story.title}
                        className="w-full h-full object-cover"
                      />
                    </button>
                  ))}
                </div>
              </div>

              {result ? (
                <div className="space-y-4">
                  <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 space-y-2 text-emerald-950">
                    <div className="flex items-center gap-2 font-black text-sm">
                      <CheckCircle2 size={18} className="text-emerald-600" />
                      <span>
                        {result.mode === 'checkout'
                          ? 'Checkout Ready!'
                          : `Maraming Salamat! (${result.referenceId})`}
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-center pt-1">
                      <div className="bg-white rounded-xl p-2 border border-rose-200">
                        <div className="text-xs font-black text-rose-600">
                          ₱{result.allocation.studentFundPhp.toFixed(2)}
                        </div>
                        <div className="text-[10px] text-stone-600 font-semibold">
                          75% Students
                        </div>
                      </div>
                      <div className="bg-white rounded-xl p-2 border border-amber-200">
                        <div className="text-xs font-black text-amber-600">
                          ₱{result.allocation.creatorSharePhp.toFixed(2)}
                        </div>
                        <div className="text-[10px] text-stone-600 font-semibold">
                          20% Effort
                        </div>
                      </div>
                      <div className="bg-white rounded-xl p-2 border border-emerald-200">
                        <div className="text-xs font-black text-emerald-600">
                          ₱{result.allocation.geminiAiPhp.toFixed(2)}
                        </div>
                        <div className="text-[10px] text-stone-600 font-semibold">
                          5% Gemini AI
                        </div>
                      </div>
                    </div>
                    {result.notice && (
                      <p className="text-[11px] text-emerald-900 leading-relaxed pt-1">
                        {result.notice}
                      </p>
                    )}
                  </div>

                  {result.checkoutUrl ? (
                    <a
                      href={result.checkoutUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full py-3 bg-sky-600 hover:bg-sky-700 text-white font-black text-sm rounded-2xl flex items-center justify-center gap-2 shadow-md transition"
                    >
                      <span>Proceed to Secure Checkout</span>
                      <ExternalLink size={16} />
                    </a>
                  ) : (
                    <div className="space-y-2">
                      <a
                        href={`mailto:${OFFICIAL_OWNER.email}?subject=${encodeURIComponent(
                          `Chat Sir Lax Donation (${result.referenceId}) - ₱${result.allocation.totalPhp.toFixed(2)}`
                        )}&body=${encodeURIComponent(
                          `Hello ${OFFICIAL_OWNER.fullName},\n\nI would like to complete my ₱${result.allocation.totalPhp.toFixed(
                            2
                          )} donation via ${(result.paymentMethod || selectedMethod).toUpperCase()}.\nReference ID: ${
                            result.referenceId
                          }\nDonor: ${donorName || 'Kind Supporter'}\nNote: ${note || 'Para sa kabataang estudyante!'}\n\nPlease reply with the authorized QR Ph / GCash link so I can send my support.`
                        )}`}
                        className="w-full py-3 bg-rose-600 hover:bg-rose-700 text-white font-black text-xs sm:text-sm rounded-2xl flex items-center justify-center gap-2 shadow-md transition"
                      >
                        <Mail size={16} />
                        <span>Get Transfer QR / Send Ref ({result.referenceId})</span>
                      </a>

                      <button
                        type="button"
                        onClick={() => {
                          setIsModalOpen(false);
                          onWatchAd();
                        }}
                        className="w-full py-2.5 bg-amber-100 hover:bg-amber-200 text-amber-950 font-bold text-xs rounded-xl flex items-center justify-center gap-1.5 transition cursor-pointer"
                      >
                        <PlayCircle size={15} className="text-amber-700" />
                        <span>Or Support ₱0 Now by Watching 1 Short Ad</span>
                      </button>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => setResult(null)}
                    className="w-full py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 text-xs font-bold cursor-pointer"
                  >
                    Choose Another Donation Option
                  </button>
                </div>
              ) : (
                <form onSubmit={handleDonateSubmit} className="space-y-4">
                  {/* Option 1: Free Watch Ad Option right at top */}
                  <button
                    type="button"
                    onClick={() => {
                      setIsModalOpen(false);
                      onWatchAd();
                    }}
                    className="w-full py-2.5 px-3 bg-gradient-to-r from-amber-100 to-yellow-100 hover:from-amber-200 hover:to-yellow-200 border border-amber-300 text-amber-950 font-black text-xs rounded-2xl flex items-center justify-between gap-2 transition cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      <PlayCircle size={17} className="text-amber-700 shrink-0" />
                      <span>No Money? Donate FREE by Watching 1 Short Ad</span>
                    </span>
                    <span className="bg-amber-600 text-white text-[10px] px-2 py-0.5 rounded-full shrink-0">
                      ₱0 Free
                    </span>
                  </button>

                  {/* Option 2: All Cash / Wallet / Bank / Card / In-Kind Methods */}
                  <div>
                    <label className="block text-xs font-black text-stone-800 mb-1.5">
                      All Ways to Donate (Auto-Routed Safely):
                    </label>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {PAYMENT_OPTIONS.map((opt) => {
                        const active = selectedMethod === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setSelectedMethod(opt.id)}
                            className={`text-left p-2 rounded-xl border-2 transition cursor-pointer ${
                              active
                                ? 'border-rose-600 bg-rose-50/70 shadow-xs'
                                : 'border-stone-200 bg-stone-50 hover:border-amber-300'
                            }`}
                          >
                            <div className="flex items-center gap-1.5 font-black text-xs text-stone-900">
                              {opt.icon}
                              <span className="truncate">{opt.label}</span>
                            </div>
                            <div className="text-[10px] text-stone-500 mt-0.5 leading-tight truncate">
                              {opt.sublabel}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Preset PHP amounts including ₱1 Piso! */}
                  <div>
                    <label className="block text-xs font-black text-stone-800 mb-1.5">
                      {selectedMethod === 'in-kind'
                        ? 'Estimated Supply / Food Pack Value (PHP):'
                        : 'Select Amount — Kahit Piso Malaking Bagay!'}
                    </label>
                    <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5 mb-2">
                      {[1, 5, 20, 50, 100, 500].map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setAmountInput(String(preset))}
                          className={`py-2 rounded-xl text-xs font-black border transition cursor-pointer ${
                            amountPhp === preset
                              ? 'bg-rose-600 text-white border-rose-600 shadow-xs'
                              : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-amber-50'
                          }`}
                        >
                          ₱{preset}
                          {preset === 1 ? ' Piso' : ''}
                        </button>
                      ))}
                    </div>
                    <input
                      type="number"
                      min={1}
                      max={100000}
                      step="1"
                      value={amountInput}
                      onChange={(e) => setAmountInput(e.target.value)}
                      placeholder="Enter ₱1 to ₱100,000"
                      className="w-full bg-stone-50 border border-amber-300 rounded-xl px-3 py-2 text-sm font-bold text-stone-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] font-bold text-stone-700 mb-1">
                        Your Name (Optional)
                      </label>
                      <input
                        type="text"
                        maxLength={60}
                        value={donorName}
                        onChange={(e) => setDonorName(e.target.value)}
                        placeholder="e.g. Ate Maria / OFW"
                        className="w-full bg-stone-50 border border-stone-200 rounded-xl px-3 py-2 text-xs text-stone-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-stone-700 mb-1">
                        {selectedMethod === 'in-kind'
                          ? 'Items (e.g. 10 notebooks, 5kg rice)'
                          : 'Short Prayer / Note (Optional)'}
                      </label>
                      <input
                        type="text"
                        maxLength={120}
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        placeholder={
                          selectedMethod === 'in-kind'
                            ? 'Notebooks, pencils, arroz caldo...'
                            : 'Para sa mga bata!'
                        }
                        className="w-full bg-stone-50 border border-stone-200 rounded-xl px-3 py-2 text-xs text-stone-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
                      />
                    </div>
                  </div>

                  {/* Live 75 / 20 / 5 Automatic Split Preview */}
                  <div className="bg-amber-50/90 border border-amber-200 rounded-2xl p-3 space-y-2">
                    <div className="text-[11px] font-black text-amber-950">
                      Automatic Allocation Breakdown (No private details shown):
                    </div>
                    <div className="grid grid-cols-3 gap-1.5 text-center text-[11px]">
                      <div className="bg-white rounded-xl p-2 border border-rose-200">
                        <UtensilsCrossed size={13} className="text-rose-600 mx-auto mb-0.5" />
                        <div className="font-black text-rose-700">
                          75% (₱{studentShare.toFixed(2)})
                        </div>
                        <div className="text-[9px] text-stone-500 leading-tight">
                          Food, Supplies &amp; App
                        </div>
                      </div>
                      <div className="bg-white rounded-xl p-2 border border-amber-200">
                        <UserCheck size={13} className="text-amber-600 mx-auto mb-0.5" />
                        <div className="font-black text-amber-700">
                          20% (₱{creatorShare.toFixed(2)})
                        </div>
                        <div className="text-[9px] text-stone-500 leading-tight">
                          Creator Effort
                        </div>
                      </div>
                      <div className="bg-white rounded-xl p-2 border border-emerald-200">
                        <Cpu size={13} className="text-emerald-600 mx-auto mb-0.5" />
                        <div className="font-black text-emerald-700">
                          5% (₱{geminiShare.toFixed(2)})
                        </div>
                        <div className="text-[9px] text-stone-500 leading-tight">
                          Gemini AI Fund
                        </div>
                      </div>
                    </div>
                  </div>

                  {error && (
                    <div className="bg-rose-50 border border-rose-200 text-rose-800 rounded-xl p-2.5 text-xs font-semibold">
                      {error}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full py-3 bg-gradient-to-r from-rose-600 to-amber-600 hover:from-rose-700 hover:to-amber-700 disabled:opacity-60 text-white font-black text-sm rounded-2xl shadow-md transition cursor-pointer"
                  >
                    {submitting
                      ? 'Processing Support...'
                      : selectedMethod === 'in-kind'
                      ? 'Pledge School Supplies / Food Pack'
                      : `Donate ₱${validAmount} via ${
                          PAYMENT_OPTIONS.find((p) => p.id === selectedMethod)?.label || 'GCash'
                        }`}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
