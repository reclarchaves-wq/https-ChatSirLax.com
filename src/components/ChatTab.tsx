import React, { useState, useEffect, useRef, useMemo } from 'react';
import { signInWithPopup, User } from 'firebase/auth';
import { auth, googleProvider } from '../firebase';
import { SIR_LAX_AVATAR } from '../data/mockData';
import {
  ChatMessage,
  DistressCategory,
  DistressSeverity,
  EducationCourseTrack,
  GradeLevel,
  LanguageMode,
  ModeType,
  StudentProfile,
} from '../types';
import { detectDistressSignal, DistressSignalResult } from '../../lib/distressDetector';
import {
  createDistressAlert,
  FOUNDER_EMAIL,
  supplementStudentAlertDetails,
} from '../services/distressService';
import { sendChatMessage } from '../services/chatService';
import {
  clearStudentMessages,
  saveStudentMessage,
} from '../services/studentProfileService';
import { SpeechService } from '../services/speechService';
import confetti from 'canvas-confetti';
import {
  Send,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  Sparkles,
  AlertCircle,
  Lightbulb,
  Copy,
  Check,
  RefreshCw,
  Scissors,
  Calculator,
  GraduationCap,
  BookOpen,
  UserCheck,
  Trash2,
  WifiOff,
  HeartHandshake,
  ShieldAlert,
  Mail,
  LogIn,
  X,
} from 'lucide-react';

interface ChatTabProps {
  language: LanguageMode;
  fontSize: 'normal' | 'large' | 'huge';
  onSolveHomework?: () => void;
  onChatTurnCompleted?: () => void;
  chatAdLocked?: boolean;
  chatsRemainingBeforeAd?: number;
  onTriggerContinueAd?: () => void;
  authUser: User | null;
  studentProfile: StudentProfile | null;
  savedMessages: ChatMessage[];
  isOffline: boolean;
  geminiReady?: boolean;
  onOpenRegister: () => void;
}

export const ChatTab: React.FC<ChatTabProps> = ({
  language,
  fontSize,
  onSolveHomework,
  onChatTurnCompleted,
  chatAdLocked = false,
  chatsRemainingBeforeAd = 2,
  onTriggerContinueAd,
  authUser,
  studentProfile,
  savedMessages,
  isOffline,
  geminiReady = true,
  onOpenRegister,
}) => {
  const [guestMessages, setGuestMessages] = useState<ChatMessage[]>([]);
  const [optimisticMessages, setOptimisticMessages] = useState<ChatMessage[]>([]);
  const [speechNotice, setSpeechNotice] = useState<string | null>(null);
  const [confirmClearChat, setConfirmClearChat] = useState(false);

  const [input, setInput] = useState(() => {
    if (typeof window === 'undefined') return '';
    const params = new URLSearchParams(window.location.search);
    const sharedParts = [params.get('q'), params.get('title'), params.get('text'), params.get('url')]
      .map((val) => val?.trim())
      .filter((val): val is string => Boolean(val));
    return sharedParts.join(' — ');
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    if (params.has('q') || params.has('title') || params.has('text') || params.has('url')) {
      const cleanUrl = window.location.pathname;
      window.history.replaceState({}, '', cleanUrl);
    }
  }, []);

  const [loading, setLoading] = useState(false);
  const [mode, setMode] = useState<ModeType>('homework');
  const [gradeLevel, setGradeLevel] = useState<GradeLevel>('grade-1');
  const [courseTrack, setCourseTrack] = useState<EducationCourseTrack>('all-subjects');
  const [isListening, setIsListening] = useState(false);
  const [activeSpeechId, setActiveSpeechId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [distressBanner, setDistressBanner] = useState<{
    category: DistressCategory;
    severity: DistressSeverity;
    messageText: string;
    matchedSignals: string;
    alertId: string | null;
    savedToFounder: boolean;
    requiresSignIn: boolean;
    isSubmitting: boolean;
    locationHint: string;
    contactHint: string;
    detailsSaved: boolean;
    errorMsg: string | null;
  } | null>(null);

  const [isHelpModalOpen, setIsHelpModalOpen] = useState(false);
  const [helpCategory, setHelpCategory] = useState<DistressCategory>('hunger');
  const [helpMessage, setHelpMessage] = useState('');
  const [helpLocation, setHelpLocation] = useState('');
  const [helpContact, setHelpContact] = useState('');
  const [helpSubmitting, setHelpSubmitting] = useState(false);
  const [helpError, setHelpError] = useState<string | null>(null);

  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<any>(null);

  // Sync student grade & course track when profile loads or updates
  useEffect(() => {
    if (studentProfile) {
      if (studentProfile.gradeLevel) setGradeLevel(studentProfile.gradeLevel);
      if (studentProfile.courseTrack) setCourseTrack(studentProfile.courseTrack);
    }
  }, [studentProfile]);

  const welcomeMessage = useMemo<ChatMessage>(() => {
    const studentName = studentProfile?.displayName?.trim() || authUser?.displayName?.trim();
    const schoolNote = studentProfile?.schoolName ? ` from **${studentProfile.schoolName}**` : '';
    const goalNote = studentProfile?.learningGoal
      ? `\n\n🎯 I also remember your study goal: **${studentProfile.learningGoal}**.`
      : '';

    const greeting = studentName
      ? `My dear student **${studentName}**${schoolNote}, welcome back.\n\nPlease do not hesitate to ask me anytime, every time you want to know something.${goalNote}\n\nAlways think that things will go right in the future, and do not get discouraged. Lahat ng bagay ay may paraan at may dahilan. What lesson, research chapter, or homework would you like us to work on today?`
      : `My dear student, I am **Sir Lax**.\n\nPlease do not hesitate—ask me anytime, every time you want to know something, from **Elementary (Grade 1–6)**, **Junior High (Grades 7–10)**, and **Senior High (Grades 11–12)** all the way to **College & Research**.\n\nYou know, lahat ng bagay ay may paraan at may dahilan. Always think that things will go right in the future, and do not get discouraged. Let us work through your lessons calmly together.\n\nSmall walks could go far if the heart desires. — Education is the key for change!`;

    return {
      id: 'welcome-1',
      sender: 'bot',
      text: greeting,
      timestamp: 'Ready',
      suggestedFollowUps: [
        'Elementary (Grade 1–6): How do plants make food? (Simple words)',
        'Junior High (Grades 7–10): Solve a quadratic equation step-by-step',
        'Senior High (STEM/ABM/HUMSS): Explain General Chemistry or Practical Research',
        'College (All Courses): Explain SQL JOINs, Derivatives, ADPIE, or Debit vs Credit',
      ],
    };
  }, [studentProfile, authUser]);

  const hasRegisteredProfile = Boolean(authUser && studentProfile);

  const messages = useMemo<ChatMessage[]>(() => {
    if (hasRegisteredProfile) {
      return [welcomeMessage, ...savedMessages, ...optimisticMessages];
    }
    return [welcomeMessage, ...guestMessages];
  }, [hasRegisteredProfile, welcomeMessage, savedMessages, optimisticMessages, guestMessages]);

  // Auto-scroll inside message list only when conversation grows
  useEffect(() => {
    if ((messages.length > 1 || loading) && messagesContainerRef.current) {
      messagesContainerRef.current.scrollTo({
        top: messagesContainerRef.current.scrollHeight,
        behavior: 'smooth',
      });
    }
  }, [messages.length, loading]);

  // Clean up speech on unmount
  useEffect(() => {
    return () => {
      SpeechService.stopSpeaking();
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch (_) {}
      }
    };
  }, []);

  const triggerConfetti = () => {
    try {
      confetti({
        particleCount: 70,
        spread: 60,
        origin: { y: 0.8 },
        colors: ['#f59e0b', '#10b981', '#3b82f6', '#ef4444', '#fbbf24'],
      });
    } catch (_) {}
  };

  const handleSend = async (textToSend?: string) => {
    const text = (textToSend || input).trim();
    if (!text || loading) return;

    if (chatAdLocked) {
      onTriggerContinueAd?.();
      return;
    }

    SpeechService.stopSpeaking();
    setActiveSpeechId(null);
    setSpeechNotice(null);

    const timestampLabel = new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });

    const userMsgId = `user-${Date.now()}`;
    const userMsg: ChatMessage = {
      id: userMsgId,
      sender: 'user',
      text,
      timestamp: timestampLabel,
    };

    const historyBeforeSend = messages.filter((m) => m.id !== 'welcome-1' && !m.isError);

    if (hasRegisteredProfile) {
      setOptimisticMessages((prev) => [...prev.filter((m) => !m.isError), userMsg]);
    } else {
      setGuestMessages((prev) => [...prev, userMsg]);
    }

    setInput('');
    setLoading(true);

    if (hasRegisteredProfile && authUser) {
      try {
        await saveStudentMessage(authUser.uid, {
          sender: 'user',
          text,
          timestampLabel,
        });
        setOptimisticMessages((prev) => prev.filter((m) => m.id !== userMsgId));
      } catch (saveErr) {
        console.warn('Could not save user message to Firestore memory:', saveErr);
      }
    }

    const clientSignal = detectDistressSignal(text);
    let loggedDistressInTurn = false;

    const triggerDistressHandling = async (signal: DistressSignalResult) => {
      if (!signal.detected || loggedDistressInTurn) return;
      loggedDistressInTurn = true;

      if (authUser && authUser.emailVerified) {
        setDistressBanner({
          category: signal.category,
          severity: signal.severity,
          messageText: text,
          matchedSignals: signal.matchedSignals,
          alertId: null,
          savedToFounder: false,
          requiresSignIn: false,
          isSubmitting: true,
          locationHint: '',
          contactHint: '',
          detailsSaved: false,
          errorMsg: null,
        });
        try {
          const alertId = await createDistressAlert(authUser, {
            studentName: studentProfile?.displayName || authUser.displayName || undefined,
            gradeLevel: studentProfile?.gradeLevel || gradeLevel,
            schoolName: studentProfile?.schoolName,
            category: signal.category,
            severity: signal.severity,
            source: 'chat-auto',
            messageText: text,
            matchedSignals: signal.matchedSignals,
          });
          setDistressBanner((prev) =>
            prev
              ? {
                  ...prev,
                  alertId,
                  savedToFounder: true,
                  isSubmitting: false,
                }
              : prev
          );
        } catch (err: any) {
          setDistressBanner((prev) =>
            prev
              ? {
                  ...prev,
                  isSubmitting: false,
                  errorMsg: err?.message || 'Unable to log distress alert automatically.',
                }
              : prev
          );
        }
      } else {
        setDistressBanner({
          category: signal.category,
          severity: signal.severity,
          messageText: text,
          matchedSignals: signal.matchedSignals,
          alertId: null,
          savedToFounder: false,
          requiresSignIn: true,
          isSubmitting: false,
          locationHint: '',
          contactHint: '',
          detailsSaved: false,
          errorMsg: null,
        });
      }
    };

    if (clientSignal.detected) {
      triggerDistressHandling(clientSignal).catch(() => {});
    }

    try {
      const response = await sendChatMessage(
        text,
        mode,
        gradeLevel,
        language,
        historyBeforeSend,
        courseTrack,
        studentProfile
      );

      if (response.distressSignal?.detected && !loggedDistressInTurn) {
        triggerDistressHandling(response.distressSignal).catch(() => {});
      }

      const botTimestamp = new Date().toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      });
      const provider: 'gemini' | 'chatgpt' =
        response.source === 'chatgpt' ? 'chatgpt' : 'gemini';

      if (hasRegisteredProfile && authUser) {
        try {
          await saveStudentMessage(authUser.uid, {
            sender: 'bot',
            text: response.text,
            timestampLabel: botTimestamp,
            provider,
          });
          setOptimisticMessages((prev) => prev.filter((m) => m.id !== userMsgId));
        } catch (saveErr) {
          console.warn('Could not save bot reply to Firestore memory:', saveErr);
          const botMsg: ChatMessage = {
            id: `bot-${Date.now()}`,
            sender: 'bot',
            text: response.text,
            timestamp: botTimestamp,
            isOffline: false,
            provider,
          };
          setOptimisticMessages((prev) => [...prev, botMsg]);
        }
      } else {
        const botMsg: ChatMessage = {
          id: `bot-${Date.now()}`,
          sender: 'bot',
          text: response.text,
          timestamp: botTimestamp,
          isOffline: false,
          provider,
        };
        setGuestMessages((prev) => [...prev, botMsg]);
      }

      // Count every solved question toward Daily Study Streak, Homework milestones & 2-chat ad cadence
      if (onSolveHomework) onSolveHomework();
      if (onChatTurnCompleted) onChatTurnCompleted();

      // Trigger celebration confetti on math, DIY, or explicit homework queries
      if (
        text.includes('+') ||
        text.includes('-') ||
        text.includes('solve') ||
        text.includes('diy') ||
        text.includes('homework')
      ) {
        triggerConfetti();
      }
    } catch (err: any) {
      const errorText =
        err?.message || 'Unable to get an answer from Sir Lax Tutor right now. Please try again.';
      const errorMsg: ChatMessage = {
        id: `err-${Date.now()}`,
        sender: 'bot',
        text: errorText,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        isError: true,
        retryText: text,
      };
      if (hasRegisteredProfile) {
        setOptimisticMessages((prev) => [...prev.filter((m) => m.id !== userMsgId), errorMsg]);
      } else {
        setGuestMessages((prev) => [...prev, errorMsg]);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleClearMemoryChat = async () => {
    if (authUser) {
      try {
        await clearStudentMessages(authUser.uid);
        setOptimisticMessages([]);
        setConfirmClearChat(false);
      } catch (err) {
        console.warn('Unable to clear saved messages:', err);
      }
    } else {
      setGuestMessages([]);
      setConfirmClearChat(false);
    }
  };

  // Toggle voice recognition
  const toggleListening = () => {
    setSpeechNotice(null);
    if (isListening) {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
      setIsListening(false);
      return;
    }

    if (!SpeechService.isSpeechRecognitionSupported()) {
      setSpeechNotice('Voice recognition is not supported in this browser. Please type your question below.');
      return;
    }

    try {
      const recognition = SpeechService.createSpeechRecognition(
        (transcript: string) => {
          setInput(transcript);
          setIsListening(false);
          // Automatically send voice query for super easy hands-free operation
          handleSend(transcript);
        },
        () => setIsListening(false),
        (err: any) => {
          console.warn('Speech recognition error:', err);
          setIsListening(false);
        }
      );

      if (recognition) {
        recognitionRef.current = recognition;
        recognition.start();
        setIsListening(true);
      }
    } catch (err) {
      console.error('Error starting recognition:', err);
      setIsListening(false);
    }
  };

  // Speak bot response aloud
  const handleSpeak = (msgId: string, text: string) => {
    if (activeSpeechId === msgId) {
      SpeechService.stopSpeaking();
      setActiveSpeechId(null);
      return;
    }

    setActiveSpeechId(msgId);
    SpeechService.speak(
      text,
      () => setActiveSpeechId(msgId),
      () => setActiveSpeechId(null),
      () => setActiveSpeechId(null)
    );
  };

  const copyToClipboard = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const getFontSizeClass = () => {
    if (fontSize === 'huge') return 'text-lg sm:text-xl';
    if (fontSize === 'large') return 'text-base sm:text-lg';
    return 'text-sm sm:text-base';
  };

  const studentDisplayName = studentProfile?.displayName?.trim() || authUser?.displayName?.trim();

  return (
    <div className="flex flex-col h-[calc(100dvh-215px)] sm:h-[calc(100dvh-235px)] min-h-[280px] sm:min-h-[380px] md:min-h-[460px] max-h-[760px] max-w-4xl mx-auto bg-stone-50 rounded-2xl shadow-md border-2 border-amber-300 overflow-hidden my-1.5 sm:my-2">
      {/* Always-alert Online & Student Memory Strip */}
      <div
        className={`shrink-0 px-3 py-1.5 border-b flex flex-wrap items-center justify-between gap-2 text-xs ${
          isOffline
            ? 'bg-rose-50 border-rose-200 text-rose-900'
            : 'bg-emerald-50/90 border-emerald-200 text-emerald-950'
        }`}
      >
        <div className="flex items-center gap-2 font-bold">
          {isOffline ? (
            <>
              <WifiOff size={14} className="text-rose-600" />
              <span>Offline — waiting for internet connection to reach Sir Lax Tutor</span>
            </>
          ) : (
            <>
              <span className="relative flex h-2.5 w-2.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-600"></span>
              </span>
              <span>
                {geminiReady
                  ? 'Live Alert: Online & Sir Lax Tutor Ready at All Times'
                  : 'Online Mode Active — Ready for Questions'}
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setHelpError(null);
              setIsHelpModalOpen(true);
            }}
            className="inline-flex items-center gap-1 bg-rose-600 hover:bg-rose-700 text-white px-2.5 py-0.5 rounded-full text-[11px] font-bold transition cursor-pointer whitespace-nowrap shrink-0"
            title="Report hunger, safety danger, or financial crisis to the Founder"
          >
            <HeartHandshake size={12} />
            <span>Urgent Help</span>
          </button>

          {authUser ? (
            <>
              <button
                type="button"
                onClick={onOpenRegister}
                className="inline-flex items-center gap-1 bg-white hover:bg-emerald-100 text-emerald-900 border border-emerald-300 px-2.5 py-0.5 rounded-full text-[11px] font-bold transition cursor-pointer"
                title="Edit your registered student memory profile"
              >
                <UserCheck size={12} className="text-emerald-600" />
                <span>
                  {studentProfile
                    ? `Remembering ${studentProfile.displayName}`
                    : 'Complete Registration'}
                </span>
              </button>

              {savedMessages.length > 0 &&
                (confirmClearChat ? (
                  <span className="inline-flex items-center gap-1">
                    <button
                      type="button"
                      onClick={handleClearMemoryChat}
                      className="bg-rose-600 text-white px-2 py-0.5 rounded-full text-[10px] font-bold cursor-pointer"
                    >
                      Clear Now
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClearChat(false)}
                      className="bg-stone-200 text-stone-700 px-2 py-0.5 rounded-full text-[10px] font-bold cursor-pointer"
                    >
                      Cancel
                    </button>
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmClearChat(true)}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-stone-500 hover:text-rose-700 px-1.5 py-0.5 rounded cursor-pointer"
                    title="Clear saved chat history"
                  >
                    <Trash2 size={12} /> Clear
                  </button>
                ))}
            </>
          ) : (
            <button
              type="button"
              onClick={onOpenRegister}
              className="inline-flex items-center gap-1 bg-amber-500 hover:bg-amber-600 text-white px-2.5 py-0.5 rounded-full text-[11px] font-bold shadow-xs transition cursor-pointer"
            >
              <UserCheck size={12} />
              <span>Register so Sir Lax remembers you</span>
            </button>
          )}
        </div>
      </div>

      {/* Control bar: Modes & Grade selector */}
      <div className="shrink-0 bg-amber-100/70 border-b border-amber-200 p-2 sm:p-2.5 flex flex-wrap items-center justify-between gap-1.5 sm:gap-2">
        {/* Mode pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5 max-w-full">
          <button
            onClick={() => setMode('homework')}
            className={`flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 transition cursor-pointer ${
              mode === 'homework'
                ? 'bg-amber-500 text-white shadow-xs'
                : 'bg-white text-stone-700 hover:bg-amber-200/50'
            }`}
          >
            <BookOpen size={13} />
            <span>Homework Help</span>
          </button>

          <button
            onClick={() => setMode('diy')}
            className={`flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 transition cursor-pointer ${
              mode === 'diy'
                ? 'bg-amber-500 text-white shadow-xs'
                : 'bg-white text-stone-700 hover:bg-amber-200/50'
            }`}
          >
            <Scissors size={13} />
            <span>DIY School Projects</span>
          </button>

          <button
            onClick={() => setMode('math')}
            className={`flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 transition cursor-pointer ${
              mode === 'math'
                ? 'bg-amber-500 text-white shadow-xs'
                : 'bg-white text-stone-700 hover:bg-amber-200/50'
            }`}
          >
            <Calculator size={13} />
            <span>Step-by-Step Math</span>
          </button>

          <button
            onClick={() => setMode('interactive')}
            className={`flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 transition cursor-pointer ${
              mode === 'interactive'
                ? 'bg-amber-500 text-white shadow-xs'
                : 'bg-white text-stone-700 hover:bg-amber-200/50'
            }`}
          >
            <Sparkles size={13} />
            <span>Interactive Quiz</span>
          </button>
        </div>

        {/* Grade level & college course selector */}
        <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-stone-700 max-w-full">
          <GraduationCap size={15} className="text-amber-700 shrink-0" />
          <select
            value={gradeLevel}
            onChange={(e) => setGradeLevel(e.target.value as GradeLevel)}
            aria-label="Education Level"
            className="bg-white border border-amber-300 rounded-lg px-2 py-1 text-xs font-bold text-amber-900 focus:outline-none focus:ring-1 focus:ring-amber-500 cursor-pointer max-w-[175px] sm:max-w-none"
          >
            <option value="grade-1">Elementary (Grade 1–3)</option>
            <option value="grade-4">Elementary (Grade 4–6)</option>
            <option value="junior-high">Junior High School (Grades 7–10)</option>
            <option value="senior-high">Senior High School (Grades 11–12)</option>
            <option value="college">College (All Courses)</option>
          </select>

          <select
            value={courseTrack}
            onChange={(e) => setCourseTrack(e.target.value as EducationCourseTrack)}
            aria-label="Subject or College Course"
            className="bg-white border border-amber-300 rounded-lg px-2 py-1 text-xs font-bold text-stone-800 focus:outline-none focus:ring-1 focus:ring-amber-500 cursor-pointer max-w-[165px] sm:max-w-none"
          >
            <option value="all-subjects">All Subjects &amp; Courses</option>
            <option value="elementary-core">Elementary Core (Grades 1–6)</option>
            <option value="junior-high-core">Junior High Core (Grades 7–10)</option>
            <option value="senior-high-strands">Senior High (STEM / ABM / HUMSS / TVL)</option>
            <option value="stem-engineering">College STEM / Engineering / Math</option>
            <option value="it-computer-science">College IT &amp; Computer Science</option>
            <option value="nursing-health">College Nursing &amp; Health Sciences</option>
            <option value="business-accountancy">College Accountancy &amp; Business</option>
            <option value="education-let">College Education &amp; Board Prep</option>
            <option value="law-humanities">College Law, Humanities &amp; Social Sci</option>
            <option value="thesis-research">Research &amp; Thesis Writing</option>
          </select>
        </div>
      </div>

      {/* Chat Messages List */}
      <div ref={messagesContainerRef} className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-4 space-y-4">
        {messages.map((msg) => {
          const isUser = msg.sender === 'user';
          const isSpeaking = activeSpeechId === msg.id;

          return (
            <div
              key={msg.id}
              className={`flex gap-3 ${isUser ? 'justify-end' : 'justify-start'}`}
            >
              {/* Bot Avatar */}
              {!isUser && (
                <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-2xl overflow-hidden shrink-0 border-2 border-amber-400 shadow-sm bg-white">
                  <img
                    src={SIR_LAX_AVATAR}
                    alt="Sir Lax"
                    className="w-full h-full object-cover"
                  />
                </div>
              )}

              {/* Message Bubble */}
              <div
                className={`max-w-[85%] sm:max-w-[78%] rounded-2xl p-3 sm:p-4 shadow-xs relative transition-all ${
                  isUser
                    ? 'bg-amber-600 text-white rounded-br-xs'
                    : msg.isError
                    ? 'bg-rose-50 text-rose-950 border border-rose-300 rounded-bl-xs'
                    : 'bg-white text-stone-800 border border-amber-200/80 rounded-bl-xs'
                }`}
              >
                {/* Header label for bot */}
                {!isUser && (
                  <div className="flex items-center justify-between gap-2 mb-2 pb-1.5 border-b border-amber-100 text-xs text-amber-900 font-bold">
                    <span className="flex items-center gap-1.5">
                      Sir Lax (Your Teacher)
                      {msg.isError ? (
                        <span className="inline-flex items-center gap-1 bg-rose-100 text-rose-800 text-[10px] px-1.5 py-0.5 rounded-full font-semibold">
                          <AlertCircle size={11} /> Connection Issue
                        </span>
                      ) : (
                        <span className="bg-emerald-100 text-emerald-800 text-[10px] px-1.5 py-0.5 rounded-full font-semibold">
                          Sir Lax • Mentor
                        </span>
                      )}
                    </span>
                    <span className="text-[10px] text-stone-400 font-normal">{msg.timestamp}</span>
                  </div>
                )}

                {/* Text Content */}
                <div className={`whitespace-pre-line leading-relaxed ${getFontSizeClass()}`}>
                  {msg.text}
                </div>

                {msg.isError && msg.retryText && (
                  <div className="mt-3 pt-2 border-t border-rose-200 flex items-center justify-between gap-2">
                    <button
                      onClick={() => handleSend(msg.retryText)}
                      disabled={loading}
                      className="inline-flex items-center gap-1.5 bg-rose-600 hover:bg-rose-700 text-white px-3 py-1 rounded-xl text-xs font-bold transition cursor-pointer disabled:opacity-50"
                    >
                      <RefreshCw size={12} />
                      <span>Retry with Sir Lax Tutor</span>
                    </button>
                  </div>
                )}

                {/* Bot Message Action Buttons: Read aloud, Copy, etc */}
                {!isUser && !msg.isError && (
                  <div className="mt-3 pt-2 border-t border-amber-100 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => handleSpeak(msg.id, msg.text)}
                        className={`flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-bold transition cursor-pointer ${
                          isSpeaking
                            ? 'bg-rose-500 text-white animate-pulse'
                            : 'bg-amber-100 text-amber-900 hover:bg-amber-200'
                        }`}
                        title="Read aloud with voice assistant"
                      >
                        {isSpeaking ? <VolumeX size={13} /> : <Volume2 size={13} />}
                        <span>{isSpeaking ? 'Pause Voice' : 'Listen to Sir Lax'}</span>
                      </button>

                      <button
                        onClick={() => copyToClipboard(msg.id, msg.text)}
                        className="p-1 rounded-lg text-stone-400 hover:text-stone-700 hover:bg-stone-100 transition cursor-pointer"
                        title="Copy text"
                      >
                        {copiedId === msg.id ? (
                          <Check size={14} className="text-emerald-600" />
                        ) : (
                          <Copy size={14} />
                        )}
                      </button>
                    </div>

                    <span className="text-[10px] text-amber-800/80 italic">
                      &ldquo;Small walks could go far if the heart desires.&rdquo; &bull; Education is the key for change!
                    </span>
                  </div>
                )}

                {/* Follow-up suggestion buttons */}
                {msg.suggestedFollowUps && msg.suggestedFollowUps.length > 0 && (
                  <div className="mt-3 pt-2 border-t border-amber-100">
                    <p className="text-[11px] font-bold text-amber-900 mb-1.5 flex items-center gap-1">
                      <Lightbulb size={12} className="text-amber-500" /> Quick questions you can tap:
                    </p>
                    <div className="flex flex-col gap-1.5">
                      {msg.suggestedFollowUps.map((question, idx) => (
                        <button
                          key={idx}
                          onClick={() => handleSend(question)}
                          className="text-left text-xs bg-amber-50 hover:bg-amber-100 text-amber-950 px-2.5 py-1.5 rounded-xl border border-amber-200 transition font-medium cursor-pointer"
                        >
                          👉 {question}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          );
        })}

        {loading && (
          <div className="flex gap-3 justify-start items-center">
            <div className="w-10 h-10 rounded-2xl overflow-hidden shrink-0 border-2 border-amber-400 bg-white">
              <img src={SIR_LAX_AVATAR} alt="Sir Lax" className="w-full h-full object-cover" />
            </div>
            <div className="bg-white border border-amber-200 rounded-2xl p-3 shadow-xs flex items-center gap-2 text-xs font-semibold text-amber-900">
              <RefreshCw size={14} className="animate-spin text-amber-600" />
              <span>
                {studentDisplayName
                  ? `Sir Lax is preparing a personalized explanation for ${studentDisplayName}...`
                  : 'Sir Lax is preparing your easy explanation...'}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Inline speech notice */}
      {speechNotice && (
        <div className="shrink-0 bg-amber-50 border-t border-amber-200 px-4 py-1.5 flex items-center justify-between text-xs text-amber-900 font-medium">
          <span>{speechNotice}</span>
          <button
            type="button"
            onClick={() => setSpeechNotice(null)}
            className="text-amber-700 font-bold px-1.5 cursor-pointer"
          >
            &times;
          </button>
        </div>
      )}

      {/* Voice Listening Overlay */}
      {isListening && (
        <div className="shrink-0 bg-rose-50 border-t-2 border-rose-300 px-4 py-2 flex items-center justify-between text-xs text-rose-900 animate-pulse">
          <div className="flex items-center gap-2 font-bold">
            <span className="w-3 h-3 rounded-full bg-rose-500"></span>
            <span>Sir Lax is listening to your question... Speak clearly, kiddo!</span>
          </div>
          <button
            onClick={toggleListening}
            className="bg-rose-600 text-white px-2 py-0.5 rounded text-[11px] font-bold cursor-pointer"
          >
            Cancel
          </button>
        </div>
      )}

      {/* Compassionate Distress Care Banner */}
      {distressBanner && (
        <div
          className={`shrink-0 border-t px-3 sm:px-4 py-2.5 text-xs space-y-2 ${
            distressBanner.category === 'danger' || distressBanner.severity === 'critical'
              ? 'bg-rose-50 border-rose-300 text-rose-950'
              : 'bg-amber-50 border-amber-300 text-amber-950'
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-start gap-2">
              <ShieldAlert size={16} className="text-rose-700 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-bold">
                  {distressBanner.savedToFounder
                    ? 'Urgent Care Alert Sent to Founder Reclar D. Chaves'
                    : distressBanner.isSubmitting
                    ? 'Sending confidential alert to Founder...'
                    : 'You are not alone — Sir Lax wants to help connect you with the Founder'}
                </p>
                <p className="text-[11px] leading-relaxed">
                  {distressBanner.savedToFounder
                    ? 'Your message about hunger, safety, or severe financial hardship was shared privately with Founder Reclar D. Chaves so we can look for ways to help.'
                    : 'Sign in with Google in one tap to send this alert privately to the Founder Console, or email the Founder directly.'}
                </p>
                {(distressBanner.category === 'danger' || distressBanner.severity === 'critical') && (
                  <p className="text-[11px] font-bold text-rose-800">
                    Emergency Hotlines (PH): 911 &bull; DSWD 1343 / (02) 8931-8101 &bull; NCMH Crisis 1553 / 0917-899-8727
                  </p>
                )}
                {distressBanner.errorMsg && (
                  <p className="text-[11px] font-semibold text-rose-700">{distressBanner.errorMsg}</p>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={() => setDistressBanner(null)}
              className="text-stone-500 hover:text-stone-800 p-0.5 cursor-pointer"
              aria-label="Dismiss care notice"
            >
              <X size={15} />
            </button>
          </div>

          {distressBanner.requiresSignIn && (
            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              <button
                type="button"
                disabled={distressBanner.isSubmitting}
                onClick={async () => {
                  setDistressBanner((prev) => (prev ? { ...prev, isSubmitting: true, errorMsg: null } : prev));
                  try {
                    const cred = await signInWithPopup(auth, googleProvider);
                    const signedUser = cred.user;
                    const alertId = await createDistressAlert(signedUser, {
                      studentName: signedUser.displayName || undefined,
                      gradeLevel,
                      category: distressBanner.category,
                      severity: distressBanner.severity,
                      source: 'chat-auto',
                      messageText: distressBanner.messageText,
                      matchedSignals: distressBanner.matchedSignals,
                    });
                    setDistressBanner((prev) =>
                      prev
                        ? {
                            ...prev,
                            alertId,
                            savedToFounder: true,
                            requiresSignIn: false,
                            isSubmitting: false,
                          }
                        : prev
                    );
                  } catch (err: any) {
                    setDistressBanner((prev) =>
                      prev
                        ? {
                            ...prev,
                            isSubmitting: false,
                            errorMsg: err?.message || 'Unable to sign in right now.',
                          }
                        : prev
                    );
                  }
                }}
                className="inline-flex items-center gap-1.5 bg-rose-600 hover:bg-rose-700 text-white font-bold px-3 py-1.5 rounded-xl text-[11px] cursor-pointer whitespace-nowrap shrink-0"
              >
                <LogIn size={12} />
                <span>Sign in with Google &amp; Alert Founder</span>
              </button>

              <a
                href={`mailto:${FOUNDER_EMAIL}?subject=${encodeURIComponent(
                  'Urgent Help Request — Chat Sir Lax'
                )}&body=${encodeURIComponent(distressBanner.messageText)}`}
                className="inline-flex items-center gap-1.5 bg-white hover:bg-stone-100 text-stone-800 border border-stone-300 font-bold px-3 py-1.5 rounded-xl text-[11px] whitespace-nowrap shrink-0"
              >
                <Mail size={12} />
                <span>Email {FOUNDER_EMAIL}</span>
              </a>
            </div>
          )}

          {distressBanner.savedToFounder && distressBanner.alertId && !distressBanner.detailsSaved && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!distressBanner.alertId) return;
                if (!distressBanner.locationHint.trim() && !distressBanner.contactHint.trim()) return;
                try {
                  await supplementStudentAlertDetails(distressBanner.alertId, {
                    locationHint: distressBanner.locationHint,
                    contactHint: distressBanner.contactHint,
                  });
                  setDistressBanner((prev) => (prev ? { ...prev, detailsSaved: true } : prev));
                } catch (err: any) {
                  setDistressBanner((prev) =>
                    prev ? { ...prev, errorMsg: err?.message || 'Unable to save contact hint.' } : prev
                  );
                }
              }}
              className="flex flex-wrap items-center gap-1.5 pt-0.5"
            >
              <input
                type="text"
                maxLength={150}
                value={distressBanner.locationHint}
                onChange={(e) =>
                  setDistressBanner((prev) => (prev ? { ...prev, locationHint: e.target.value } : prev))
                }
                placeholder="Optional: Barangay / City"
                className="bg-white border border-amber-300 rounded-lg px-2.5 py-1 text-[11px] flex-1 min-w-[140px]"
              />
              <input
                type="text"
                maxLength={120}
                value={distressBanner.contactHint}
                onChange={(e) =>
                  setDistressBanner((prev) => (prev ? { ...prev, contactHint: e.target.value } : prev))
                }
                placeholder="Optional: Mobile / Trusted adult contact"
                className="bg-white border border-amber-300 rounded-lg px-2.5 py-1 text-[11px] flex-1 min-w-[160px]"
              />
              <button
                type="submit"
                className="bg-stone-900 hover:bg-stone-800 text-white font-bold px-3 py-1 rounded-lg text-[11px] cursor-pointer whitespace-nowrap shrink-0"
              >
                Share with Founder
              </button>
            </form>
          )}

          {distressBanner.detailsSaved && (
            <p className="text-[11px] font-bold text-emerald-800">
              Thank you — your location/contact note was added privately for Founder Reclar D. Chaves.
            </p>
          )}
        </div>
      )}

      {/* Ad-to-Continue Prompt after every 2 Sir Lax replies */}
      {chatAdLocked && (
        <div className="shrink-0 bg-amber-100 border-t-2 border-amber-400 px-3 sm:px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-950">
          <div className="font-bold flex items-center gap-1.5">
            <Sparkles size={15} className="text-amber-700 shrink-0" />
            <span>Watch 1 quick support ad to continue chatting with Sir Lax!</span>
          </div>
          <button
            type="button"
            onClick={() => onTriggerContinueAd?.()}
            className="bg-amber-600 hover:bg-amber-700 text-white font-black text-xs px-3 py-1.5 rounded-xl shadow-xs cursor-pointer transition"
          >
            Watch Ad &amp; Continue (+2 Chats)
          </button>
        </div>
      )}

      {/* Input area */}
      <div className="shrink-0 bg-white border-t-2 border-amber-300 p-2.5 sm:p-3">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend();
          }}
          className="flex items-center gap-2"
        >
          {/* Voice Input Button */}
          <button
            type="button"
            onClick={toggleListening}
            className={`p-2.5 sm:p-3 rounded-2xl transition cursor-pointer shadow-sm ${
              isListening
                ? 'bg-rose-500 text-white animate-bounce ring-4 ring-rose-200'
                : 'bg-amber-100 hover:bg-amber-200 text-amber-900'
            }`}
            title="Speak to ask homework question"
          >
            {isListening ? <MicOff size={19} /> : <Mic size={19} />}
          </button>

          {/* Text Input */}
          <div className="flex-1 relative">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                studentDisplayName
                  ? `Ask Sir Lax anything, ${studentDisplayName} (Math, Science, IT, Nursing, Thesis)...`
                  : 'Ask any school or college course question (Math, Science, IT, Nursing, Accounting, Thesis)...'
              }
              className="w-full bg-stone-100 hover:bg-stone-50 focus:bg-white text-stone-900 text-xs sm:text-sm rounded-2xl px-3 sm:px-4 py-2.5 sm:py-3 border border-amber-200 focus:outline-none focus:ring-2 focus:ring-amber-500 font-medium transition"
              disabled={loading}
            />
          </div>

          {/* Send Button */}
          <button
            type="submit"
            disabled={!input.trim() || loading}
            className="bg-amber-500 hover:bg-amber-600 disabled:opacity-40 text-white font-bold p-2.5 sm:p-3 rounded-2xl shadow-sm transition transform hover:scale-105 cursor-pointer disabled:cursor-not-allowed"
            title="Send question"
          >
            <Send size={18} />
          </button>
        </form>

        {/* Quick hint for kids */}
        <div className="mt-1.5 flex items-center justify-between text-[11px] text-stone-500 px-1">
          <span>
            {chatAdLocked
              ? 'Ad required to unlock 2 more free chats'
              : `💡 Tap 🎙️ to talk • ${chatsRemainingBeforeAd} free chat${
                  chatsRemainingBeforeAd === 1 ? '' : 's'
                } before quick ad`}
          </span>
          <span className="font-semibold text-amber-800">
            {studentProfile ? 'Cloud Memory Active • Free' : '100% Free Education'}
          </span>
        </div>
      </div>

      {/* Direct Confidential Urgent Help Modal */}
      {isHelpModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-5 sm:p-6 space-y-4 shadow-xl border border-stone-200">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-black text-stone-900">
                  Confidential Urgent Help to Founder
                </h3>
                <p className="text-xs text-stone-600 mt-0.5">
                  Experiencing hunger, physical danger, or an unusual financial crisis? Send a private alert to{' '}
                  <strong>Reclar D. Chaves</strong> so we can look for ways to help.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsHelpModalOpen(false)}
                className="text-stone-400 hover:text-stone-700 p-1 cursor-pointer"
                aria-label="Close Urgent Help form"
              >
                <X size={18} />
              </button>
            </div>

            <div className="bg-rose-50 border border-rose-200 rounded-xl p-3 text-[11px] text-rose-900">
              <strong>Immediate Danger?</strong> Contact PH Emergency <strong>911</strong>, DSWD Crisis Line{' '}
              <strong>1343 / (02) 8931-8101</strong>, or NCMH Crisis <strong>1553 / 0917-899-8727</strong>.
            </div>

            {helpError && (
              <div className="bg-rose-50 border border-rose-200 text-rose-800 rounded-xl px-3 py-2 text-xs font-semibold">
                {helpError}
              </div>
            )}

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const trimmedMsg = helpMessage.trim();
                if (!trimmedMsg) return;
                setHelpSubmitting(true);
                setHelpError(null);

                try {
                  let activeUser = authUser;
                  if (!activeUser) {
                    const cred = await signInWithPopup(auth, googleProvider);
                    activeUser = cred.user;
                  }
                  const alertId = await createDistressAlert(activeUser, {
                    studentName: studentProfile?.displayName || activeUser.displayName || undefined,
                    gradeLevel: studentProfile?.gradeLevel || gradeLevel,
                    schoolName: studentProfile?.schoolName,
                    category: helpCategory,
                    severity: helpCategory === 'danger' ? 'critical' : 'high',
                    source: 'direct-help-form',
                    messageText: trimmedMsg,
                    matchedSignals: 'direct urgent help submission',
                    locationHint: helpLocation.trim(),
                    contactHint: helpContact.trim(),
                  });
                  setDistressBanner({
                    category: helpCategory,
                    severity: helpCategory === 'danger' ? 'critical' : 'high',
                    messageText: trimmedMsg,
                    matchedSignals: 'direct urgent help submission',
                    alertId,
                    savedToFounder: true,
                    requiresSignIn: false,
                    isSubmitting: false,
                    locationHint: helpLocation.trim(),
                    contactHint: helpContact.trim(),
                    detailsSaved: Boolean(helpLocation.trim() || helpContact.trim()),
                    errorMsg: null,
                  });
                  setHelpMessage('');
                  setHelpLocation('');
                  setHelpContact('');
                  setIsHelpModalOpen(false);
                } catch (err: any) {
                  setHelpError(err?.message || 'Unable to submit help request right now.');
                } finally {
                  setHelpSubmitting(false);
                }
              }}
              className="space-y-3 text-xs"
            >
              <div>
                <label className="block font-bold text-stone-700 mb-1">What kind of urgent help do you need?</label>
                <select
                  value={helpCategory}
                  onChange={(e) => setHelpCategory(e.target.value as DistressCategory)}
                  className="w-full border border-stone-300 rounded-xl px-3 py-2 font-semibold bg-white"
                >
                  <option value="hunger">Hunger / Need Food or Rice</option>
                  <option value="danger">Safety / Physical Danger or Emergency</option>
                  <option value="financial">Unusual Financial Problem (Rent, Hospital, Tuition)</option>
                  <option value="mixed">Multiple Urgent Problems</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-stone-700 mb-1">
                  Tell the Founder what is happening <span className="text-rose-600">*</span>
                </label>
                <textarea
                  rows={3}
                  required
                  maxLength={4000}
                  value={helpMessage}
                  onChange={(e) => setHelpMessage(e.target.value)}
                  placeholder="Share clearly what happened and what help would make the biggest difference today..."
                  className="w-full border border-stone-300 rounded-xl px-3 py-2"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-stone-700 mb-1">Barangay / City (Optional)</label>
                  <input
                    type="text"
                    maxLength={150}
                    value={helpLocation}
                    onChange={(e) => setHelpLocation(e.target.value)}
                    placeholder="Where are you located?"
                    className="w-full border border-stone-300 rounded-xl px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-bold text-stone-700 mb-1">Contact / Trusted Adult (Optional)</label>
                  <input
                    type="text"
                    maxLength={120}
                    value={helpContact}
                    onChange={(e) => setHelpContact(e.target.value)}
                    placeholder="Phone or messenger handle"
                    className="w-full border border-stone-300 rounded-xl px-3 py-2"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                <a
                  href={`mailto:${FOUNDER_EMAIL}?subject=${encodeURIComponent(
                    'Urgent Help Request — Chat Sir Lax'
                  )}&body=${encodeURIComponent(helpMessage)}`}
                  className="inline-flex items-center gap-1 text-stone-600 hover:text-stone-900 font-semibold underline"
                >
                  <Mail size={13} /> Or email {FOUNDER_EMAIL}
                </a>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsHelpModalOpen(false)}
                    className="bg-stone-100 hover:bg-stone-200 text-stone-700 font-bold px-4 py-2 rounded-xl cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={helpSubmitting || !helpMessage.trim()}
                    className="bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white font-bold px-4 py-2 rounded-xl cursor-pointer"
                  >
                    {helpSubmitting
                      ? 'Sending...'
                      : authUser
                      ? 'Send Alert to Founder'
                      : 'Sign In & Send Alert'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
