import { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { DashboardSkeleton } from '../../components/ui/SkeletonLoader';
import IDCard from '../../components/dashboard/IDCard';
import api from '../../utils/api';
import {
    IoCalendarOutline, IoCashOutline, IoBookOutline, IoNotificationsOutline, IoPersonOutline,
    IoIdCardOutline, IoCloseCircle, IoChatbubblesOutline, IoHelpCircleOutline, IoNewspaper,
    IoArrowForward, IoFlashOutline, IoSparklesOutline, IoLockClosedOutline, IoGiftOutline,
    IoAlertCircleOutline, IoTimeOutline, IoDocumentTextOutline, IoLocation, IoLogInOutline,
    IoLogOutOutline, IoTimerOutline, IoInformationCircleOutline, IoGridOutline, IoCloseOutline,
    IoCheckmarkCircleOutline, IoCheckmarkDoneOutline, IoCheckmarkOutline, IoLanguageOutline, IoTrophyOutline,
    IoDesktopOutline, IoPlayCircleOutline, IoSadOutline,
} from 'react-icons/io5';
import AttendanceScanner from '../../components/student/AttendanceScanner';
import HelpSupportModal from '../../components/student/HelpSupportModal';
import RequestHistoryModal from '../../components/student/RequestHistoryModal';
import RequestFeedbackModal from '../../components/student/RequestFeedbackModal';
import LmsGuideSection from '../../components/student/LmsGuideSection';
import NewspaperModal from '../../components/student/NewspaperModal';
import InactiveScreen from '../../components/student/InactiveScreen';
import Footer from '../../components/layout/Footer';
import FormattedQuizText from '../../components/common/QuizTextFormatter';
import PortalShell, { views } from '../../components/portal/PortalShell';
import LearningHub from '../../components/portal/LearningHub';
import Overview from '../../components/portal/Overview';
import { formatDesks } from '../../components/portal/desks';

const EXAM_TARGET_NAMES = {
    'ssc_cgl': 'SSC CGL',
    'ssc_chsl': 'SSC CHSL',
    'ssc_gd': 'SSC GD Constable',
    'ssc_mts': 'SSC MTS',
    'ssc_cpo': 'SSC CPO',
    'upsc_cse': 'UPSC CSE',
    'upsc_cds': 'UPSC CDS',
    'ibps_po': 'IBPS PO',
    'ibps_clerk': 'IBPS Clerk',
    'sbi_po': 'SBI PO',
    'sbi_clerk': 'SBI Clerk',
    'rrb_ntpc': 'RRB NTPC',
    'jee_main': 'JEE Main',
    'neet_ug': 'NEET UG',
    'bpsc_pre': 'BPSC CCE Prelims',
    'bpse_pre': 'BPSC CCE Prelims',
    'class_6': 'Class 6',
    'class_7': 'Class 7',
    'class_8': 'Class 8',
    'class_9': 'Class 9',
    'class_10': 'Class 10',
    'class_11': 'Class 11',
    'class_12': 'Class 12',
    'generic': 'General Aptitude & Knowledge'
};

const fmt12h = (t) => {
    if (!t) return '';
    const [h, m] = t.split(':').map(Number);
    if (isNaN(h)) return t;
    const ampm = h >= 12 ? 'PM' : 'AM';
    const h12 = h % 12 || 12;
    return `${h12}:${String(m || 0).padStart(2, '0')} ${ampm}`;
};

/* ─── Beep + Vibrate (same pattern as QR scanner) ───────────────── */
let _beepBuffer = null;
const _audioCtx = typeof window !== 'undefined'
    ? new (window.AudioContext || window.webkitAudioContext)()
    : null;
if (_audioCtx) {
    fetch('/beep.mp3')
        .then(r => r.arrayBuffer())
        .then(d => _audioCtx.decodeAudioData(d))
        .then(b => { _beepBuffer = b; })
        .catch(() => { _beepBuffer = null; });
}
const playSuccessBeep = () => {
    if (!_audioCtx) return;
    try {
        if (_beepBuffer) {
            const src = _audioCtx.createBufferSource();
            const gain = _audioCtx.createGain();
            src.buffer = _beepBuffer;
            gain.gain.value = 3.0;
            src.connect(gain); gain.connect(_audioCtx.destination);
            src.start(0);
        } else {
            const osc = _audioCtx.createOscillator();
            const gain = _audioCtx.createGain();
            osc.connect(gain); gain.connect(_audioCtx.destination);
            osc.type = 'square';
            osc.frequency.setValueAtTime(3800, _audioCtx.currentTime);
            gain.gain.setValueAtTime(3.0, _audioCtx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.001, _audioCtx.currentTime + 0.12);
            osc.start(_audioCtx.currentTime); osc.stop(_audioCtx.currentTime + 0.12);
        }
    } catch (_) {}
    if (navigator.vibrate) navigator.vibrate([80, 40, 80]);
};

/* ─── Location Prompt Modal ─────────────────────────────────────────── */
const LocationPromptModal = ({ onClose, onEnable, enabling }) => (
    <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
        <motion.div initial={{ opacity: 0, scale: 0.92 }} animate={{ opacity: 1, scale: 1 }}
            className="bg-white border border-amber-200 rounded-2xl p-6 max-w-sm w-full shadow-2xl relative overflow-hidden">
            <div className="absolute top-0 left-0 w-full h-0.5 bg-gradient-to-r from-amber-500 to-orange-500" />
            <button onClick={onClose} className="absolute top-4 right-4 text-gray-400 hover:text-gray-800"><IoCloseCircle size={22} /></button>
            <div className="text-center mt-2 mb-5">
                <div className="w-14 h-14 rounded-full bg-amber-500/10 border border-amber-500/25 flex items-center justify-center mx-auto mb-3">
                    <IoAlertCircleOutline className="text-amber-400 text-3xl" />
                </div>
                <h3 className="text-gray-900 font-bold text-lg">Location Access Needed</h3>
                <p className="text-gray-600 text-sm mt-2 leading-relaxed">Your attendance needs your location. Click <span className="text-amber-600 font-semibold">Enable Location</span> and allow access in the browser prompt.</p>
            </div>
            <button onClick={onEnable} disabled={enabling}
                className={`w-full py-3 mb-2.5 rounded-xl font-bold text-white flex items-center justify-center gap-2 transition-all ${enabling ? 'bg-gray-600 opacity-70 cursor-not-allowed' : 'bg-gradient-to-r from-emerald-500 to-teal-500 hover:opacity-90 shadow-lg shadow-emerald-500/25'}`}>
                {enabling ? <><IoTimeOutline size={16} className="animate-spin" />Requesting…</> : <><IoLocation size={16} />Enable Location</>}
            </button>
            <button onClick={onClose} className="w-full py-2.5 text-sm text-gray-500 hover:text-gray-800 hover:bg-gray-100 rounded-xl transition-all font-medium">Dismiss</button>
        </motion.div>
    </div>
);

/* â”€â”€â”€ Attendance Result Popup â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
const AttendanceResultCard = ({ result, onClose, forceDoubtBoard }) => {
    const isEntry = result.type === 'entry';
    const isAlreadyMarked = result.type === 'already_marked';
    const att = result.attendance || {};
    const theme = isEntry
        ? { bg: '#ffffff', border: '#a7f3d0', bar: 'from-emerald-400 to-teal-400', iconBg: 'linear-gradient(135deg,#10b981,#14b8a6)', text: '#059669', glow: '#d1fae5' }
        : isAlreadyMarked
            ? { bg: '#ffffff', border: '#fde68a', bar: 'from-amber-400 to-orange-400', iconBg: 'linear-gradient(135deg,#f59e0b,#ea580c)', text: '#d97706', glow: '#fef3c7' }
            : { bg: '#ffffff', border: '#c7d2fe', bar: 'from-indigo-400 to-blue-400', iconBg: 'linear-gradient(135deg,#6366f1,#3b82f6)', text: '#4f46e5', glow: '#e0e7ff' };

    return (
        <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
            <motion.div initial={{ opacity: 0, scale: 0.85, y: 30 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.9 }} transition={{ type: 'spring', stiffness: 280, damping: 22 }}
                className="relative w-full max-w-sm rounded-2xl overflow-hidden shadow-2xl border" style={{ background: theme.bg, borderColor: theme.border }}>
                <div className={`h-1 w-full bg-gradient-to-r ${theme.bar}`} />
                <div className="absolute -top-10 -right-10 w-40 h-40 rounded-full blur-3xl opacity-20 pointer-events-none" style={{ background: theme.glow }} />
                <div className="p-6">
                    <div className="flex items-center gap-4 mb-5">
                        <div className="w-14 h-14 rounded-2xl flex items-center justify-center shadow-lg shrink-0" style={{ background: theme.iconBg }}>
                            {isEntry ? <IoLogInOutline size={26} className="text-white" /> : isAlreadyMarked ? <IoInformationCircleOutline size={26} className="text-white" /> : <IoLogOutOutline size={26} className="text-white" />}
                        </div>
                        <div>
                            <p className="text-xs font-bold uppercase tracking-widest mb-0.5" style={{ color: theme.text }}>{isEntry ? 'Entry Marked' : isAlreadyMarked ? 'Already Marked' : 'Exit Marked'}</p>
                            <h3 className="text-gray-900 font-black text-xl">{isEntry ? 'Welcome In' : isAlreadyMarked ? 'Attendance Complete' : 'See You Next Time'}</h3>
                        </div>
                    </div>
                    <div className="space-y-2.5 mb-5">
                        {isAlreadyMarked && (
                            <p className="text-sm text-gray-600 leading-relaxed mb-3">
                                You have already completed your attendance for today.
                            </p>
                        )}
                        {/* Entry Time — always shown if present */}
                        {att.entryTime && (
                            <div className="flex items-center justify-between bg-gray-50 rounded-xl px-4 py-2.5 border border-gray-100">
                                <span className="text-xs text-gray-400 uppercase tracking-wider">Entry</span>
                                <span className="text-sm font-bold text-emerald-600">{att.entryTime}</span>
                            </div>
                        )}
                        {/* Exit Time — show for exit and already_marked */}
                        {(isAlreadyMarked || result.type === 'exit') && att.exitTime && (
                            <div className="flex items-center justify-between bg-gray-50 rounded-xl px-4 py-2.5 border border-gray-100">
                                <span className="text-xs text-gray-400 uppercase tracking-wider">Exit</span>
                                <span className="text-sm font-bold text-red-600">{att.exitTime}</span>
                            </div>
                        )}
                        {/* Duration — show for exit and already_marked */}
                        {(isAlreadyMarked || result.type === 'exit') && att.duration > 0 && (
                            <div className="flex items-center justify-between rounded-xl px-4 py-2.5 border"
                                style={{ background: '#e0e7ff', borderColor: '#c7d2fe' }}>
                                <span className="flex items-center gap-2 text-xs uppercase tracking-wider" style={{ color: '#818cf8' }}>
                                    <IoTimerOutline size={13} />Duration
                                </span>
                                <span className="text-sm font-black" style={{ color: '#4f46e5' }}>
                                    {Math.floor(att.duration / 60)}h {att.duration % 60}m
                                </span>
                            </div>
                        )}
                        {/* Notes — show for already_marked if present */}
                        {isAlreadyMarked && att.notes && (
                            <div className="flex items-center justify-between bg-gray-50 rounded-xl px-4 py-2.5 border border-gray-100">
                                <span className="text-xs text-gray-400 uppercase tracking-wider">Note</span>
                                <span className="text-xs text-amber-600 font-medium text-right max-w-[60%]">{att.notes}</span>
                            </div>
                        )}
                    </div>

                    <button onClick={onClose} className="w-full py-3 rounded-xl font-bold text-white text-sm hover:opacity-90 active:scale-95 transition-all" style={{ background: theme.iconBg }}>
                        Dismiss
                    </button>

                </div>
            </motion.div>
        </div>
    );
};

/* ══════════════════════════════════════════════════════════════════════
   MODULE-LEVEL CACHE  (survives navigate-away / back, clears on refresh)
   ══════════════════════════════════════════════════════════════════════ */
const CACHE_TTL = 3 * 60 * 1000; // 3 minutes in ms
const _cache = {};
const bustCache = (...keys) => { keys.forEach(k => { delete _cache[k]; }); };

const StudentDashboard = () => {
    const { logout, user, forceDoubtBoard, updateUser } = useAuth();
    const owner = [user?.id || user?._id, user?.examTarget].join(':');
    const isFresh = key => _cache[key]?.owner === owner && Date.now() - _cache[key].ts < CACHE_TTL;
    const setCache = (key, data) => { _cache[key] = { owner, data, ts: Date.now() }; };
    const [dashboardData, setDashboardData]           = useState(() => isFresh('dashboard') ? _cache.dashboard.data : null);
    const [loading, setLoading]                       = useState(() => !isFresh('dashboard'));
    const [showIDCard, setShowIDCard]                 = useState(false);
    const [showFeeReminder, setShowFeeReminder]       = useState(false);
    const [showScanner, setShowScanner]               = useState(false);
    const [showSupportModal, setShowSupportModal]     = useState(false);
    const [showHistoryModal, setShowHistoryModal]     = useState(false);
    const [showNewspaper, setShowNewspaper]           = useState(false);
    const [scanMessage, setScanMessage]               = useState(null);
    const [attendanceResult, setAttendanceResult]     = useState(null);
    const [showLocationPrompt, setShowLocationPrompt] = useState(false);
    const [loadingScanner, setLoadingScanner]         = useState(false);
    const [pendingFeedback, setPendingFeedback]       = useState(null);
    const [enablingLocation, setEnablingLocation]     = useState(false);
    const [cardConfig, setCardConfig]                 = useState(null);
    const [pinEnabled, setPinEnabled]                 = useState(false);
    const [manualMarkEnabled, setManualMarkEnabled]   = useState(false); // true when admin allows manual (with or without PIN)
    const [showWhatsAppGroup, setShowWhatsAppGroup]   = useState(true);
    const [showAITools, setShowAITools]               = useState(true);
    const [referralEnabled, setReferralEnabled]       = useState(true);
    const [flexibleEntry, setFlexibleEntry]           = useState(false);
    const [showPinModal, setShowPinModal]             = useState(false);
    const [pinValue, setPinValue]                     = useState('');
    const [pinLoading, setPinLoading]                 = useState(false);
    const [pinError, setPinError]                     = useState('');
    const [directMarkLoading, setDirectMarkLoading]   = useState(false);
    const { t, language } = useLanguage();
    const isActive = user?.isActive;
    const isWaiting = user?.studentType === 'waitingList'
        || dashboardData?.studentType === 'waitingList'
        || dashboardData?.user?.studentType === 'waitingList';
    const isWalkin = !isWaiting && (
        user?.studentType === 'walkin'
        || dashboardData?.studentType === 'walkin'
        || dashboardData?.user?.studentType === 'walkin'
        || Boolean(user?.flexShift?.startTime)
        || Boolean(dashboardData?.flexShift?.startTime)
        || Boolean(dashboardData?.user?.flexShift?.startTime)
    );
    const flexShift = user?.flexShift || dashboardData?.flexShift || dashboardData?.user?.flexShift;
    const occupiedFlexSeat = dashboardData?.todayWalkin?.number
        ? dashboardData.todayWalkin
        : (dashboardData?.seat?.isWalkinClaim || dashboardData?.seat?.walkinRequestId ? dashboardData.seat : null);
    const hasOccupiedFlexToday = Boolean(occupiedFlexSeat && (occupiedFlexSeat.number || occupiedFlexSeat.seatId || occupiedFlexSeat._id));

    // Flexible student desk occupancy state
    const [showOccupyModal, setShowOccupyModal]       = useState(false);
    const [occupyLoading, setOccupyLoading]           = useState(false);
    const [availFlexSeats, setAvailFlexSeats]         = useState([]);
    const [occupyingDeskId, setOccupyingDeskId]       = useState(null);
    const [occupyError, setOccupyError]               = useState('');
    const [releasingFlexDesk, setReleasingFlexDesk]   = useState(false);
    const navigate = useNavigate();

    // Engagement & Gamification States

    const [params] = useSearchParams();
    const view = Object.hasOwn(views, params.get('view')) ? params.get('view') : 'overview';
    const [quizUnavailable, setQuizUnavailable] = useState(false);
    const [streakStats, setStreakStats]               = useState(null);
    const [leaderboard, setLeaderboard]               = useState([]);
    const [leaderboardSortBy, setLeaderboardSortBy]   = useState('xp');
    const [dailyQuiz, setDailyQuiz]                   = useState(null);
    const [dailyQuizAttempted, setDailyQuizAttempted] = useState(false);
    const [dailyQuizAttempt, setDailyQuizAttempt]     = useState(null);
    const quizCompletedRef                            = useRef(null);
    const [showQuizModal, setShowQuizModal]           = useState(false);
    const [showQuizResultModal, setShowQuizResultModal] = useState(false);
    const [showSolutionsBelow, setShowSolutionsBelow] = useState(false);
    const [showReferralModal, setShowReferralModal]   = useState(false);
    const [activeUpdate, setActiveUpdate]             = useState(null);
    const [showUpdateModal, setShowUpdateModal]       = useState(false);
    const [modalLang, setModalLang]                   = useState('en');
    const [quizLang, setQuizLang]                     = useState(() => {
        try {
            return localStorage.getItem('daily_quiz_lang') || 'en';
        } catch (_) {
            return 'en';
        }
    });
    const [showQuizLangModal, setShowQuizLangModal]   = useState(false);
    const handleSetQuizLang = (lang) => {
        setQuizLang(lang);
        try {
            localStorage.setItem('daily_quiz_lang', lang);
        } catch (_) {}
    };
    const [quizAnswers, setQuizAnswers]               = useState([null, null, null, null, null]);
    const [currentQuizQuestionIndex, setCurrentQuizQuestionIndex] = useState(0);
    const [quizSubmitting, setQuizSubmitting]         = useState(false);
    const [quizError, setQuizError]                   = useState('');
    const [leaderboardLoading, setLeaderboardLoading] = useState(false);
    const [aiInsight, setAiInsight]                   = useState(null); // { score, level, insight }

    // ── Institutional Holiday Gate ("Got It" / "Remind Later" Modal & Banner in IST Asia/Kolkata) ──
    const HOLIDAY_ACK_KEY = 'lms_ack_holidays_v1';
    const [acknowledgedHolidays, setAcknowledgedHolidays] = useState(() => {
        try {
            return JSON.parse(localStorage.getItem('lms_ack_holidays_v1') || '{}');
        } catch (_) {
            return {};
        }
    });
    const [forceShowHolidayModal, setForceShowHolidayModal] = useState(false);
    const [snoozedHolidayModal, setSnoozedHolidayModal] = useState(false);
    const [holidayClockTick, setHolidayClockTick] = useState(() => Date.now());

    // Live 30-second tick so expired holidays (by IST date or partial endTime) auto-remove while dashboard is open
    useEffect(() => {
        const timer = setInterval(() => {
            setHolidayClockTick(Date.now());
        }, 30000);
        return () => clearInterval(timer);
    }, []);

    const toISTDateStr = (d) => {
        try {
            return new Date(d).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
        } catch (_) {
            const istShifted = new Date(new Date(d).getTime() + 330 * 60 * 1000);
            return istShifted.toISOString().slice(0, 10);
        }
    };

    const getISTMinutesNow = (ts = Date.now()) => {
        try {
            const parts = new Intl.DateTimeFormat('en-GB', {
                timeZone: 'Asia/Kolkata',
                hour: '2-digit',
                minute: '2-digit',
                hour12: false
            }).formatToParts(new Date(ts));
            const h = parseInt(parts.find(p => p.type === 'hour')?.value || '0', 10) % 24;
            const m = parseInt(parts.find(p => p.type === 'minute')?.value || '0', 10);
            return h * 60 + m;
        } catch (_) {
            const istShifted = new Date(ts + 330 * 60 * 1000);
            return istShifted.getUTCHours() * 60 + istShifted.getUTCMinutes();
        }
    };

    const todayISTStr = toISTDateStr(holidayClockTick);
    const nowISTMins = getISTMinutesNow(holidayClockTick);

    const getHolidayAckId = (h) => `${h._id}_${h.updatedAt || h.date || ''}`;

    // Filter activeHolidays strictly in IST (Asia/Kolkata):
    // 1. Remove any holiday whose IST date is in the past (< todayISTStr) — e.g. on 18th IST, 17th is removed and 19th is kept.
    // 2. Remove today's partial holiday once current IST time reaches/passes endTime (nowISTMins >= endTotalMins).
    const activeHolidaysList = (dashboardData?.activeHolidays || []).filter((h) => {
        const hDateIST = h.dateIST || toISTDateStr(h.date);
        if (hDateIST < todayISTStr) return false;
        if (hDateIST === todayISTStr && h.isPartial && h.endTime && h.endTime.includes(':')) {
            const [endH, endM] = h.endTime.split(':').map(Number);
            if (!isNaN(endH)) {
                const endTotalMins = endH * 60 + (endM || 0);
                if (nowISTMins >= endTotalMins) return false;
            }
        }
        return true;
    });

    const [showUpcomingHolidayListModal, setShowUpcomingHolidayListModal] = useState(false);
    const [showHolidayListInstructions, setShowHolidayListInstructions] = useState(false);
    const [showHolidayGateInstructions, setShowHolidayGateInstructions] = useState(false);
    const currentISTYearNum = parseInt(todayISTStr.slice(0, 4), 10) || new Date().getFullYear();
    const [selectedStudentHolidayYear, setSelectedStudentHolidayYear] = useState(currentISTYearNum);
    const [studentHolidayFilter, setStudentHolidayFilter] = useState('all'); // 'all' | 'upcoming' | 'past'

    // All Admin-stored holidays across years (1 Jan – 31 Dec), enriched in IST (Asia/Kolkata):
    // Includes:
    //  - Previous Declared Holidays (hDateIST < todayISTStr)
    //  - Today's Holiday(s) (hDateIST === todayISTStr)
    //  - Upcoming Officially Declared Holidays (hDateIST >= todayISTStr && !isTentative)
    //  - Upcoming Listed Tentative Holidays (isTentative: true)
    const allStoredHolidays = (dashboardData?.upcomingHolidayList || [])
        .map((h) => {
            const hDateIST = h.dateIST || toISTDateStr(h.date);
            const hYear = Number(h.year || parseInt(hDateIST.slice(0, 4), 10) || currentISTYearNum);
            const isPast = hDateIST < todayISTStr;
            const isToday = hDateIST === todayISTStr;
            const isUpcoming = hDateIST >= todayISTStr;
            return {
                ...h,
                dateIST: hDateIST,
                year: hYear,
                isPast,
                isToday,
                isUpcoming
            };
        })
        .sort((a, b) => {
            const cmp = (b.dateIST || '').localeCompare(a.dateIST || '');
            if (cmp !== 0) return cmp;
            return new Date(b.updatedAt || b.createdAt || b.date || 0) - new Date(a.updatedAt || a.createdAt || a.date || 0);
        });

    const availableStudentHolidayYears = (() => {
        const yearSet = new Set(allStoredHolidays.map(h => h.year));
        if (Array.isArray(dashboardData?.holidayListYears)) {
            dashboardData.holidayListYears.forEach(y => {
                if (y) yearSet.add(Number(y));
            });
        }
        if (yearSet.size === 0) yearSet.add(currentISTYearNum);
        return Array.from(yearSet).sort((a, b) => b - a);
    })();

    const activeSelectedHolidayYear = availableStudentHolidayYears.includes(Number(selectedStudentHolidayYear))
        ? Number(selectedStudentHolidayYear)
        : (availableStudentHolidayYears.includes(currentISTYearNum)
            ? currentISTYearNum
            : availableStudentHolidayYears[0]);

    const selectedYearAllHolidays = allStoredHolidays.filter(
        (h) => Number(h.year) === Number(activeSelectedHolidayYear)
    );
    const selectedYearUpcomingHolidays = selectedYearAllHolidays.filter((h) => !h.isPast);
    const selectedYearPastHolidays = selectedYearAllHolidays.filter((h) => h.isPast);

    const displayedYearHolidays =
        studentHolidayFilter === 'upcoming'
            ? selectedYearUpcomingHolidays
            : studentHolidayFilter === 'past'
                ? selectedYearPastHolidays
                : selectedYearAllHolidays;

    const isHolidayListVisibleOnDashboard =
        dashboardData?.showHolidayListOnDashboard === true && allStoredHolidays.length > 0;

    const activeTodayHoliday = activeHolidaysList.find(
        (h) => (h.dateIST || toISTDateStr(h.date)) === todayISTStr
    ) || null;

    const unacknowledgedHolidays = activeHolidaysList.filter(h => !acknowledgedHolidays[getHolidayAckId(h)]);
    const showHolidayGateModal = (!snoozedHolidayModal && unacknowledgedHolidays.length > 0) || (forceShowHolidayModal && activeHolidaysList.length > 0);
    const holidaysToDisplay = unacknowledgedHolidays.length > 0 ? unacknowledgedHolidays : activeHolidaysList;

    // Group multi-day holidays (by batchId or same name + timing) for clean presentation
    const groupedHolidaysToDisplay = (() => {
        const groups = [];
        const map = new Map();
        holidaysToDisplay.forEach((h) => {
            const key = h.batchId || `${h.name}__${h.isPartial ? `${h.startTime}-${h.endTime}` : 'full'}__${h.description || ''}`;
            if (!map.has(key)) {
                const group = {
                    key,
                    name: h.name,
                    description: h.description || '',
                    isPartial: !!h.isPartial,
                    startTime: h.startTime || null,
                    endTime: h.endTime || null,
                    dates: [h.date],
                    items: [h]
                };
                map.set(key, group);
                groups.push(group);
            } else {
                const g = map.get(key);
                g.dates.push(h.date);
                g.items.push(h);
            }
        });
        return groups;
    })();

    const handleRemindLaterHolidays = () => {
        // Dismiss for current session view without persisting to localStorage, so it reminds again on next dashboard open
        setSnoozedHolidayModal(true);
        setForceShowHolidayModal(false);
    };

    const handleAcknowledgeHolidays = () => {
        const nextAck = { ...acknowledgedHolidays };
        activeHolidaysList.forEach((h) => {
            nextAck[getHolidayAckId(h)] = true;
        });
        setAcknowledgedHolidays(nextAck);
        setSnoozedHolidayModal(false);
        setForceShowHolidayModal(false);
        try {
            localStorage.setItem(HOLIDAY_ACK_KEY, JSON.stringify(nextAck));
        } catch (_) {}
    };

    const SETTINGS_KEY = 'lms_location_required';
    const getLocationRequired = () => { try { const c = localStorage.getItem(SETTINGS_KEY); if (c !== null) return c === 'true'; } catch (_) { } return true; };
    const fetchCardConfig = async () => {
        if (isFresh('cardConfig')) {
            setCardConfig(_cache.cardConfig.data);
            return;
        }
        try {
            const res = await api.get('/student/card-config');
            setCardConfig(res.data);
            setCache('cardConfig', res.data);
        } catch { /* use defaults if fails */ }
    };

    const fetchEngagementData = async () => {
        if (isFresh('engagement')) {
            const d = _cache.engagement.data;
            setStreakStats(d.streakStats);
            setDailyQuiz(d.dailyQuiz);
            setDailyQuizAttempted(d.dailyQuizAttempted);
            setDailyQuizAttempt(d.dailyQuizAttempt);
            setAiInsight(d.aiInsight || null);
            setQuizUnavailable(!d.dailyQuiz);
            return;
        }

        let streakStats = null;
        let dailyQuiz = null, dailyQuizAttempted = false, dailyQuizAttempt = null;
        let aiInsight = null;

        try {
            const statsRes = await api.get('/student/engagement/streak-stats');
            if (statsRes.data.success) {
                streakStats = statsRes.data.stats;
                setStreakStats(streakStats);
            }
        } catch (e) {
            console.error('Error fetching streak stats:', e);
        }

        try {
            const quizRes = await api.get('/student/engagement/daily-quiz');
            if (quizRes.data.success) {
                dailyQuiz = quizRes.data.quiz;
                dailyQuizAttempted = quizRes.data.attempted;
                dailyQuizAttempt = quizRes.data.attempt;
                setDailyQuiz(dailyQuiz);
                setDailyQuizAttempted(dailyQuizAttempted);
                setDailyQuizAttempt(dailyQuizAttempt);
            }
        } catch (e) {
            console.error('Error fetching daily quiz:', e);
        } finally {
            setQuizUnavailable(!dailyQuiz);
        }

        // Fetch AI Insight of the Day (readiness score) — non-critical, silent fail
        try {
            const insightRes = await api.get('/student/ai/readiness-score');
            if (insightRes.data.success) {
                aiInsight = { score: insightRes.data.score, level: insightRes.data.level, insight: insightRes.data.insight };
                setAiInsight(aiInsight);
            }
        } catch (_) { /* non-critical */ }

        if (dailyQuiz) setCache('engagement', { streakStats, dailyQuiz, dailyQuizAttempted, dailyQuizAttempt, aiInsight });

    };

    const fetchLeaderboard = async (sortByValue) => {
        setLeaderboardLoading(true);
        try {
            const res = await api.get(`/student/engagement/leaderboard?sortBy=${sortByValue}`);
            if (res.data.success) {
                setLeaderboard(res.data.leaderboard);
            }
        } catch (e) {
            console.error('Error fetching leaderboard:', e);
        } finally {
            setLeaderboardLoading(false);
        }
    };

    const fetchActiveUpdate = async () => {
        try {
            const res = await api.get('/student/updates/latest');
            if (res.data.success) {
                setActiveUpdate(res.data.update);
            }
        } catch (e) {
            console.error('Error fetching latest active update:', e);
        }
    };

    useEffect(() => {
        if (view === 'leaderboard' && isActive) fetchLeaderboard(leaderboardSortBy);
    }, [view, leaderboardSortBy, isActive]);

    useEffect(() => {
        if (showSolutionsBelow && dailyQuizAttempted) {
            quizCompletedRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
    }, [showSolutionsBelow, dailyQuizAttempted, view]);

    useEffect(() => {
        // Always bust dashboard cache on mount so fee reminder is always fresh
        bustCache('dashboard');
        setLoading(true);
        fetchDashboardData();
        fetchCardConfig();
        fetchPinStatus();
        fetchPendingFeedback();
        fetchEngagementData();
        fetchActiveUpdate();
    }, []);
    
    useEffect(() => {
        if (dashboardData?.feeReminder?.show) {
            setShowFeeReminder(true);
        }
    }, [dashboardData?.feeReminder?.show, dashboardData?.feeReminder?.amount]);

    const fetchPinStatus = async () => {
        if (isFresh('settings')) {
            const s = _cache.settings.data;
            setPinEnabled(!!s.pinAttendanceEnabled);
            setManualMarkEnabled(true);
            setShowWhatsAppGroup(s.showWhatsAppGroup !== false);
            setShowAITools(s.showAITools !== false);
            setReferralEnabled(!!s.referral?.enabled);
            setFlexibleEntry(!!s.flexibleEntry);
            return;
        }
        try {
            const res = await api.get('/public/settings');
            const s = res.data?.settings;
            if (s) {
                setPinEnabled(!!s.pinAttendanceEnabled);
                setManualMarkEnabled(true);
                setShowWhatsAppGroup(s.showWhatsAppGroup !== false);
                setShowAITools(s.showAITools !== false);
                setReferralEnabled(!!s.referral?.enabled);
                setFlexibleEntry(!!s.flexibleEntry);
                setCache('settings', s);
                // also update the location localStorage key
                localStorage.setItem(SETTINGS_KEY, String(s.locationAttendance !== false));
            }
        } catch (_) {}
    };

    const fetchPendingFeedback = async () => {
        if (isFresh('feedback')) {
            setPendingFeedback(_cache.feedback.data);
            return;
        }
        try {
            const { data } = await api.get('/student/request/pending-feedback');
            if (data?.success && data.request) {
                setPendingFeedback(data.request);
                setCache('feedback', data.request);
            }
        } catch (error) {
            console.error('Error fetching pending feedback:', error);
        }
    };

    const fetchDashboardData = async (force = false) => {
        if (!force && isFresh('dashboard')) {
            const cached = _cache.dashboard.data;
            setDashboardData(cached);
            if (cached?.flexibleEntry !== undefined) setFlexibleEntry(!!cached.flexibleEntry);
            setLoading(false);
            return;
        }
        if (force) bustCache('dashboard');
        try { 
            const res = await api.get('/student/dashboard'); 
            const data = res.data.data;
            setDashboardData(data);
            if (data?.mobile && (!user?.mobile || user.mobile !== data.mobile) && updateUser) {
                updateUser({ mobile: data.mobile });
            }
            if (data?.flexibleEntry !== undefined) setFlexibleEntry(!!data.flexibleEntry);
            const isMarked = !!data?.attendance?.markedToday;
            if (isMarked) {
                localStorage.setItem('attendance_marked_date', new Date().toDateString());
            } else {
                localStorage.removeItem('attendance_marked_date');
            }
            setCache('dashboard', data);
        } catch (e) { 
            console.error(e); 
        } finally { 
            setLoading(false); 
        }
    };

    const handleOpenOccupyModal = async () => {
        setShowOccupyModal(true);
        setOccupyLoading(true);
        setOccupyError('');
        try {
            const targetDate = new Date().toISOString().slice(0, 10);
            let queryStr = `date=${targetDate}`;
            if (flexShift?.startTime && flexShift?.endTime) {
                queryStr += `&startTime=${flexShift.startTime}&endTime=${flexShift.endTime}`;
            }
            const res = await api.get(`/walkin/available-seats?${queryStr}`);
            setAvailFlexSeats(res.data.seats || []);
        } catch (err) {
            console.error('Error fetching available seats:', err);
            setOccupyError('Failed to load available desks. Please try again.');
            setAvailFlexSeats([]);
        } finally {
            setOccupyLoading(false);
        }
    };

    const handleOccupyDesk = async (seatId) => {
        setOccupyingDeskId(seatId);
        setOccupyError('');
        try {
            const targetDate = new Date().toISOString().slice(0, 10);
            await api.post('/walkin/occupy', {
                seatId,
                date: targetDate,
                startTime: flexShift?.startTime,
                endTime: flexShift?.endTime
            });
            playSuccessBeep();
            setShowOccupyModal(false);
            await fetchDashboardData(true);
        } catch (err) {
            setOccupyError(err?.response?.data?.message || 'Failed to occupy desk');
        } finally {
            setOccupyingDeskId(null);
        }
    };

    const handleReleaseFlexDesk = async () => {
        if (!window.confirm('Release your occupied desk for today? You can choose another free desk anytime.')) return;
        setReleasingFlexDesk(true);
        try {
            await api.delete('/walkin/occupy');
            playSuccessBeep();
            await fetchDashboardData(true);
        } catch (err) {
            alert(err?.response?.data?.message || 'Failed to release desk');
        } finally {
            setReleasingFlexDesk(false);
        }
    };

    const handleLogout = () => { logout(); };


    const getLocation = () => new Promise((resolve, reject) => {
        if (!navigator.geolocation) { reject(new Error('Geolocation not supported.')); return; }
        navigator.geolocation.getCurrentPosition(
            p => resolve({ latitude: p.coords.latitude, longitude: p.coords.longitude }),
            () => reject(new Error('Location denied. Please allow location to mark attendance.')),
            { timeout: 10000, maximumAge: 0 }
        );
    });

    const handleOpenScanner = async () => {
        if (attendanceTimeCheck.locked) {
            setScanMessage({ type: 'error', text: attendanceTimeCheck.windowText });
            setTimeout(() => setScanMessage(null), 6000);
            return;
        }
        const isLocationRequired = getLocationRequired();
        if (isLocationRequired) {
            setLoadingScanner(true);
            try { await getLocation(); setShowScanner(true); } catch { setShowLocationPrompt(true); } finally { setLoadingScanner(false); }
        } else { setShowScanner(true); }
    };

    const handleEnableLocation = async () => {
        setEnablingLocation(true);
        try { await getLocation(); setShowLocationPrompt(false); setShowScanner(true); }
        catch { setScanMessage({ type: 'error', text: 'Location still denied. Check site settings.' }); setTimeout(() => setScanMessage(null), 5000); }
        finally { setEnablingLocation(false); }
    };

    const handleDismissAttendanceResult = () => {
        setAttendanceResult(null);
    };

    const markAttendanceSuccess = (data) => {
        const isNew = data.type !== 'already_marked';
        if (isNew) playSuccessBeep();
        localStorage.setItem('attendance_marked_date', new Date().toDateString());
        setAttendanceResult({
            type: data.type,
            attendance: data.attendance,
            message: data.message
        });
        if (isNew) {
            bustCache('dashboard');
            fetchDashboardData();
        }
    };

    const handleQrScan = async (token) => {
        setShowScanner(false);
        try {
            const isLocationRequired = getLocationRequired();
            let coords = {};
            if (isLocationRequired) { try { coords = await getLocation(); } catch (e) { setScanMessage({ type: 'error', text: e.message }); setTimeout(() => setScanMessage(null), 6000); return; } }
            const res = await api.post('/student/attendance/qr-scan', { qrToken: token, ...coords });
            if (res.data.success) {
                markAttendanceSuccess(res.data);
            }
        } catch (e) { setScanMessage({ type: 'error', text: e.response?.data?.message || 'Scan failed' }); setTimeout(() => setScanMessage(null), 6000); }
    };
    const handlePinAttendance = async () => {
        if (attendanceTimeCheck.locked) {
            setPinError(attendanceTimeCheck.windowText);
            return;
        }
        const trimmed = pinValue.trim();
        if (!trimmed) { setPinError('Please enter your PIN.'); return; }
        setPinLoading(true); setPinError('');
        try {
            const res = await api.post('/student/attendance/mark-pin', { pin: trimmed });
            if (res.data.success) {
                setShowPinModal(false);
                setPinValue('');
                markAttendanceSuccess(res.data);
            }
        } catch (e) {
            setPinError(e.response?.data?.message || 'PIN incorrect or attendance failed.');
        } finally { setPinLoading(false); }
    };

    const handleDirectMark = async () => {
        if (attendanceTimeCheck.locked) {
            setPinError(attendanceTimeCheck.windowText);
            return;
        }
        setDirectMarkLoading(true);
        try {
            const res = await api.post('/student/attendance/mark-direct');
            if (res.data.success) {
                setShowPinModal(false);
                markAttendanceSuccess(res.data);
            }
        } catch (e) {
            // Show error INSIDE the modal (not as a toast behind the backdrop)
            setPinError(e.response?.data?.message || 'Could not mark attendance. Please try again.');
            // Modal stays open so student can read the wait message clearly
        } finally { setDirectMarkLoading(false); }
    };

    const handleWithoutCamera = () => {
        // Always open the modal — PIN input shown conditionally inside
        setShowPinModal(true); setPinError(''); setPinValue('');
    };

    // ── Attendance time-window check (IST: Asia/Kolkata) ────────────────────
    // Hard Rule: 9:00 PM (21:00) to 6:00 AM (06:00) IST is ALWAYS locked.
    const attendanceTimeCheck = (() => {
        const LIB_OPEN  = 6 * 60;  // 06:00 AM IST
        const LIB_CLOSE = 21 * 60; // 09:00 PM IST

        if (nowISTMins < LIB_OPEN || nowISTMins >= LIB_CLOSE) {
            return {
                locked: true,
                windowText: 'Attendance cannot be marked between 9:00 PM and 6:00 AM. Allowed hours: 6:00 AM – 9:00 PM.'
            };
        }

        // Read flexibleEntry directly from dashboardData (most reliable source)
        const isFlexible = !!(dashboardData?.flexibleEntry ?? flexibleEntry);
        if (!isFlexible) return { locked: false, windowText: '' };

        const rawShifts = Array.isArray(dashboardData?.seat?.shifts)
            ? dashboardData.seat.shifts.filter(s => s?.startTime && s?.endTime)
            : [];
        const details = dashboardData?.seat?.shiftDetails;
        if (!rawShifts.length && details?.startTime && details?.endTime) rawShifts.push(details);

        const tempShifts = (dashboardData?.tempAssignments || [])
            .filter(ta => ta?.startTime && ta?.endTime)
            .map(ta => ({ startTime: ta.startTime, endTime: ta.endTime }));

        const allShifts = [...rawShifts, ...tempShifts];
        if (!allShifts.length && flexShift?.startTime && flexShift?.endTime) {
            allShifts.push({ startTime: flexShift.startTime, endTime: flexShift.endTime });
        }
        if (!allShifts.length) return { locked: false, windowText: '' };

        const fmt = (m) => {
            const h = Math.floor(m / 60) % 24, mn = m % 60;
            const hh = h % 12 === 0 ? 12 : h % 12;
            return mn === 0 ? `${hh}:00 ${h >= 12 ? 'PM' : 'AM'}` : `${hh}:${String(mn).padStart(2,'0')} ${h >= 12 ? 'PM' : 'AM'}`;
        };

        let inWindow = false, minOpen = Infinity, maxClose = -Infinity;
        allShifts.forEach(sh => {
            const [sH, sM] = sh.startTime.split(':').map(Number);
            const [eH, eM] = sh.endTime.split(':').map(Number);
            const open  = Math.max(LIB_OPEN, sH * 60 + sM - 60);
            const close = Math.min(LIB_CLOSE, eH * 60 + eM + 60);
            if (nowISTMins >= open && nowISTMins < close) inWindow = true;
            if (open < minOpen) minOpen = open;
            if (close > maxClose) maxClose = close;
        });

        return { locked: !inWindow, windowText: `You can only mark attendance between ${fmt(minOpen)} and ${fmt(maxClose)}.` };
    })();


    if (loading) return <DashboardSkeleton />;
    /* -- Inactive guard -- blocks all dashboard access -- */
    if (!isActive) {
        return <InactiveScreen user={user} onLogout={handleLogout} />;
    }

    // ── Dynamic section visibility ──────────────────────────────────────────────
    const visibleAiCards = (() => {
        if (!showAITools) return [];
        // IDs must match backend DEFAULT_AI_STUDY_SUITE exactly
        const BASE_AI = [
            { id: 'ai-study-plan', label: 'Study Plan',       desc: 'AI weekly schedule',  accentColor: '#6366f1', icon: IoBookOutline,         link: '/student/ai/study-planner'        },
            { id: 'ai-test',       label: 'Test Analyzer',    desc: 'Weak area insights',  accentColor: '#ea580c', icon: IoSparklesOutline,     link: '/student/ai/test-analyzer'        },
            { id: 'ai-notes',      label: 'Note Summarizer',  desc: 'Paste and summarize', accentColor: '#7c3aed', icon: IoDocumentTextOutline, link: '/student/ai/note-summarizer'      },
            { id: 'ai-ca-quiz',    label: 'News Quiz',        desc: 'Quiz from articles',  accentColor: '#0ea5e9', icon: IoGridOutline,         link: '/student/ai/current-affairs-quiz' },
            { id: 'ai-tasks',      label: 'Task Suggestions', desc: 'Smart daily tasks',   accentColor: '#f97316', icon: IoFlashOutline,        link: '/student/ai/task-suggestions'     },
            { id: 'ai-readiness',  label: 'Readiness Score',  desc: 'Your exam readiness', accentColor: '#16a34a', icon: IoTrophyOutline,       link: '/student/ai/readiness-score'      },
        ];
        const cfg = cardConfig?.aiStudySuite;
        if (!cfg || cfg.length === 0) return BASE_AI;
        const result = BASE_AI
            .map(card => { const cf = cfg.find(x => x.id === card.id); return cf ? { ...card, _order: cf.order ?? 99, _visible: cf.visible !== false, _isNew: !!cf.isNew } : { ...card, _order: 99, _visible: true, _isNew: false }; })
            .filter(card => card._visible)
            .sort((a, b) => (a._order ?? 99) - (b._order ?? 99));
        return result;
    })();

    const visibleQaCards = (() => {
        // IDs must match backend DEFAULT_QUICK_ACTIONS exactly
        const BASE_QA = [
            { id: 'id-card',        icon: IoIdCardOutline,      label: 'ID Card',        accentColor: '#6366f1', action: () => setShowIDCard(true) },
            { id: 'planner',        icon: IoBookOutline,        label: 'Planner',        accentColor: '#ec4899', link: '/student/planner' },
            { id: 'discussion',     icon: IoChatbubblesOutline, label: 'Discussion',     accentColor: '#f97316', link: '/student/chat' },
            { id: 'newspaper',      icon: IoNewspaper,          label: 'Newspaper',      accentColor: '#8b5cf6', action: () => setShowNewspaper(true) },
            { id: 'current-affairs',icon: IoGridOutline,        label: 'Current Affairs',accentColor: '#38bdf8', link: '/student/current-affairs', live: true },
            { id: 'exam-alerts',    icon: IoAlertCircleOutline, label: 'Exam Alerts',    accentColor: '#f97316', link: '/student/exam-alerts', live: true },
            { id: 'my-report',      icon: IoDocumentTextOutline,label: 'My Report',      accentColor: '#14b8a6', link: '/student/report' },
            { id: 'ask-ai',         icon: IoSparklesOutline,    label: 'Doubt Board',    accentColor: '#FACC15', link: '/student/doubt', desc: dashboardData?.doubtCredits != null ? `${dashboardData.doubtCredits}/${dashboardData.maxDoubtCredits || dashboardData.doubtCredits} credits` : 'AI powered' },
            { id: 'support',        icon: IoHelpCircleOutline,  label: 'Support',        accentColor: '#eab308', action: () => setShowSupportModal(true), badge: dashboardData?.requestsCount || 0 },
        ];
        const cfg = cardConfig?.quickActions;
        if (!cfg || cfg.length === 0) return BASE_QA;
        return BASE_QA
            .map(card => { const cf = cfg.find(x => x.id === card.id); return cf ? { ...card, _order: cf.order ?? 99, _visible: cf.visible !== false, _isNew: !!cf.isNew } : { ...card, _order: 99, _visible: true, _isNew: false }; })
            .filter(card => card._visible)
            .sort((a, b) => (a._order ?? 99) - (b._order ?? 99));
    })();

    const visibleLearningCards = (() => {
        // IDs must match backend DEFAULT_LEARNING exactly
        const BASE_L = [
            { id: 'books',     icon: IoBookOutline,          label: t('Books'),           desc: t('Curated study books'),          accentColor: '#3b82f6', to: '/student/books',     locked: false },
            { id: 'notes',     icon: IoDocumentTextOutline,  label: t('Notes'),           desc: t('Browse & download'),            accentColor: '#8b5cf6', to: '/student/notes',     locked: false },
            { id: 'mock-test', icon: IoSparklesOutline,      label: t('AI Mock Test'),    desc: t('Practice tests'),               accentColor: '#f59e0b', to: '/student/mock-test', locked: false },
            { id: 'videos',    icon: IoPlayCircleOutline,    label: t('Video Learning'),  desc: t('Exam-focused video search'),    accentColor: '#ef4444', to: '/student/videos',    locked: false },
        ];
        const cfg = cardConfig?.learning;
        if (!cfg || cfg.length === 0) return BASE_L;
        return BASE_L
            .map(card => { const cf = cfg.find(x => x.id === card.id); return cf ? { ...card, _order: cf.order ?? 99, _visible: cf.visible !== false, _isNew: !!cf.isNew } : { ...card, _order: 99, _visible: true, _isNew: false }; })
            .filter(card => card._visible)
            .sort((a, b) => (a._order ?? 99) - (b._order ?? 99));
    })();


    const actions = Object.fromEntries(visibleQaCards.map(card => [card.id, card]));
    const desks = formatDesks(dashboardData, isWaiting, isWalkin, flexShift, fmt12h);
    const needsTarget = !user.examTarget || user.examTarget === 'generic';
    const challenge = {
        title: needsTarget ? 'General aptitude' : EXAM_TARGET_NAMES[user.examTarget] || 'Daily quiz',
        description: dailyQuizAttempted
            ? `Score ${dailyQuizAttempt?.score ?? 0}/5 · +${dailyQuizAttempt?.xpAwarded ?? 0} XP`
            : dailyQuiz ? '5 questions · Up to 70 XP' : quizUnavailable ? 'Challenge unavailable' : 'Loading challenge…',
        label: !dailyQuiz ? 'Try again' : dailyQuizAttempted ? 'Review answers' : needsTarget ? 'Choose exam' : 'Start challenge',
        action: dailyQuiz ? () => {
            if (!dailyQuizAttempted && needsTarget) {
                navigate('/student/profile?focus=examTarget');
                return;
            }
            setQuizAnswers(dailyQuizAttempt?.answers || Array(5).fill(null));
            setCurrentQuizQuestionIndex(0);
            setQuizError('');
            if (dailyQuizAttempted) setShowQuizModal(true);
            else setShowQuizLangModal(true);
        } : quizUnavailable ? () => { setQuizUnavailable(false); fetchEngagementData(); } : null,
    };

    return (
        <div className="min-h-screen bg-[#f8f8f9]" style={{ fontFamily: "'DM Sans', sans-serif" }}>
            <AnimatePresence>
                {showIDCard && <IDCard student={{
                    ...user,
                    isActive,
                    mobile: user?.mobile || dashboardData?.mobile || dashboardData?.studentMobile || '',
                    registrationSource: dashboardData?.registrationSource,
                    seat: dashboardData?.seat,
                    seatNumber: dashboardData?.seat?.number,
                    roomId: dashboardData?.seat?.roomId,
                    room: dashboardData?.seat?.room,
                    shift: dashboardData?.seat?.shift || ((isWalkin || isWaiting) ? (user?.flexShift?.label || `${user?.flexShift?.startTime}–${user?.flexShift?.endTime}`) : null),
                    shifts: dashboardData?.seat?.shifts,
                    shiftDetails: dashboardData?.seat?.shiftDetails || ((isWalkin || isWaiting) && user?.flexShift?.startTime ? { startTime: user.flexShift.startTime, endTime: user.flexShift.endTime } : null),
                    studentType: isWaiting ? 'waitingList' : isWalkin ? 'walkin' : (user?.studentType || dashboardData?.studentType || 'regular'),
                    flexShift: user?.flexShift || dashboardData?.flexShift,
                    isTemporary: Boolean(dashboardData?.seat?.isTemporary || dashboardData?.tempAssignments?.length > 0),
                    isTemporarySeat: Boolean(dashboardData?.seat?.isTemporary || dashboardData?.tempAssignments?.length > 0),
                    tempAssignments: dashboardData?.tempAssignments?.map(ta => ({
                        seat: { number: ta.seatNumber, room: { roomId: ta.room, name: ta.room }, floor: { name: ta.floor } },
                        shift: { name: ta.shiftName, startTime: ta.startTime, endTime: ta.endTime },
                        note: ta.note
                    }))
                }} onClose={() => setShowIDCard(false)} />}
                {showNewspaper && <NewspaperModal onClose={() => setShowNewspaper(false)} />}

                {/* ── Manual Attendance Modal (PIN or Direct) ── */}
                {showPinModal && (
                    <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-black/75 backdrop-blur-md">
                        <motion.div
                            initial={{ opacity: 0, scale: 0.92, y: 24 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.92, y: 24 }}
                            transition={{ type: 'spring', stiffness: 320, damping: 26 }}
                            className="w-full max-w-sm bg-white rounded-3xl p-6 sm:p-7 shadow-2xl relative overflow-hidden border border-gray-100"
                        >
                            {/* Accent top gradient bar */}
                            <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-orange-500 via-amber-500 to-orange-600" />
                            <div className="absolute -top-12 -right-12 w-32 h-32 rounded-full bg-orange-100/50 blur-2xl pointer-events-none" />

                            {/* Header */}
                            <div className="flex items-start justify-between gap-3 mb-5 relative z-10">
                                <div className="flex items-center gap-3">
                                    <img
                                        src="/app-icon-192.png"
                                        alt="Apna Lakshay Logo"
                                        className="w-12 h-12 rounded-2xl object-contain p-1 border border-orange-200/80 bg-gradient-to-br from-orange-50 to-amber-50 shadow-md shrink-0"
                                    />
                                    <div>
                                        <h3 className="text-gray-900 font-black text-lg tracking-tight">Manual Attendance</h3>
                                        <p className="text-gray-500 text-xs font-semibold mt-0.5">
                                            {pinEnabled ? 'Enter daily security PIN' : 'Instant check-in without scan'}
                                        </p>
                                    </div>
                                </div>
                                <button
                                    onClick={() => { setShowPinModal(false); setPinValue(''); setPinError(''); }}
                                    className="w-8 h-8 rounded-full flex items-center justify-center text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors shrink-0"
                                    aria-label="Close"
                                >
                                    <IoCloseOutline size={20} />
                                </button>
                            </div>

                            {attendanceTimeCheck.locked ? (
                                /* ── LOCKED: outside shift window or 10 PM – 5 AM IST ── */
                                <div className="rounded-2xl p-4 mb-5 border relative z-10 overflow-hidden"
                                    style={{ background: '#FFF7ED', borderColor: '#FDDCAE' }}>
                                    <div className="flex items-center gap-2 mb-2">
                                        <div className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
                                            style={{ background: 'rgba(249,115,22,0.12)' }}>
                                            <IoLockClosedOutline size={15} className="text-orange-600" />
                                        </div>
                                        <span className="text-xs font-black uppercase tracking-wider text-orange-800">Attendance Locked</span>
                                    </div>
                                    <p className="text-[12px] font-semibold text-orange-900 leading-snug">
                                        {attendanceTimeCheck.windowText}
                                    </p>
                                </div>
                            ) : pinEnabled ? (
                                /* PIN input — only shown when PIN mode is ON and unlocked */
                                <div className="space-y-2 mb-4 relative z-10">
                                    <label className="text-[11px] font-bold uppercase tracking-wider text-gray-500 block">
                                        Security PIN
                                    </label>
                                    <input
                                        type="text"
                                        inputMode="numeric"
                                        pattern="[0-9]*"
                                        value={pinValue}
                                        onChange={e => { setPinValue(e.target.value.slice(0, 8)); setPinError(''); }}
                                        onKeyDown={e => e.key === 'Enter' && handlePinAttendance()}
                                        placeholder="Enter PIN"
                                        autoFocus
                                        className="w-full bg-gray-50 border border-gray-200 focus:border-orange-500 focus:bg-white text-gray-900 text-xl font-black tracking-widest rounded-2xl px-4 py-3 outline-none transition-all text-center shadow-inner"
                                    />
                                    <p className="text-[11px] text-gray-500 font-medium text-center">
                                        Ask your library admin for today's PIN
                                    </p>
                                </div>
                            ) : (
                                /* ── UNLOCKED: inside shift window (Direct mode) ── */
                                <div className="rounded-2xl p-4 mb-5 border border-orange-200/70 bg-gradient-to-br from-orange-50/70 via-amber-50/30 to-white relative z-10">
                                    <div className="flex items-center gap-1.5 mb-1 text-orange-800">
                                        <IoCheckmarkCircleOutline size={16} className="text-orange-600" />
                                        <span className="text-xs font-black uppercase tracking-wider">Ready to Check In</span>
                                    </div>
                                    <p className="text-xs text-orange-950 font-medium leading-relaxed">
                                        Your attendance will be logged instantly for your current shift without requiring a PIN or camera scan.
                                    </p>
                                </div>
                            )}

                            {/* Error notification */}
                            {pinError && (
                                <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold text-center mb-3 relative z-10">
                                    {pinError}
                                </div>
                            )}

                            {/* Action Button */}
                            <div className="relative z-10">
                                <button
                                    onClick={pinEnabled ? handlePinAttendance : handleDirectMark}
                                    disabled={attendanceTimeCheck.locked || (pinEnabled ? (pinLoading || !pinValue) : directMarkLoading)}
                                    className="w-full py-3.5 px-5 rounded-2xl font-extrabold text-sm text-white shadow-lg transition-all active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                                    style={{
                                        background: attendanceTimeCheck.locked
                                            ? 'linear-gradient(135deg,#9ca3af,#6b7280)'
                                            : 'linear-gradient(135deg, #f97316 0%, #ea580c 100%)',
                                        boxShadow: attendanceTimeCheck.locked
                                            ? 'none'
                                            : '0 8px 20px -4px rgba(249,115,22,0.45)'
                                    }}
                                >
                                    {(pinEnabled ? pinLoading : directMarkLoading) ? (
                                        <>
                                            <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                            <span>Marking Attendance...</span>
                                        </>
                                    ) : attendanceTimeCheck.locked ? (
                                        <>
                                            <IoLockClosedOutline size={18} />
                                            <span>Attendance Locked</span>
                                        </>
                                    ) : (
                                        <>
                                            <IoCheckmarkDoneOutline size={18} />
                                            <span>Mark Attendance</span>
                                        </>
                                    )}
                                </button>
                            </div>
                        </motion.div>
                    </div>
                )}
                {showFeeReminder && dashboardData?.feeReminder && (
                    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
                        <motion.div initial={{ opacity: 0, scale: 0.92 }} animate={{ opacity: 1, scale: 1 }} className="bg-white border border-red-100 rounded-2xl p-6 max-w-sm w-full shadow-2xl relative">
                            <div className="absolute top-0 left-0 w-full h-0.5 bg-gradient-to-r from-red-600 to-orange-500 rounded-t-2xl" />
                            <div className="text-center mt-2 mb-5">
                                <div className="w-12 h-12 bg-red-500/10 rounded-full flex items-center justify-center mx-auto mb-3"><IoNotificationsOutline className="text-red-400 text-2xl" /></div>
                                <h3 className="text-gray-900 font-bold text-lg">Fee Reminder</h3>
                                <p className="text-gray-600 text-sm mt-1">{dashboardData.feeReminder.message}</p>
                            </div>
                            <div className="flex justify-between items-center bg-gray-50 p-4 rounded-xl mb-5 border border-gray-100">
                                <span className="text-gray-500 text-xs uppercase tracking-wider">Amount Due</span>
                                <span className="text-2xl font-black text-gray-900">₹{dashboardData.feeReminder.amount}</span>
                            </div>
                            {dashboardData.onlinePaymentEnabled ? (
                                <div className="flex gap-3">
                                    <button onClick={() => setShowFeeReminder(false)} className="flex-1 py-3 bg-gray-50 border border-gray-200 text-gray-700 font-bold rounded-xl hover:bg-gray-100 transition-colors">Later</button>
                                    <Link to="/student/fees?pay=now" onClick={() => setShowFeeReminder(false)} className="flex-1 block text-center py-3 bg-gradient-to-r from-orange-500 to-red-500 shadow-lg shadow-orange-500/20 text-white font-bold rounded-xl hover:opacity-90 transition-opacity">Pay</Link>
                                </div>
                            ) : (
                                <button onClick={() => setShowFeeReminder(false)} className="w-full py-3 bg-gradient-to-r from-red-600 to-orange-500 text-white font-bold rounded-xl hover:opacity-90 transition-opacity">I Understand</button>
                            )}
                        </motion.div>
                    </div>
                )}
                {attendanceResult && (
                    <AttendanceResultCard
                        result={attendanceResult}
                        onClose={handleDismissAttendanceResult}
                        forceDoubtBoard={forceDoubtBoard}
                    />
                )}
                {/* ── Instant Occupy Modal for Flexible Scholars ── */}
                {showOccupyModal && (
                    <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-black/75 backdrop-blur-md">
                        <motion.div
                            initial={{ opacity: 0, scale: 0.92, y: 24 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.92, y: 24 }}
                            transition={{ type: 'spring', stiffness: 320, damping: 26 }}
                            className="w-full max-w-lg bg-white rounded-3xl p-6 sm:p-7 shadow-2xl relative overflow-hidden border border-[#EDE8E0] max-h-[90vh] flex flex-col"
                        >
                            {/* Accent top gradient bar */}
                            <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-orange-500 via-amber-500 to-orange-600" />
                            <div className="absolute -top-12 -right-12 w-32 h-32 rounded-full bg-orange-100/50 blur-2xl pointer-events-none" />

                            {/* Header */}
                            <div className="flex items-start justify-between gap-3 mb-4 relative z-10 shrink-0">
                                <div className="flex items-center gap-3">
                                    <div className="w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 bg-gradient-to-br from-orange-50 to-amber-50 border border-orange-200/80 text-orange-600 shadow-sm">
                                        <IoDesktopOutline size={24} />
                                    </div>
                                    <div>
                                        <h3 className="text-gray-900 font-black text-lg tracking-tight">Occupy a Desk Today</h3>
                                        <p className="text-gray-500 text-xs font-semibold mt-0.5">
                                            {flexShift?.startTime && flexShift?.endTime
                                                ? `Shift: ${fmt12h(flexShift.startTime)} – ${fmt12h(flexShift.endTime)}`
                                                : 'Select any free desk for your session'}
                                        </p>
                                    </div>
                                </div>
                                <button
                                    onClick={() => setShowOccupyModal(false)}
                                    className="w-8 h-8 rounded-full flex items-center justify-center text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors shrink-0 cursor-pointer"
                                    aria-label="Close"
                                >
                                    <IoCloseOutline size={20} />
                                </button>
                            </div>

                            {/* Error banner if any */}
                            {occupyError && (
                                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold text-center mb-3 shrink-0">
                                    {occupyError}
                                </div>
                            )}

                            {/* Modal Body / Seats list */}
                            <div className="overflow-y-auto flex-1 pr-1 space-y-2.5 my-2">
                                {occupyLoading ? (
                                    <div className="py-12 flex flex-col items-center justify-center gap-3">
                                        <div className="w-8 h-8 border-3 border-orange-200 border-t-orange-600 rounded-full animate-spin" />
                                        <p className="text-xs font-bold text-stone-500">Checking real-time desk availability...</p>
                                    </div>
                                ) : availFlexSeats.filter(s => s.isAvailable).length === 0 ? (
                                    <div className="py-10 text-center rounded-2xl bg-orange-50/60 border border-orange-200/60 p-6">
                                        <IoSadOutline size={36} className="mx-auto text-orange-400 mb-2" />
                                        <h4 className="text-sm font-bold text-gray-900">No Free Desks in Current Slot</h4>
                                        <p className="text-xs text-gray-500 mt-1 max-w-xs mx-auto">
                                            All desks are occupied for this time window. You can check the complete floor plan or try another slot.
                                        </p>
                                        <Link to="/student/find-seat" onClick={() => setShowOccupyModal(false)} className="inline-block mt-4">
                                            <span className="text-xs font-bold px-4 py-2 rounded-xl bg-orange-600 text-white shadow-sm hover:bg-orange-700 transition-all">
                                                Open Seat Map
                                            </span>
                                        </Link>
                                    </div>
                                ) : (
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                        {availFlexSeats.filter(s => s.isAvailable).map((st) => (
                                            <div
                                                key={st.seatId || st.seat?._id}
                                                className="p-3.5 rounded-2xl border transition-all flex items-center justify-between gap-3 bg-[#FFFAF5] hover:bg-white hover:border-orange-300 hover:shadow-md"
                                                style={{ borderColor: '#EDE8E0' }}
                                            >
                                                <div className="min-w-0">
                                                    <div className="flex items-center gap-2">
                                                        <span className="text-sm font-black text-gray-900">
                                                            Seat {st.seatNumber || st.seat?.number}
                                                        </span>
                                                        <span className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-md ${
                                                            st.status === 'absent_today'
                                                                ? 'bg-amber-100 text-amber-800 border border-amber-200'
                                                                : 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                                                        }`}>
                                                            {st.status === 'absent_today' ? 'Absent Today' : 'Vacant'}
                                                        </span>
                                                    </div>
                                                    <p className="text-[11px] text-gray-500 font-medium truncate mt-0.5">
                                                        {st.room || st.seat?.room || 'General Room'} · {st.floor || st.seat?.floor || 'Floor'}
                                                    </p>
                                                </div>
                                                <button
                                                    onClick={() => handleOccupyDesk(st.seatId || st.seat?._id)}
                                                    disabled={occupyingDeskId === (st.seatId || st.seat?._id)}
                                                    className="px-3.5 py-2 rounded-xl text-xs font-extrabold text-white transition-all shrink-0 cursor-pointer shadow-xs disabled:opacity-50"
                                                    style={{ background: 'linear-gradient(135deg, #f97316 0%, #ea580c 100%)' }}
                                                >
                                                    {occupyingDeskId === (st.seatId || st.seat?._id) ? 'Occupying...' : 'Occupy'}
                                                </button>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>

                            {/* Footer */}
                            <div className="pt-3 border-t border-gray-100 flex items-center justify-between gap-2 shrink-0">
                                <Link to="/student/find-seat" onClick={() => setShowOccupyModal(false)} className="text-xs font-bold text-orange-600 hover:text-orange-700 flex items-center gap-1">
                                    <span>Full Map & Booking</span>
                                    <IoArrowForward size={13} />
                                </Link>
                                <button
                                    onClick={() => setShowOccupyModal(false)}
                                    className="px-4 py-2 rounded-xl text-xs font-bold text-gray-600 hover:bg-gray-100 transition-all cursor-pointer"
                                >
                                    Cancel
                                </button>
                            </div>
                        </motion.div>
                    </div>
                )}

                {/* ── Blocking Institutional Holiday Notice Gate Modal ("Got It" Gate) ── */}
                {showHolidayGateModal && (
                    <div className="fixed inset-0 z-[100000] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
                        <motion.div
                            initial={{ opacity: 0, scale: 0.92, y: 24 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.92, y: 24 }}
                            transition={{ type: 'spring', stiffness: 300, damping: 26 }}
                            className="w-full max-w-lg bg-white rounded-3xl p-6 sm:p-7 shadow-2xl relative overflow-hidden border border-[#EDE8E0] max-h-[90vh] flex flex-col"
                        >
                            {/* Top Institutional Accent Bar */}
                            <div className="absolute top-0 left-0 right-0 h-2 bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500" />
                            <div className="absolute -top-14 -right-14 w-36 h-36 rounded-full bg-amber-100/60 blur-2xl pointer-events-none" />

                            {/* Modal Header */}
                            <div className="flex items-start justify-between gap-3.5 mb-5 relative z-10 shrink-0">
                                <div className="flex items-start gap-3.5 flex-1 min-w-0">
                                    <div className="w-13 h-13 rounded-2xl flex items-center justify-center shrink-0 bg-gradient-to-br from-amber-50 to-orange-100 border border-amber-200 text-orange-600 shadow-sm">
                                        <IoCalendarOutline size={26} />
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <div className="flex items-center gap-2 flex-wrap mb-1">
                                            <span className="text-[10px] font-black uppercase tracking-widest px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-200">
                                                Official Library Notice
                                            </span>
                                            {activeTodayHoliday && (
                                                <span className="text-[10px] font-black uppercase tracking-widest px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-700 border border-rose-200">
                                                    Active Today
                                                </span>
                                            )}
                                        </div>
                                        <h3 className="text-gray-900 font-black text-xl tracking-tight leading-snug">
                                            {groupedHolidaysToDisplay.length === 1
                                                ? groupedHolidaysToDisplay[0].name
                                                : 'Declared Library Holiday Schedule'}
                                        </h3>
                                        <p className="text-xs font-semibold text-[#9B7B5A] mt-0.5">
                                            Please review the holiday operational details below to access your dashboard
                                        </p>
                                    </div>
                                </div>

                                {/* Blinking Circular 'i' Icon Button to Toggle Instructions */}
                                <button
                                    type="button"
                                    onClick={() => setShowHolidayGateInstructions(prev => !prev)}
                                    className="relative w-8 h-8 rounded-full flex items-center justify-center transition-all hover:scale-110 active:scale-95 cursor-pointer shrink-0 mt-0.5"
                                    style={{
                                        background: showHolidayGateInstructions
                                            ? 'linear-gradient(135deg, #F97316 0%, #EA580C 100%)'
                                            : '#FFFBEB',
                                        border: showHolidayGateInstructions
                                            ? '1.5px solid #EA580C'
                                            : '1.5px solid #F59E0B',
                                        color: showHolidayGateInstructions ? '#FFFFFF' : '#D97706',
                                        boxShadow: showHolidayGateInstructions
                                            ? '0 4px 12px rgba(234,88,12,0.35)'
                                            : '0 2px 8px rgba(245,158,11,0.28)'
                                    }}
                                    title={showHolidayGateInstructions ? 'Hide Instructions' : 'View Instructions'}
                                    aria-label="Toggle Holiday Instructions"
                                >
                                    {!showHolidayGateInstructions && (
                                        <span className="absolute inset-0 rounded-full bg-amber-400/50 animate-ping pointer-events-none" />
                                    )}
                                    <span
                                        className={`relative text-xs font-black leading-none select-none ${!showHolidayGateInstructions ? 'animate-pulse' : ''}`}
                                        style={{ fontFamily: 'Georgia, serif' }}
                                    >
                                        i
                                    </span>
                                </button>
                            </div>

                            {/* Holiday Cards Body */}
                            <div className="overflow-y-auto flex-1 pr-1 space-y-3.5 my-1">
                                <AnimatePresence>
                                    {showHolidayGateInstructions && (
                                        <motion.div
                                            initial={{ opacity: 0, y: -8 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            exit={{ opacity: 0, y: -8 }}
                                            transition={{ duration: 0.2 }}
                                            className="rounded-2xl p-4 bg-emerald-50/90 border border-emerald-200 space-y-2.5"
                                        >
                                            <div className="flex items-start gap-3">
                                                <div className="w-8 h-8 rounded-xl bg-emerald-100 border border-emerald-200 flex items-center justify-center shrink-0 text-emerald-700 mt-0.5">
                                                    <IoCheckmarkCircleOutline size={18} />
                                                </div>
                                                <div>
                                                    <h5 className="text-xs font-black uppercase tracking-wider text-emerald-900">
                                                        Attendance Percentage Protected (Neutral Policy)
                                                    </h5>
                                                    <p className="text-xs text-emerald-800 font-medium leading-relaxed mt-0.5">
                                                        Your current attendance percentage ({dashboardData?.attendance?.percentage ?? 100}%) will remain completely unchanged — neither reduced nor increased — if you are absent on a declared holiday. If you attend and mark attendance (via self or admin), it will be counted as Present normally.
                                                    </p>
                                                    <p className="text-xs text-emerald-900 font-medium leading-relaxed mt-1.5 pt-1.5 border-t border-emerald-200/70">
                                                        <strong>उपस्थिति नीति:</strong> घोषित अवकाश पर अनुपस्थित रहने से आपकी वर्तमान उपस्थिति प्रतिशत ({dashboardData?.attendance?.percentage ?? 100}%) पूर्णतः अपरिवर्तित (Neutral) रहेगी — न घटेगी और न बढ़ेगी। यदि आप उपस्थित होकर उपस्थिति दर्ज करते हैं, तो इसे सामान्य रूप से उपस्थित (Present) गिना जाएगा।
                                                    </p>
                                                </div>
                                            </div>
                                        </motion.div>
                                    )}
                                </AnimatePresence>
                                {groupedHolidaysToDisplay.map((grp) => {
                                    const todayIso = todayISTStr;
                                    const dateSummaryStr = grp.dates
                                        .map((dt) =>
                                            new Date(dt).toLocaleDateString('en-IN', {
                                                timeZone: 'Asia/Kolkata',
                                                weekday: 'short',
                                                day: '2-digit',
                                                month: 'short',
                                                year: 'numeric'
                                            })
                                        )
                                        .join(' | ');
                                    return (
                                        <div
                                            key={grp.key}
                                            className="rounded-2xl p-4 border space-y-3.5"
                                            style={{ background: '#FFFAF5', borderColor: '#FDDCAE' }}
                                        >
                                            {/* Always visible Occasion / Festival Header */}
                                            <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-orange-200/70">
                                                <div>
                                                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#9B7B5A] block mb-1">
                                                        Occasion / Festival · अवसर / पर्व
                                                    </span>
                                                    <h4 className="font-black text-sm sm:text-base text-gray-900 flex items-center gap-1.5 flex-wrap">
                                                        <span className="px-2.5 py-0.5 rounded-lg bg-orange-100 text-orange-800 border border-orange-300 shadow-2xs">
                                                            {grp.name}
                                                        </span>
                                                    </h4>
                                                </div>
                                                <span className={`text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-1 rounded-lg border shrink-0 ${
                                                    grp.isPartial
                                                        ? 'bg-amber-100 text-amber-800 border-amber-200'
                                                        : 'bg-rose-100 text-rose-700 border-rose-200'
                                                }`}>
                                                    {grp.isPartial ? 'Partial Timing' : 'Full Day Closure'}
                                                </span>
                                            </div>

                                            {/* Operational Status Box with Festival Name & Timing Highlighted */}
                                            <div className={`p-3.5 rounded-xl border ${
                                                grp.isPartial
                                                    ? 'bg-amber-50/90 border-amber-200'
                                                    : 'bg-rose-50/80 border-rose-200'
                                            }`}>
                                                <div className="flex items-center gap-2 mb-1.5">
                                                    <IoTimeOutline size={16} className={grp.isPartial ? 'text-amber-700 shrink-0' : 'text-rose-600 shrink-0'} />
                                                    <span className={`text-xs font-black uppercase tracking-wider ${
                                                        grp.isPartial ? 'text-amber-900' : 'text-rose-800'
                                                    }`}>
                                                        {grp.isPartial
                                                            ? `Partial Timing Closure: ${fmt12h(grp.startTime)} to ${fmt12h(grp.endTime)}`
                                                            : `Full Day Library Closure — ${grp.name}`}
                                                    </span>
                                                </div>
                                                <p className={`text-xs font-semibold leading-relaxed ${
                                                    grp.isPartial ? 'text-amber-900' : 'text-rose-800'
                                                }`}>
                                                    {grp.isPartial ? (
                                                        <>
                                                            Due to <span className="px-1.5 py-0.5 rounded bg-white text-orange-800 border border-amber-300 font-extrabold">{grp.name}</span>, the library will remain non-functional from <span className="px-1.5 py-0.5 rounded bg-white text-amber-900 border border-amber-300 font-extrabold">{fmt12h(grp.startTime)} to {fmt12h(grp.endTime)}</span>. Regular library study sessions remain operational outside this window.
                                                        </>
                                                    ) : (
                                                        <>
                                                            On account of <span className="px-1.5 py-0.5 rounded bg-white text-rose-800 border border-rose-300 font-extrabold">{grp.name}</span>, the library will observe a <span className="px-1.5 py-0.5 rounded bg-white text-rose-800 border border-rose-300 font-extrabold">Full Day Closure</span> on the scheduled holiday date(s).
                                                        </>
                                                    )}
                                                </p>
                                            </div>

                                            {/* Scheduled Dates & Days */}
                                            <div>
                                                <p className="text-[10px] font-bold uppercase tracking-wider text-[#9B7B5A] mb-1.5">
                                                    Scheduled Date{grp.dates.length > 1 ? `s (${grp.dates.length} Days)` : ''} (IST)
                                                </p>
                                                <div className="flex flex-wrap gap-1.5">
                                                    {grp.dates.map((dt, idx) => {
                                                        const dObj = new Date(dt);
                                                        const dIso = toISTDateStr(dObj);
                                                        const isTodayDate = dIso === todayIso;
                                                        return (
                                                            <span
                                                                key={idx}
                                                                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold border ${
                                                                    isTodayDate
                                                                        ? 'bg-orange-600 text-white border-orange-600 shadow-xs'
                                                                        : 'bg-white text-gray-800 border-[#EDE8E0]'
                                                                }`}
                                                            >
                                                                <IoCalendarOutline size={12} />
                                                                {dObj.toLocaleDateString('en-IN', {
                                                                    timeZone: 'Asia/Kolkata',
                                                                    weekday: 'short',
                                                                    day: '2-digit',
                                                                    month: 'short',
                                                                    year: 'numeric'
                                                                })}
                                                                {isTodayDate && (
                                                                    <span className="text-[9px] font-black uppercase px-1.5 py-0.2 rounded bg-white/20 text-white">
                                                                        Today
                                                                    </span>
                                                                )}
                                                            </span>
                                                        );
                                                    })}
                                                </div>
                                            </div>

                                            {/* AI-Structured Institutional Notice / Description (Bilingual + Highlighted Festival Name, Date & Time) */}
                                            {grp.description && (() => {
                                                const escapedName = String(grp.name || '').trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
                                                const namePart = escapedName ? `|${escapedName}` : '';
                                                const highlightRegex = new RegExp(
                                                    `(\\b(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday),?\\s+\\d{1,2}\\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*,?\\s+\\d{4}\\b|\\b\\d{1,2}\\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*,?\\s+\\d{4}\\b|\\b\\d{1,2}:\\d{2}\\s*(?:AM|PM|am|pm)(?:\\s*(?:to|–|-|से)\\s*\\d{1,2}:\\d{2}\\s*(?:AM|PM|am|pm))?\\b|\\bFull Day(?: Library)? Closure\\b|पूर्ण दिवस अवकाश${namePart})`,
                                                    'gi'
                                                );
                                                const renderWithHighlights = (text) => {
                                                    const parts = String(text || '').split(highlightRegex);
                                                    return parts.map((part, pIdx) =>
                                                        pIdx % 2 === 1 && part ? (
                                                            <span
                                                                key={pIdx}
                                                                className="inline px-1.5 py-0.5 mx-0.5 rounded bg-orange-100 text-orange-800 border border-orange-300 font-extrabold text-[11px]"
                                                            >
                                                                {part}
                                                            </span>
                                                        ) : (
                                                            <span key={pIdx}>{part}</span>
                                                        )
                                                    );
                                                };

                                                // Strip any past/expired dates from multi-day batch descriptions (e.g. on 18th IST, remove 17th and keep 19th)
                                                const dateTokenRegex = /\b(?:(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday),?\s+)?\d{1,2}\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*,?\s+\d{4}\b/gi;
                                                const safeDesc = String(grp.description || '')
                                                    .replace(/व्य\uFFFD+स्थित/g, 'व्यवस्थित')
                                                    .replace(/सामग्र\uFFFD+/g, 'सामग्री')
                                                    .replace(/\uFFFD+/g, '')
                                                    .replace(/[\u2010\u2011\u2012\u2013\u2014]/g, '-')
                                                    .replace(dateTokenRegex, (matchedDateStr) => {
                                                        const parsed = new Date(matchedDateStr);
                                                        if (!isNaN(parsed.getTime()) && toISTDateStr(parsed) < todayIso) {
                                                            return '__EXPIRED_DATE__';
                                                        }
                                                        return matchedDateStr;
                                                    })
                                                    .replace(/__EXPIRED_DATE__\s*(?:,\s*|\s+and\s+|\s+एवं\s+|\s+तथा\s+|\s*\|\s*)/gi, '')
                                                    .replace(/(?:,\s*|\s+and\s+|\s+एवं\s+|\s+तथा\s+|\s*\|\s*)__EXPIRED_DATE__/gi, '')
                                                    .replace(/__EXPIRED_DATE__/g, dateSummaryStr);
                                                const blocks = safeDesc.split('---').map(b => b.trim()).filter(Boolean);
                                                return (
                                                    <div className="space-y-2.5">
                                                        {blocks.map((blockText, bIdx) => (
                                                            <div
                                                                key={bIdx}
                                                                className="p-3.5 rounded-xl bg-white border border-[#EDE8E0] space-y-2"
                                                            >
                                                                <div className="flex items-center justify-between gap-2 flex-wrap">
                                                                    <div className="flex items-center gap-1.5">
                                                                        <IoDocumentTextOutline size={13} className="text-orange-600" />
                                                                        <p className="text-[10px] font-black uppercase tracking-wider text-[#9B7B5A]">
                                                                            {bIdx === 0
                                                                                ? 'Official Notice Summary (English)'
                                                                                : 'हिंदी आधिकारिक सूचना (Hindi Version)'}
                                                                        </p>
                                                                    </div>
                                                                    <span className="text-[10px] font-extrabold px-2 py-0.5 rounded bg-orange-50 text-orange-700 border border-orange-200">
                                                                        {grp.name}
                                                                    </span>
                                                                </div>

                                                                {/* Intro sentence with Festival Name, Date & Timing highlighted */}
                                                                <p className="text-xs font-medium text-gray-700 leading-relaxed pb-1.5 border-b border-dashed border-orange-200/70">
                                                                    {bIdx === 0 ? (
                                                                        grp.isPartial ? (
                                                                            <>
                                                                                Please be informed that <strong>Apna Lakshay Library</strong> will remain non-functional from <span className="px-1.5 py-0.5 rounded bg-orange-100 text-orange-800 border border-orange-300 font-extrabold text-[11px]">{fmt12h(grp.startTime)} to {fmt12h(grp.endTime)}</span> on <span className="px-1.5 py-0.5 rounded bg-orange-100 text-orange-800 border border-orange-300 font-extrabold text-[11px]">{dateSummaryStr}</span> due to <span className="px-1.5 py-0.5 rounded bg-orange-100 text-orange-800 border border-orange-300 font-extrabold text-[11px]">{grp.name}</span>.
                                                                            </>
                                                                        ) : (
                                                                            <>
                                                                                Please be informed that <strong>Apna Lakshay Library</strong> will observe a <span className="px-1.5 py-0.5 rounded bg-orange-100 text-orange-800 border border-orange-300 font-extrabold text-[11px]">Full Day Closure</span> on <span className="px-1.5 py-0.5 rounded bg-orange-100 text-orange-800 border border-orange-300 font-extrabold text-[11px]">{dateSummaryStr}</span> on the occasion of <span className="px-1.5 py-0.5 rounded bg-orange-100 text-orange-800 border border-orange-300 font-extrabold text-[11px]">{grp.name}</span>.
                                                                            </>
                                                                        )
                                                                    ) : (
                                                                        grp.isPartial ? (
                                                                            <>
                                                                                आपको सूचित किया जाता है कि <span className="px-1.5 py-0.5 rounded bg-orange-100 text-orange-800 border border-orange-300 font-extrabold text-[11px]">{grp.name}</span> के अवसर पर दिनांक <span className="px-1.5 py-0.5 rounded bg-orange-100 text-orange-800 border border-orange-300 font-extrabold text-[11px]">{dateSummaryStr}</span> को पुस्तकालय में सेवाएं <span className="px-1.5 py-0.5 rounded bg-orange-100 text-orange-800 border border-orange-300 font-extrabold text-[11px]">{fmt12h(grp.startTime)} से {fmt12h(grp.endTime)}</span> तक आंशिक रूप से बंद रहेंगी।
                                                                            </>
                                                                        ) : (
                                                                            <>
                                                                                आपको सूचित किया जाता है कि <span className="px-1.5 py-0.5 rounded bg-orange-100 text-orange-800 border border-orange-300 font-extrabold text-[11px]">{grp.name}</span> के अवसर पर दिनांक <span className="px-1.5 py-0.5 rounded bg-orange-100 text-orange-800 border border-orange-300 font-extrabold text-[11px]">{dateSummaryStr}</span> को पुस्तकालय में <span className="px-1.5 py-0.5 rounded bg-orange-100 text-orange-800 border border-orange-300 font-extrabold text-[11px]">पूर्ण दिवस अवकाश (Full Day Closure)</span> रहेगा।
                                                                            </>
                                                                        )
                                                                    )}
                                                                </p>

                                                                <div className="space-y-1.5 pt-0.5">
                                                                    {blockText
                                                                        .split('\n')
                                                                        .map(line => line.trim())
                                                                        .filter(Boolean)
                                                                        .map((line, lIdx) => {
                                                                            const cleaned = line.replace(/^[•\-*]\s*/, '');
                                                                            const colonIdx = cleaned.indexOf(':');
                                                                            if (colonIdx > 0 && colonIdx < 36) {
                                                                                const label = cleaned.slice(0, colonIdx);
                                                                                const rest = cleaned.slice(colonIdx + 1).trim();
                                                                                return (
                                                                                    <div key={lIdx} className="flex items-start gap-2 text-xs leading-relaxed">
                                                                                        <span className="w-1.5 h-1.5 rounded-full bg-orange-500 mt-1.5 shrink-0" />
                                                                                        <p className="text-gray-700 font-medium">
                                                                                            <span className="font-extrabold text-gray-900">{label}: </span>
                                                                                            {renderWithHighlights(rest)}
                                                                                        </p>
                                                                                    </div>
                                                                                );
                                                                            }
                                                                            return (
                                                                                <p key={lIdx} className="text-xs font-medium text-gray-700 leading-relaxed">
                                                                                    {renderWithHighlights(cleaned)}
                                                                                </p>
                                                                            );
                                                                        })}
                                                                </div>
                                                            </div>
                                                        ))}
                                                    </div>
                                                );
                                            })()}
                                        </div>
                                    );
                                })}
                            </div>

                            {/* Remind Later & Got It CTA Buttons */}
                            <div className="pt-4 mt-3 border-t border-[#EDE8E0] shrink-0 grid grid-cols-2 gap-3">
                                <button
                                    onClick={handleRemindLaterHolidays}
                                    className="w-full py-3.5 px-4 rounded-2xl font-extrabold text-sm text-[#78350F] bg-[#FFF5EE] hover:bg-[#FEEBD8] border border-[#FDDCAE] flex items-center justify-center gap-2 transition-all active:scale-[0.98] cursor-pointer"
                                >
                                    <IoTimeOutline size={18} className="text-orange-600 shrink-0" />
                                    <span>Remind Later</span>
                                </button>
                                <button
                                    onClick={handleAcknowledgeHolidays}
                                    className="w-full py-3.5 px-4 rounded-2xl font-black text-sm text-white flex items-center justify-center gap-2 shadow-lg transition-all active:scale-[0.98] hover:opacity-95 cursor-pointer"
                                    style={{
                                        background: 'linear-gradient(135deg, #F97316 0%, #EA580C 100%)',
                                        boxShadow: '0 8px 24px rgba(234,88,12,0.32)'
                                    }}
                                >
                                    <IoCheckmarkDoneOutline size={18} className="shrink-0" />
                                    <span>Got It</span>
                                </button>
                            </div>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>

            {/* ── YEAR-WISE HOLIDAY LIST MODAL (Shown from inside the Attendance Card — 1 Jan to 31 Dec per year) ── */}
            <AnimatePresence>
                {showUpcomingHolidayListModal && isHolidayListVisibleOnDashboard && (
                    <div className="fixed inset-0 z-[130] flex items-center justify-center p-4 bg-black/75 backdrop-blur-md">
                        <motion.div
                            initial={{ opacity: 0, scale: 0.92, y: 24 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.92, y: 24 }}
                            transition={{ type: 'spring', stiffness: 280, damping: 24 }}
                            className="w-full max-w-lg bg-white border border-[#EDE8E0] rounded-3xl shadow-2xl relative overflow-hidden p-5 sm:p-6 max-h-[90vh] flex flex-col"
                            style={{ boxShadow: '0 24px 64px rgba(180,120,60,0.28)' }}
                        >
                            {/* Top warm accent bar */}
                            <div
                                className="absolute top-0 left-0 right-0 h-2"
                                style={{ background: 'linear-gradient(90deg, #F97316, #F59E0B, #EA580C)' }}
                            />

                            {/* Modal Header */}
                            <div className="flex items-start justify-between gap-3 pb-3.5 border-b border-[#EDE8E0] shrink-0">
                                <div className="flex items-start gap-3.5 min-w-0">
                                    <div
                                        className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 text-white shadow-md"
                                        style={{
                                            background: 'linear-gradient(135deg, #F97316 0%, #EA580C 100%)',
                                            boxShadow: '0 6px 18px rgba(249,115,22,0.30)'
                                        }}
                                    >
                                        <IoCalendarOutline size={22} />
                                    </div>
                                    <div className="min-w-0">
                                        <div className="flex items-center gap-2 flex-wrap">
                                            <span className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest px-2.5 py-0.5 rounded-full bg-orange-100 text-orange-800 border border-orange-200">
                                                {activeSelectedHolidayYear} Holiday List
                                            </span>
                                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                                                1 Jan {activeSelectedHolidayYear} – 31 Dec {activeSelectedHolidayYear}
                                            </span>
                                        </div>
                                        <h3 className="text-base sm:text-lg font-black text-gray-900 mt-1 leading-snug">
                                            Library Holiday List ({activeSelectedHolidayYear})
                                        </h3>
                                        <p className="text-[11px] font-semibold text-[#9B7B5A]">
                                            वार्षिक अवकाश सूची · Previous Declared, Upcoming &amp; Listed (IST)
                                        </p>
                                    </div>
                                </div>
                                <div className="flex items-center gap-2 shrink-0">
                                    {/* Blinking Circular 'i' Icon Button to Toggle Instructions */}
                                    <button
                                        type="button"
                                        onClick={() => setShowHolidayListInstructions(prev => !prev)}
                                        className="relative w-8 h-8 rounded-full flex items-center justify-center transition-all hover:scale-110 active:scale-95 cursor-pointer shrink-0"
                                        style={{
                                            background: showHolidayListInstructions
                                                ? 'linear-gradient(135deg, #F97316 0%, #EA580C 100%)'
                                                : '#FFFBEB',
                                            border: showHolidayListInstructions
                                                ? '1.5px solid #EA580C'
                                                : '1.5px solid #F59E0B',
                                            color: showHolidayListInstructions ? '#FFFFFF' : '#D97706',
                                            boxShadow: showHolidayListInstructions
                                                ? '0 4px 12px rgba(234,88,12,0.35)'
                                                : '0 2px 8px rgba(245,158,11,0.28)'
                                        }}
                                        title={showHolidayListInstructions ? 'Hide Holiday Instructions' : 'View Holiday Instructions'}
                                        aria-label="Toggle Holiday Instructions"
                                    >
                                        {!showHolidayListInstructions && (
                                            <span className="absolute inset-0 rounded-full bg-amber-400/50 animate-ping pointer-events-none" />
                                        )}
                                        <span
                                            className={`relative text-xs font-black leading-none select-none ${!showHolidayListInstructions ? 'animate-pulse' : ''}`}
                                            style={{ fontFamily: 'Georgia, serif' }}
                                        >
                                            i
                                        </span>
                                    </button>

                                    <button
                                        type="button"
                                        onClick={() => {
                                            setShowUpcomingHolidayListModal(false);
                                            setShowHolidayListInstructions(false);
                                        }}
                                        className="w-8 h-8 rounded-xl bg-[#FFF5EE] hover:bg-[#FEEBD8] border border-[#FDDCAE] text-[#78350F] flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                                        title="Close"
                                    >
                                        <IoCloseOutline size={18} />
                                    </button>
                                </div>
                            </div>

                            {/* Year Selector Bar (1 Jan YYYY – 31 Dec YYYY) + Category Filter Pills */}
                            <div className="pt-3 pb-2.5 border-b border-[#EDE8E0] space-y-2.5 shrink-0">
                                {/* Select Year Row */}
                                <div className="flex items-center justify-between gap-2 flex-wrap">
                                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#78350F]">
                                        Select Year (1 Jan – 31 Dec):
                                    </span>
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                        {availableStudentHolidayYears.map((yr) => {
                                            const yrCount = allStoredHolidays.filter(h => Number(h.year) === Number(yr)).length;
                                            const isSelected = Number(activeSelectedHolidayYear) === Number(yr);
                                            return (
                                                <button
                                                    key={yr}
                                                    type="button"
                                                    onClick={() => setSelectedStudentHolidayYear(yr)}
                                                    className={`px-3 py-1 rounded-xl text-xs font-black border transition-all cursor-pointer flex items-center gap-1.5 ${
                                                        isSelected
                                                            ? 'text-white border-orange-600 shadow-2xs'
                                                            : 'bg-[#FFFAF5] hover:bg-[#FFF0E0] text-[#78350F] border-[#FDDCAE]'
                                                    }`}
                                                    style={isSelected ? { background: 'linear-gradient(135deg, #F97316, #EA580C)' } : {}}
                                                >
                                                    <span>{yr} List</span>
                                                    <span
                                                        className={`px-1.5 py-0.2 rounded-md text-[10px] font-black ${
                                                            isSelected
                                                                ? 'bg-white/25 text-white'
                                                                : 'bg-white text-orange-800 border border-orange-200'
                                                        }`}
                                                    >
                                                        {yrCount}
                                                    </span>
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>

                                {/* Category Filter Tabs: All / Upcoming & Listed / Previous Declared */}
                                <div className="grid grid-cols-3 gap-1.5 bg-[#F5F0EA] p-1 rounded-xl">
                                    {[
                                        { id: 'all', label: `All (${selectedYearAllHolidays.length})` },
                                        { id: 'upcoming', label: `Upcoming (${selectedYearUpcomingHolidays.length})` },
                                        { id: 'past', label: `Previous (${selectedYearPastHolidays.length})` }
                                    ].map((tab) => {
                                        const active = studentHolidayFilter === tab.id;
                                        return (
                                            <button
                                                key={tab.id}
                                                type="button"
                                                onClick={() => setStudentHolidayFilter(tab.id)}
                                                className={`py-1.5 px-2 rounded-lg text-[11px] font-extrabold transition-all cursor-pointer ${
                                                    active
                                                        ? 'bg-white text-[#EA580C] border border-[#FDDCAE] shadow-2xs'
                                                        : 'text-[#78350F]/80 hover:text-[#78350F]'
                                                }`}
                                            >
                                                {tab.label}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>

                            {/* Scrollable Body */}
                            <div className="mt-3 space-y-3.5 overflow-y-auto pr-1 flex-1">
                                {/* Prominent Subject-to-Change & Separate Announcement Disclaimer (Toggled via Blinking 'i' Icon) */}
                                <AnimatePresence>
                                    {showHolidayListInstructions && (
                                        <motion.div
                                            initial={{ opacity: 0, y: -8 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            exit={{ opacity: 0, y: -8 }}
                                            transition={{ duration: 0.2 }}
                                            className="rounded-2xl p-3.5 bg-[#FFFAF5] border border-[#FDDCAE] space-y-2.5"
                                        >
                                            {/* English Structured Block */}
                                            <div className="p-3.5 rounded-xl bg-white border border-[#EDE8E0] space-y-2">
                                                <div className="flex items-center justify-between gap-2 flex-wrap pb-1.5 border-b border-dashed border-orange-200/70">
                                                    <div className="flex items-center gap-1.5">
                                                        <IoInformationCircleOutline size={15} className="text-orange-600 shrink-0" />
                                                        <p className="text-[10px] font-black uppercase tracking-wider text-[#9B7B5A]">
                                                            Important Notice · English Summary
                                                        </p>
                                                    </div>
                                                    <span className="text-[10px] font-extrabold px-2 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-300">
                                                        Subject to Change
                                                    </span>
                                                </div>

                                                <div className="space-y-2 pt-0.5">
                                                    <div className="flex items-start gap-2 text-xs leading-relaxed">
                                                        <span className="w-1.5 h-1.5 rounded-full bg-orange-500 mt-1.5 shrink-0" />
                                                        <p className="text-gray-700 font-medium">
                                                            <span className="font-extrabold text-gray-900">Schedule Status: </span>
                                                            This {activeSelectedHolidayYear} holiday list (1 Jan – 31 Dec) is{' '}
                                                            <span className="inline px-1.5 py-0.5 mx-0.5 rounded bg-orange-100 text-orange-800 border border-orange-300 font-extrabold text-[11px]">
                                                                Subject to Change
                                                            </span>{' '}
                                                            and includes previous declared, upcoming &amp; listed holidays.
                                                        </p>
                                                    </div>

                                                    <div className="flex items-start gap-2 text-xs leading-relaxed">
                                                        <span className="w-1.5 h-1.5 rounded-full bg-orange-500 mt-1.5 shrink-0" />
                                                        <p className="text-gray-700 font-medium">
                                                            <span className="font-extrabold text-gray-900">Closure Confirmation: </span>
                                                            For listed upcoming dates, it is{' '}
                                                            <span className="inline px-1.5 py-0.5 mx-0.5 rounded bg-orange-100 text-orange-800 border border-orange-300 font-extrabold text-[11px]">
                                                                Not Confirmed
                                                            </span>{' '}
                                                            that the library will remain closed on that day.
                                                        </p>
                                                    </div>

                                                    <div className="flex items-start gap-2 text-xs leading-relaxed">
                                                        <span className="w-1.5 h-1.5 rounded-full bg-orange-500 mt-1.5 shrink-0" />
                                                        <p className="text-gray-700 font-medium">
                                                            <span className="font-extrabold text-gray-900">Official Declaration: </span>
                                                            Final holiday confirmation and closure timings will be{' '}
                                                            <span className="inline px-1.5 py-0.5 mx-0.5 rounded bg-orange-100 text-orange-800 border border-orange-300 font-extrabold text-[11px]">
                                                                Announced Separately
                                                            </span>{' '}
                                                            by the administration.
                                                        </p>
                                                    </div>
                                                </div>
                                            </div>

                                            {/* Hindi Structured Block */}
                                            <div className="p-3.5 rounded-xl bg-white border border-[#EDE8E0] space-y-2">
                                                <div className="flex items-center justify-between gap-2 flex-wrap pb-1.5 border-b border-dashed border-orange-200/70">
                                                    <div className="flex items-center gap-1.5">
                                                        <IoDocumentTextOutline size={14} className="text-orange-600 shrink-0" />
                                                        <p className="text-[10px] font-black uppercase tracking-wider text-[#9B7B5A]">
                                                            महत्वपूर्ण सूचना · हिंदी सारांश (Hindi Version)
                                                        </p>
                                                    </div>
                                                    <span className="text-[10px] font-extrabold px-2 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-300">
                                                        परिवर्तन के अधीन
                                                    </span>
                                                </div>

                                                <div className="space-y-2 pt-0.5">
                                                    <div className="flex items-start gap-2 text-xs leading-relaxed">
                                                        <span className="w-1.5 h-1.5 rounded-full bg-orange-500 mt-1.5 shrink-0" />
                                                        <p className="text-gray-700 font-medium">
                                                            <span className="font-extrabold text-gray-900">सूची की स्थिति: </span>
                                                            यह {activeSelectedHolidayYear} अवकाश सूची (1 जनवरी – 31 दिसंबर) पूर्व घोषित एवं आगामी अवकाशों के लिए है तथा{' '}
                                                            <span className="inline px-1.5 py-0.5 mx-0.5 rounded bg-orange-100 text-orange-800 border border-orange-300 font-extrabold text-[11px]">
                                                                परिवर्तन के अधीन (Subject to Change)
                                                            </span>{' '}
                                                            है।
                                                        </p>
                                                    </div>

                                                    <div className="flex items-start gap-2 text-xs leading-relaxed">
                                                        <span className="w-1.5 h-1.5 rounded-full bg-orange-500 mt-1.5 shrink-0" />
                                                        <p className="text-gray-700 font-medium">
                                                            <span className="font-extrabold text-gray-900">बंद रहने की पुष्टि: </span>
                                                            सूचीबद्ध आगामी तिथियों पर पुस्तकालय बंद रहने की{' '}
                                                            <span className="inline px-1.5 py-0.5 mx-0.5 rounded bg-orange-100 text-orange-800 border border-orange-300 font-extrabold text-[11px]">
                                                                पुष्टि नहीं है (Not Confirmed)
                                                            </span>
                                                            ।
                                                        </p>
                                                    </div>

                                                    <div className="flex items-start gap-2 text-xs leading-relaxed">
                                                        <span className="w-1.5 h-1.5 rounded-full bg-orange-500 mt-1.5 shrink-0" />
                                                        <p className="text-gray-700 font-medium">
                                                            <span className="font-extrabold text-gray-900">आधिकारिक घोषणा: </span>
                                                            अवकाश की अंतिम घोषणा एवं समय प्रशासन द्वारा{' '}
                                                            <span className="inline px-1.5 py-0.5 mx-0.5 rounded bg-orange-100 text-orange-800 border border-orange-300 font-extrabold text-[11px]">
                                                                अलग से सूचित (Announced Separately)
                                                            </span>{' '}
                                                            किया जाएगा।
                                                        </p>
                                                    </div>
                                                </div>
                                            </div>
                                        </motion.div>
                                    )}
                                </AnimatePresence>

                                {/* Chronological List of Holidays for Selected Year (1 Jan – 31 Dec) */}
                                {displayedYearHolidays.length === 0 ? (
                                    <div className="rounded-2xl p-6 bg-[#FFFAF5] border border-dashed border-[#FDDCAE] text-center">
                                        <IoCalendarOutline size={26} className="mx-auto text-orange-300 mb-1.5" />
                                        <p className="text-xs font-extrabold text-gray-800">
                                            No holidays found in this filter for {activeSelectedHolidayYear}
                                        </p>
                                        <p className="text-[11px] font-medium text-[#9B7B5A] mt-0.5">
                                            Switch filter tabs above or select another year (`1 Jan` – `31 Dec`).
                                        </p>
                                    </div>
                                ) : (
                                    <div className="space-y-2.5">
                                        {displayedYearHolidays.map((h, idx) => {
                                            const hDateIST = h.dateIST || toISTDateStr(h.date);
                                            const isToday = hDateIST === todayISTStr;
                                            const isPast = hDateIST < todayISTStr;
                                            const dayNum = new Date(h.date).toLocaleDateString('en-IN', {
                                                timeZone: 'Asia/Kolkata',
                                                day: '2-digit'
                                            });
                                            const monthShort = new Date(h.date).toLocaleDateString('en-IN', {
                                                timeZone: 'Asia/Kolkata',
                                                month: 'short'
                                            });
                                            const fullDateFormatted = new Date(h.date).toLocaleDateString('en-IN', {
                                                timeZone: 'Asia/Kolkata',
                                                weekday: 'long',
                                                day: 'numeric',
                                                month: 'long',
                                                year: 'numeric'
                                            });

                                            return (
                                                <div
                                                    key={h._id || idx}
                                                    className={`rounded-2xl p-3.5 border flex items-start justify-between gap-3 transition-all ${
                                                        isPast
                                                            ? 'bg-stone-50/90 border-stone-200/90'
                                                            : 'bg-[#FFFAF5] border-[#FDDCAE] hover:border-orange-300'
                                                    }`}
                                                >
                                                    <div className="flex items-start gap-3 min-w-0">
                                                        {/* Date Calendar Pill */}
                                                        <div
                                                            className="w-12 h-12 rounded-2xl flex flex-col items-center justify-center shrink-0 border text-center shadow-2xs"
                                                            style={{
                                                                background: isToday
                                                                    ? 'linear-gradient(135deg, #F97316, #EA580C)'
                                                                    : isPast
                                                                        ? '#F5F5F4'
                                                                        : '#FFFFFF',
                                                                borderColor: isToday ? '#EA580C' : isPast ? '#E7E5E4' : '#FDDCAE',
                                                                color: isToday ? '#FFFFFF' : isPast ? '#57534E' : '#78350F'
                                                            }}
                                                        >
                                                            <span className="text-[10px] font-black uppercase leading-none opacity-85">
                                                                {monthShort}
                                                            </span>
                                                            <span className="text-base font-black leading-tight mt-0.5">
                                                                {dayNum}
                                                            </span>
                                                        </div>

                                                        {/* Festival Name, Date & Note */}
                                                        <div className="min-w-0">
                                                            <div className="flex items-center gap-1.5 flex-wrap">
                                                                <h4 className={`text-sm font-black leading-snug ${isPast ? 'text-stone-700' : 'text-gray-900'}`}>
                                                                    {h.name}
                                                                </h4>
                                                                {isToday && (
                                                                    <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase bg-orange-600 text-white">
                                                                        Today
                                                                    </span>
                                                                )}
                                                            </div>
                                                            <p className={`text-xs font-bold mt-0.5 ${isPast ? 'text-stone-500' : 'text-[#78350F]'}`}>
                                                                {fullDateFormatted}
                                                            </p>
                                                            {h.isTentative && h.description && (
                                                                <p className="text-[11px] font-medium text-[#9B7B5A] mt-1">
                                                                    Note: {h.description}
                                                                </p>
                                                            )}
                                                        </div>
                                                    </div>

                                                    {/* Status Badge */}
                                                    <div className="shrink-0 flex flex-col items-end gap-1">
                                                        {isPast ? (
                                                            <span className="px-2.5 py-1 rounded-xl text-[10px] font-extrabold bg-stone-200/80 text-stone-700 border border-stone-300 whitespace-nowrap">
                                                                Previous Declared
                                                            </span>
                                                        ) : h.isTentative ? (
                                                            <span className="px-2.5 py-1 rounded-xl text-[10px] font-extrabold bg-amber-100 text-amber-900 border border-amber-300 whitespace-nowrap">
                                                                Listed · Subject to Change
                                                            </span>
                                                        ) : (
                                                            <span className="px-2.5 py-1 rounded-xl text-[10px] font-extrabold bg-emerald-100 text-emerald-900 border border-emerald-300 whitespace-nowrap">
                                                                Officially Declared
                                                            </span>
                                                        )}
                                                        <span className="text-[10px] font-semibold text-[#9B7B5A] text-right">
                                                            {isPast
                                                                ? (h.isPartial
                                                                    ? `Observed (${fmt12h(h.startTime)}–${fmt12h(h.endTime)})`
                                                                    : 'Completed · Full Day')
                                                                : h.isTentative
                                                                    ? 'Closure Not Confirmed'
                                                                    : (h.isPartial
                                                                        ? `${fmt12h(h.startTime)} – ${fmt12h(h.endTime)}`
                                                                        : 'Full Day Closure')}
                                                        </span>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>

                            {/* Modal Footer */}
                            <div className="pt-3.5 mt-3 border-t border-[#EDE8E0] shrink-0 flex items-center justify-between gap-3">
                                <span className="text-[10px] font-bold text-[#9B7B5A]">
                                    1 Jan {activeSelectedHolidayYear} – 31 Dec {activeSelectedHolidayYear} · Official closures announced separately
                                </span>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setShowUpcomingHolidayListModal(false);
                                        setShowHolidayListInstructions(false);
                                    }}
                                    className="px-5 py-2.5 rounded-xl font-black text-xs text-white transition-all active:scale-95 hover:opacity-95 cursor-pointer shrink-0"
                                    style={{
                                        background: 'linear-gradient(135deg, #F97316 0%, #EA580C 100%)',
                                        boxShadow: '0 4px 14px rgba(234,88,12,0.28)'
                                    }}
                                >
                                    Got It
                                </button>
                            </div>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>

            <HelpSupportModal isOpen={showSupportModal} onClose={() => setShowSupportModal(false)} />
            {view === 'support' && pendingFeedback && actions.support && (
                <RequestFeedbackModal request={pendingFeedback} onClose={() => { setPendingFeedback(null); bustCache('feedback'); }} />
            )}
            <RequestHistoryModal isOpen={showHistoryModal} onClose={() => setShowHistoryModal(false)} />
            {showLocationPrompt && (
                <LocationPromptModal onClose={() => setShowLocationPrompt(false)}
                    onEnable={handleEnableLocation} enabling={enablingLocation} />
            )}
            {showScanner && <AttendanceScanner onScanSuccess={handleQrScan} onClose={() => setShowScanner(false)} />}

            {/* Error toast */}
            <AnimatePresence>
                {scanMessage && (
                    <motion.div initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 40 }}
                        className="fixed top-6 right-5 z-50 flex items-center gap-3 px-4 py-3 rounded-xl border shadow-2xl backdrop-blur-md bg-red-50 border-red-200 text-red-800 text-sm font-medium">
                        <IoCloseCircle size={20} />{scanMessage.text}
                    </motion.div>
                )}
            </AnimatePresence>


            <PortalShell user={user} view={view} actions={actions} unread={dashboardData?.unreadNotifications || 0}
                onLogout={handleLogout}>
                {view === 'overview' && <>
                    {activeHolidaysList.length > 0 && (
                        <button className="al-notice" onClick={() => setForceShowHolidayModal(true)}>
                            <IoCalendarOutline /> {activeTodayHoliday ? 'Today' : 'Upcoming holiday'} · {(activeTodayHoliday || activeHolidaysList[0]).name}
                            <strong>View notice →</strong>
                        </button>
                    )}
                    {dashboardData ? (
                        <Overview name={user.name} data={dashboardData} today={todayISTStr} minutes={nowISTMins}
                            desks={desks} resources={visibleLearningCards} planner={actions.planner} challenge={challenge}
                            streak={streakStats?.currentStreak} onHolidays={isHolidayListVisibleOnDashboard
                                ? () => setShowUpcomingHolidayListModal(true) : null}
                            attendance={{
                                loading: loadingScanner, onCamera: handleOpenScanner, onManual: handleWithoutCamera,
                                manualEnabled: manualMarkEnabled,
                                windowText: attendanceTimeCheck.locked ? attendanceTimeCheck.windowText : '',
                            }}>
                            {(isWaiting || isWalkin) && (
                                <div className="al-notice">
                                    {isWaiting ? 'Waiting for a vacancy' : hasOccupiedFlexToday
                                        ? 'Checked in · Seat ' + occupiedFlexSeat.number : 'No desk occupied today'}
                                    {isWalkin && (hasOccupiedFlexToday
                                        ? <button disabled={releasingFlexDesk} onClick={handleReleaseFlexDesk}>Release desk</button>
                                        : <button onClick={handleOpenOccupyModal}>Occupy a desk</button>)}
                                    <Link to="/student/find-seat">Find a seat →</Link>
                                </div>
                            )}
                        </Overview>
                    ) : (
                        <div role="alert" className="al-notice">
                            Could not load your dashboard.
                            <button onClick={() => fetchDashboardData(true)}>Try again</button>
                        </div>
                    )}
                    {activeUpdate && (
                        <button className="al-notice" onClick={() => { setModalLang(language); setShowUpdateModal(true); }}>
                            <IoNotificationsOutline />
                            {language === 'hi' ? activeUpdate.tickerHi : activeUpdate.tickerEn}
                            <strong>{language === 'hi' ? 'देखें' : 'View update'} →</strong>
                        </button>
                    )}
                    {dailyQuizAttempted && (
                        <section ref={quizCompletedRef} className="al-card p-4 scroll-mt-24">
                            <div className="al-row flex-wrap gap-3">
                                <button className="font-bold" onClick={() => setShowSolutionsBelow(value => !value)}>
                                    {showSolutionsBelow ? 'Hide solutions' : 'View solutions'}
                                </button>
                                <select aria-label="Solution language" value={quizLang} onChange={e => handleSetQuizLang(e.target.value)}>
                                    <option value="en">English</option>
                                    <option value="hi">हिन्दी</option>
                                </select>
                            </div>
                            {/* Questions & Solutions List */}
                            {showSolutionsBelow && (
                                <div className="p-4 sm:p-5 bg-white text-gray-900 space-y-4">
                                    <div className="flex items-center justify-between pb-1 border-b border-gray-100">
                                        <div className="flex items-center gap-2">
                                            <IoDocumentTextOutline size={16} className="text-emerald-600" />
                                            <h4 className="text-xs font-black text-gray-900 uppercase tracking-wider">
                                                {quizLang === 'hi' ? 'आज के प्रश्न एवं विस्तृत हल' : "Today's Questions & Solutions"}
                                            </h4>
                                        </div>
                                        <span className="text-[10px] font-bold text-gray-500 bg-gray-100 px-2.5 py-0.5 rounded-full">
                                            {quizLang === 'hi' ? 'माध्यम: हिंदी' : 'Medium: English'}
                                        </span>
                                    </div>

                                    {(dailyQuizAttempt?.questionsWithSolutions || dailyQuiz?.questions || []).map((q, qIdx) => {
                                        const studentAns = dailyQuizAttempt?.answers?.[qIdx];
                                        const correctAns = q.correct;
                                        const isStudentCorrect = studentAns === correctAns;

                                        const qText = (quizLang === 'hi' && (q.question_hi || q.question)) ? (q.question_hi || q.question) : q.question;
                                        const opts = (quizLang === 'hi' && q.options_hi && q.options_hi.length === 4) ? q.options_hi : q.options;
                                        const expl = (quizLang === 'hi' && (q.explanation_hi || q.explanation)) ? (q.explanation_hi || q.explanation) : q.explanation;

                                        return (
                                            <div
                                                key={qIdx}
                                                className="p-4 rounded-2xl bg-gray-50/70 border transition-all space-y-3"
                                                style={{
                                                    borderColor: isStudentCorrect ? 'rgba(16,185,129,0.35)' : 'rgba(239,68,68,0.3)'
                                                }}
                                            >
                                                {/* Top indicator */}
                                                <div className="flex items-center justify-between gap-2">
                                                    <div className="flex items-center gap-2">
                                                        <span className={`w-6 h-6 rounded-lg flex items-center justify-center text-[11px] font-black text-white ${
                                                            isStudentCorrect ? 'bg-emerald-600' : 'bg-rose-500'
                                                        }`}>
                                                            {qIdx + 1}
                                                        </span>
                                                        {q.subject && (
                                                            <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded bg-orange-100 text-orange-700">
                                                                {q.subject}
                                                            </span>
                                                        )}
                                                    </div>
                                                    <span className={`text-[10px] font-black px-2.5 py-0.5 rounded-full ${
                                                        isStudentCorrect
                                                            ? 'bg-emerald-100 text-emerald-800'
                                                            : 'bg-rose-100 text-rose-800'
                                                    }`}>
                                                        {isStudentCorrect ? 'Correct (+10 XP)' : 'Incorrect (0 XP)'}
                                                    </span>
                                                </div>

                                                {/* Question Text */}
                                                <div className="text-xs sm:text-sm font-bold text-gray-900 leading-relaxed">
                                                    <FormattedQuizText text={qText} />
                                                </div>

                                                {/* Options */}
                                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                                    {opts.map((opt, optIdx) => {
                                                        const optLetter = ['A', 'B', 'C', 'D'][optIdx];
                                                        const isThisCorrect = optIdx === correctAns;
                                                        const isThisStudentChoice = optIdx === studentAns;

                                                        let optBg = 'bg-white border-gray-200 text-gray-700';
                                                        if (isThisCorrect) {
                                                            optBg = 'bg-emerald-50 border-emerald-500 text-emerald-950 font-bold';
                                                        } else if (isThisStudentChoice && !isThisCorrect) {
                                                            optBg = 'bg-rose-50 border-rose-400 text-rose-950 font-bold';
                                                        }

                                                        return (
                                                            <div
                                                                key={optIdx}
                                                                className={`p-2.5 rounded-xl border text-xs flex items-start gap-2 ${optBg}`}
                                                            >
                                                                <span className={`w-5 h-5 rounded-md flex items-center justify-center text-[10px] font-black shrink-0 ${
                                                                    isThisCorrect
                                                                        ? 'bg-emerald-600 text-white'
                                                                        : isThisStudentChoice
                                                                        ? 'bg-rose-500 text-white'
                                                                        : 'bg-gray-200 text-gray-600'
                                                                }`}>
                                                                    {optLetter}
                                                                </span>
                                                                <div className="flex-1 leading-normal">
                                                                    <FormattedQuizText text={opt} />
                                                                </div>
                                                                {isThisCorrect && (
                                                                    <span className="text-[9px] font-black uppercase text-emerald-700 bg-emerald-100 px-1.5 py-0.5 rounded shrink-0">
                                                                        Correct
                                                                    </span>
                                                                )}
                                                                {isThisStudentChoice && !isThisCorrect && (
                                                                    <span className="text-[9px] font-black uppercase text-rose-700 bg-rose-100 px-1.5 py-0.5 rounded shrink-0">
                                                                        Your Choice
                                                                    </span>
                                                                )}
                                                            </div>
                                                        );
                                                    })}
                                                </div>

                                                {/* Explanation */}
                                                {expl && (
                                                    <div className="p-3 rounded-xl bg-amber-50/80 border border-amber-200/80 text-xs text-amber-950 flex items-start gap-2">
                                                        <IoInformationCircleOutline size={16} className="text-amber-600 shrink-0 mt-0.5" />
                                                        <div className="flex-1 leading-relaxed">
                                                            <strong className="font-black text-amber-900 block mb-0.5">
                                                                {quizLang === 'hi' ? 'व्याख्या / हल:' : 'Explanation:'}
                                                            </strong>
                                                            <FormattedQuizText text={expl} />
                                                        </div>
                                                    </div>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                            )}

                        </section>
                    )}
                </>}
                {view === 'learning' && (
                    <LearningHub resources={visibleLearningCards} actions={actions} ai={visibleAiCards} insight={aiInsight} />
                )}
                {view === 'leaderboard' && (
                    <section>
                        <div className="al-row mb-4">
                            <h1>Leaderboard</h1>
                            <select value={leaderboardSortBy} aria-label="Sort leaderboard" className="al-card p-2"
                                onChange={event => setLeaderboardSortBy(event.target.value)}>
                                <option value="xp">By XP</option>
                                <option value="streak">By Streak</option>
                                <option value="focus">By Focus</option>
                            </select>
                        </div>
                        <div className="al-card p-4">
                            {leaderboardLoading ? (
                                <div className="flex flex-col items-center justify-center py-10 gap-3">
                                    <div className="w-8 h-8 border-4 rounded-full animate-spin" style={{ borderColor: '#FDDCAE', borderTopColor: '#F97316' }} />
                                    <p className="text-xs font-semibold" style={{ color: '#9B7B5A' }}>Loading leaderboard...</p>
                                </div>
                            ) : leaderboard.length === 0 ? (
                                <div className="text-center py-10">
                                    <IoTrophyOutline size={28} className="mx-auto mb-2" style={{ color: '#FDDCAE' }} />
                                    <p className="text-sm font-bold" style={{ color: '#9B7B5A' }}>No students on the board yet.</p>
                                </div>
                            ) : (
                                <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
                                    {leaderboard.map((item) => {
                                        const isCurrentUser = item.userId === user?.id;
                                        const rankTheme = item.rank === 1
                                            ? { bg: 'rgba(245,158,11,0.08)', border: 'rgba(245,158,11,0.25)', text: '#92400e', badge: '#1' }
                                            : item.rank === 2
                                            ? { bg: 'rgba(148,163,184,0.08)', border: 'rgba(148,163,184,0.25)', text: '#475569', badge: '#2' }
                                            : item.rank === 3
                                            ? { bg: 'rgba(249,115,22,0.08)', border: 'rgba(249,115,22,0.25)', text: '#9a3412', badge: '#3' }
                                            : { bg: 'transparent', border: '#EDE8E0', text: '#9B7B5A', badge: `#${item.rank}` };
                                        return (
                                            <div key={item.userId}
                                                className="flex items-center justify-between p-3 rounded-xl transition-all duration-150"
                                                style={{ background: isCurrentUser ? 'rgba(249,115,22,0.06)' : rankTheme.bg, border: `1px solid ${isCurrentUser ? '#FDDCAE' : rankTheme.border}` }}>
                                                <div className="flex items-center gap-3 min-w-0">
                                                    <div className="w-8 h-8 rounded-lg flex items-center justify-center font-black text-xs shrink-0"
                                                        style={{ background: rankTheme.bg, border: `1px solid ${rankTheme.border}`, color: rankTheme.text }}>{rankTheme.badge}</div>
                                                    <div className="w-8 h-8 rounded-full flex items-center justify-center font-bold text-[11px] shrink-0 uppercase"
                                                        style={{ background: 'linear-gradient(135deg,#FFF0E0,#FDDCAE)', border: '1px solid #FDDCAE', color: '#92400E' }}>
                                                        {item.name ? item.name.split(' ').map(w => w[0]).join('').slice(0, 2) : '?'}
                                                    </div>
                                                    <div className="min-w-0">
                                                        <div className="flex items-center gap-1.5">
                                                            <span className="text-xs font-bold truncate" style={{ color: isCurrentUser ? '#7C2D12' : '#1A1A1A' }}>{item.name}</span>
                                                            {isCurrentUser && <span className="text-[7px] font-black px-1 py-0.5 rounded" style={{ background: '#F97316', color: '#fff' }}>YOU</span>}
                                                        </div>
                                                        <p className="text-[10px] font-medium" style={{ color: '#9B7B5A' }}>{item.studentId || 'No ID'}</p>
                                                    </div>
                                                </div>
                                                <div className="text-right shrink-0">
                                                    <span className="text-xs font-black text-gray-800 block">
                                                        {leaderboardSortBy === 'xp' ? `${item.value || 0} XP` : leaderboardSortBy === 'streak' ? `${item.value || 0}d` : `${((item.value || 0) / 60).toFixed(1)}h`}
                                                    </span>
                                                    <span className="text-[9px] text-gray-400 font-semibold uppercase tracking-wide">Lv {item.level || 1}</span>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>

                    </section>
                )}
                {view === 'support' && <>
                    <h1>Help &amp; support</h1>
                    <div className="al-card al-tools">
                        {actions.support && <>
                            <button onClick={actions.support.action}><IoHelpCircleOutline />Contact support</button>
                            <button onClick={() => setShowHistoryModal(true)}><IoTimeOutline />Request history</button>
                        </>}
                        {showWhatsAppGroup && import.meta.env.VITE_WHATSAPP_GROUP_URL && (
                            <a href={import.meta.env.VITE_WHATSAPP_GROUP_URL} target="_blank" rel="noopener noreferrer">
                                <IoChatbubblesOutline />Join the library WhatsApp group
                            </a>
                        )}
                        {referralEnabled && (
                            <button onClick={() => { setModalLang(language); setShowReferralModal(true); }}>
                                <IoGiftOutline />Referral rewards
                            </button>
                        )}
                        <Link to="/contact"><IoPersonOutline />Contact admin</Link>
                    </div>
                    <LmsGuideSection />
                    <Footer />
                </>}
            </PortalShell>
            {/* Language Selector Modal */}
            <AnimatePresence>
                {showQuizLangModal && (
                    <div className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
                        <motion.div
                            initial={{ opacity: 0, scale: 0.9, y: 20 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.9, y: 20 }}
                            transition={{ type: 'spring', stiffness: 280, damping: 24 }}
                            className="w-full max-w-md bg-white border border-gray-100 rounded-3xl shadow-2xl relative overflow-hidden text-center p-6 sm:p-7"
                        >
                            {/* Accent top gradient */}
                            <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-orange-500 via-amber-500 to-emerald-500" />

                            {/* Close Button */}
                            <button
                                onClick={() => setShowQuizLangModal(false)}
                                className="absolute top-4 right-4 p-1.5 rounded-full text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors"
                            >
                                <IoCloseCircle size={22} />
                            </button>

                            {/* Icon */}
                            <div className="w-14 h-14 rounded-2xl mx-auto mb-3.5 flex items-center justify-center shadow-lg"
                                style={{ background: 'linear-gradient(135deg,#f97316,#ea580c)' }}>
                                <IoSparklesOutline size={26} className="text-white" />
                            </div>

                            <h3 className="text-lg font-black text-gray-900 mb-1">
                                Select Quiz Language
                            </h3>
                            <p className="text-xs font-semibold text-gray-500 mb-5">
                                Choose your medium for questions, options, and explanations
                            </p>

                            {/* Two Option Cards */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-5 text-left">
                                <button
                                    type="button"
                                    onClick={() => {
                                        handleSetQuizLang('en');
                                        setShowQuizLangModal(false);
                                        setQuizAnswers([null, null, null, null, null]);
                                        setCurrentQuizQuestionIndex(0);
                                        setQuizError('');
                                        setShowQuizModal(true);
                                    }}
                                    className={`p-4 rounded-2xl border-2 transition-all flex flex-col justify-between gap-3 text-left hover:border-orange-500 hover:shadow-md ${
                                        quizLang === 'en'
                                            ? 'border-orange-500 bg-orange-50/30'
                                            : 'border-gray-200 bg-white hover:bg-orange-50/10'
                                    }`}
                                >
                                    <div className="flex items-center justify-between">
                                        <span className="text-xs font-black px-2 py-0.5 rounded-md bg-orange-100 text-orange-700">EN</span>
                                        <span className="text-[10px] font-bold text-gray-400">Medium</span>
                                    </div>
                                    <div>
                                        <div className="text-base font-black text-gray-900">English</div>
                                        <div className="text-[11px] font-medium text-gray-500 mt-0.5">Read questions & solutions in English</div>
                                    </div>
                                    <div className="text-[11px] font-black text-orange-600 flex items-center gap-1">
                                        Start in English &rarr;
                                    </div>
                                </button>

                                <button
                                    type="button"
                                    onClick={() => {
                                        handleSetQuizLang('hi');
                                        setShowQuizLangModal(false);
                                        setQuizAnswers([null, null, null, null, null]);
                                        setCurrentQuizQuestionIndex(0);
                                        setQuizError('');
                                        setShowQuizModal(true);
                                    }}
                                    className={`p-4 rounded-2xl border-2 transition-all flex flex-col justify-between gap-3 text-left hover:border-emerald-500 hover:shadow-md ${
                                        quizLang === 'hi'
                                            ? 'border-emerald-500 bg-emerald-50/30'
                                            : 'border-gray-200 bg-white hover:bg-emerald-50/10'
                                    }`}
                                >
                                    <div className="flex items-center justify-between">
                                        <span className="text-xs font-black px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-700">HI</span>
                                        <span className="text-[10px] font-bold text-gray-400">माध्यम</span>
                                    </div>
                                    <div>
                                        <div className="text-base font-black text-gray-900">हिंदी</div>
                                        <div className="text-[11px] font-medium text-gray-500 mt-0.5">हिंदी माध्यम में प्रश्न व विस्तृत हल</div>
                                    </div>
                                    <div className="text-[11px] font-black text-emerald-600 flex items-center gap-1">
                                        हिंदी में शुरू करें &rarr;
                                    </div>
                                </button>
                            </div>

                            <p className="text-[10px] text-gray-400 font-medium">
                                Note: You can also switch languages anytime while attempting or reviewing the quiz.
                            </p>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>

            {/* Daily Quiz Modal */}
            <AnimatePresence>
                {showQuizModal && dailyQuiz && (
                    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
                        <motion.div
                            initial={{ opacity: 0, y: 50, scale: 0.95 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            exit={{ opacity: 0, y: 50, scale: 0.95 }}
                            className="w-full max-w-xl bg-white border border-gray-200 rounded-2xl shadow-2xl relative overflow-hidden flex flex-col max-h-[90vh]"
                        >
                            {/* Accent Line top */}
                            <div className="h-1 w-full bg-gradient-to-r from-orange-500 to-amber-500" />

                            {/* Header */}
                            <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between bg-gray-50/50">
                                <div>
                                    <h3 className="text-gray-900 font-black text-base flex items-center gap-1.5">
                                        <IoSparklesOutline className="text-orange-500 animate-spin" style={{ animationDuration: '8s' }} />
                                        Daily Challenge: {EXAM_TARGET_NAMES[user?.examTarget] || 'General Aptitude'}
                                    </h3>
                                    <p className="text-[10px] text-gray-500 font-semibold uppercase tracking-wider mt-0.5">
                                        {dailyQuizAttempted ? 'Review Mode' : 'Live Challenge'} • Date: {dailyQuiz.date}
                                    </p>
                                </div>
                                <div className="flex items-center gap-2">
                                    {/* Language switch toggle pill */}
                                    <div className="inline-flex p-0.5 rounded-lg bg-gray-200/80 border border-gray-300">
                                        <button
                                            type="button"
                                            onClick={() => handleSetQuizLang('en')}
                                            className={`px-2.5 py-1 rounded-md text-[10px] font-black transition-all ${
                                                quizLang === 'en'
                                                    ? 'bg-white text-orange-600 shadow-xs'
                                                    : 'text-gray-600 hover:text-gray-900'
                                            }`}
                                        >
                                            EN
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => handleSetQuizLang('hi')}
                                            className={`px-2.5 py-1 rounded-md text-[10px] font-black transition-all ${
                                                quizLang === 'hi'
                                                    ? 'bg-white text-orange-600 shadow-xs'
                                                    : 'text-gray-600 hover:text-gray-900'
                                            }`}
                                        >
                                            हिंदी
                                        </button>
                                    </div>
                                    <button
                                        onClick={() => setShowQuizModal(false)}
                                        className="p-1.5 rounded-lg hover:bg-gray-200 text-gray-400 hover:text-gray-800 transition-colors"
                                    >
                                        <IoCloseCircle size={22} />
                                    </button>
                                </div>
                            </div>

                            {/* Progress bar */}
                            <div className="px-5 py-3 border-b border-gray-50 flex items-center justify-between text-xs text-gray-505 font-semibold bg-white">
                                <span className="text-[11px]">Question {currentQuizQuestionIndex + 1} of 5</span>
                                <div className="w-1/2 h-2 bg-gray-100 rounded-full overflow-hidden border border-gray-200/50 p-[1px]">
                                    <div 
                                        className="h-full rounded-full bg-orange-500 transition-all duration-300"
                                        style={{ width: `${((currentQuizQuestionIndex + 1) / 5) * 100}%` }}
                                    />
                                </div>
                            </div>

                            {/* Content */}
                            <div className="p-5 overflow-y-auto flex-1 space-y-4">
                                {(() => {
                                    const rawQuestion = dailyQuiz.questions[currentQuizQuestionIndex];
                                    const rawSolution = dailyQuizAttempt?.questionsWithSolutions?.[currentQuizQuestionIndex] || rawQuestion;
                                    const selectedAnswer = quizAnswers[currentQuizQuestionIndex];
                                    const isAttempted = dailyQuizAttempted;
                                    const correctOptionIndex = isAttempted ? rawSolution?.correct : null;

                                    // Bilingual resolution
                                    const questionText = (quizLang === 'hi' && (rawQuestion.question_hi || rawSolution?.question_hi))
                                        ? (rawQuestion.question_hi || rawSolution?.question_hi)
                                        : rawQuestion.question;

                                    const optionsList = (quizLang === 'hi' && (rawQuestion.options_hi?.length === 4 || rawSolution?.options_hi?.length === 4))
                                        ? (rawQuestion.options_hi || rawSolution?.options_hi)
                                        : rawQuestion.options;

                                    const explanationText = (quizLang === 'hi' && (rawSolution?.explanation_hi || rawQuestion.explanation_hi))
                                        ? (rawSolution?.explanation_hi || rawQuestion.explanation_hi)
                                        : (rawSolution?.explanation || rawQuestion.explanation || 'No explanation available.');

                                    return (
                                        <div className="space-y-4">
                                            {/* Question card */}
                                            <div className="p-4 rounded-xl border border-gray-100 bg-gray-50/50">
                                                <div className="flex items-center justify-between mb-2">
                                                    {rawQuestion.subject && (
                                                        <span className="text-[9px] font-black uppercase bg-orange-100 text-orange-600 px-2 py-0.5 rounded-md inline-block">
                                                            {rawQuestion.subject}
                                                        </span>
                                                    )}
                                                    <span className="text-[9px] font-black uppercase text-gray-400">
                                                        {quizLang === 'hi' ? 'हिंदी माध्यम' : 'English Medium'}
                                                    </span>
                                                </div>
                                                <div className="text-sm font-bold text-gray-800 leading-relaxed">
                                                    <FormattedQuizText text={questionText} />
                                                </div>
                                            </div>

                                            {/* Options */}
                                            <div className="space-y-2.5">
                                                {optionsList.map((option, idx) => {
                                                    const optionLetter = ['A', 'B', 'C', 'D'][idx];
                                                    const isSelected = selectedAnswer === idx;

                                                    let optionStyle = 'border-gray-200 hover:border-orange-300 hover:bg-orange-50/10';
                                                    
                                                    if (isSelected && !isAttempted) {
                                                        optionStyle = 'border-orange-500 bg-orange-50/20';
                                                    }

                                                    if (isAttempted) {
                                                        const isCorrect = idx === correctOptionIndex;
                                                        const isUserWrong = isSelected && !isCorrect;

                                                        if (isCorrect) {
                                                            optionStyle = 'border-emerald-500 bg-emerald-50/40 text-emerald-900';
                                                        } else if (isUserWrong) {
                                                            optionStyle = 'border-red-500 bg-red-50/40 text-red-900';
                                                        } else {
                                                            optionStyle = 'border-gray-200 opacity-60';
                                                        }
                                                    }

                                                    return (
                                                        <button
                                                            key={idx}
                                                            disabled={isAttempted}
                                                            onClick={() => {
                                                                const newAnswers = [...quizAnswers];
                                                                newAnswers[currentQuizQuestionIndex] = idx;
                                                                setQuizAnswers(newAnswers);
                                                                setQuizError('');
                                                            }}
                                                            className={`w-full p-3.5 rounded-xl border text-left flex items-start gap-3 transition-all ${optionStyle}`}
                                                        >
                                                            <div className={`w-5 h-5 rounded-full border flex items-center justify-center text-[10px] font-black shrink-0 ${
                                                                isSelected
                                                                    ? 'bg-orange-500 border-orange-500 text-white'
                                                                    : 'border-gray-300 text-gray-500'
                                                            }`}>
                                                                {optionLetter}
                                                            </div>
                                                            <div className="text-xs font-bold leading-normal text-gray-800 flex-1">
                                                                <FormattedQuizText text={option} />
                                                            </div>
                                                        </button>
                                                    );
                                                })}
                                            </div>

                                            {/* Explanation & Solution section */}
                                            {isAttempted && (
                                                <motion.div
                                                    initial={{ opacity: 0, y: 10 }}
                                                    animate={{ opacity: 1, y: 0 }}
                                                    className="p-4 rounded-xl border border-indigo-100 bg-indigo-50/30 space-y-1.5"
                                                >
                                                    <h5 className="text-xs font-black text-indigo-950 flex items-center gap-1.5">
                                                        <IoInformationCircleOutline size={14} className="text-indigo-600" />
                                                        {quizLang === 'hi' ? 'विस्तृत हल एवं व्याख्या' : 'Explanation & Solution'}
                                                    </h5>
                                                    <div className="text-xs text-indigo-900/90 leading-relaxed font-medium">
                                                        <FormattedQuizText text={explanationText} />
                                                    </div>
                                                </motion.div>
                                            )}
                                        </div>
                                    );
                                })()}
                            </div>

                            {/* Footer */}
                            <div className="px-5 py-4 border-t border-gray-100 flex items-center justify-between bg-gray-50/50">
                                <div className="flex gap-2">
                                    <button
                                        disabled={currentQuizQuestionIndex === 0}
                                        onClick={() => setCurrentQuizQuestionIndex(prev => prev - 1)}
                                        className="px-4 py-2 text-xs font-bold text-gray-600 hover:text-gray-900 disabled:opacity-40 disabled:hover:text-gray-600 transition-colors"
                                    >
                                        &larr; Previous
                                    </button>
                                    <button
                                        disabled={currentQuizQuestionIndex === 4}
                                        onClick={() => setCurrentQuizQuestionIndex(prev => prev + 1)}
                                        className="px-4 py-2 text-xs font-bold text-gray-600 hover:text-gray-900 disabled:opacity-40 disabled:hover:text-gray-600 transition-colors"
                                    >
                                        Next &rarr;
                                    </button>
                                </div>

                                {quizError && <p className="text-red-500 text-xs font-semibold mr-4">{quizError}</p>}

                                {!dailyQuizAttempted ? (
                                    currentQuizQuestionIndex === 4 ? (
                                        <button
                                            onClick={async () => {
                                                if (quizAnswers.some(ans => ans === null)) {
                                                    setQuizError('Please answer all 5 questions.');
                                                    return;
                                                }
                                                setQuizSubmitting(true);
                                                setQuizError('');
                                                try {
                                                    const res = await api.post('/student/engagement/daily-quiz/submit', { answers: quizAnswers });
                                                    if (res.data.success) {
                                                        playSuccessBeep();
                                                        bustCache('engagement');
                                                        setDailyQuizAttempted(true);
                                                        const attemptData = res.data.attempt;
                                                        const newStats = res.data.stats || streakStats;
                                                        setStreakStats(newStats);
                                                        setDailyQuizAttempt(attemptData);
                                                        setQuizAnswers(attemptData?.answers || quizAnswers);
                                                        setCurrentQuizQuestionIndex(0);
                                                        
                                                        // Update cache explicitly so no race condition reverts to false
                                                        setCache('engagement', {
                                                            dailyQuiz, streakStats: newStats, aiInsight,
                                                            dailyQuizAttempted: true,
                                                            dailyQuizAttempt: attemptData
                                                        });

                                                        // The solutions section scrolls into view once mounted.
                                                        setShowQuizModal(false);
                                                        setShowQuizResultModal(false);
                                                        setShowSolutionsBelow(true);

                                                        // Refresh background stats
                                                        fetchDashboardData();
                                                    }
                                                } catch (e) {
                                                    const errMsg = e.response?.data?.message || '';
                                                    if (errMsg.toLowerCase().includes('already attempted')) {
                                                        bustCache('engagement');
                                                        try {
                                                            const freshRes = await api.get('/student/engagement/daily-quiz');
                                                            if (freshRes.data.success) {
                                                                setDailyQuiz(freshRes.data.quiz);
                                                                setDailyQuizAttempted(true);
                                                                setDailyQuizAttempt(freshRes.data.attempt);
                                                                setQuizAnswers(freshRes.data.attempt?.answers || quizAnswers);
                                                                setCache('engagement', {
                                                                    streakStats, aiInsight,
                                                                    dailyQuiz: freshRes.data.quiz,
                                                                    dailyQuizAttempted: true,
                                                                    dailyQuizAttempt: freshRes.data.attempt
                                                                });
                                                                setShowQuizModal(false);
                                                                setShowQuizResultModal(false);
                                                                setShowSolutionsBelow(true);
                                                                return;
                                                            }
                                                        } catch (_) {}
                                                    }
                                                    setQuizError(e.response?.data?.message || 'Submission failed. Please try again.');
                                                } finally {
                                                    setQuizSubmitting(false);
                                                }
                                            }}
                                            disabled={quizSubmitting}
                                            className="px-5 py-2.5 bg-gradient-to-r from-orange-500 to-amber-500 text-white font-extrabold rounded-xl text-xs hover:opacity-95 disabled:opacity-50 transition-all flex items-center gap-1.5"
                                        >
                                            {quizSubmitting ? (
                                                <><div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />Submitting...</>
                                            ) : (
                                                <><IoCheckmarkOutline size={16} /> Submit Challenge</>
                                            )}
                                        </button>
                                    ) : (
                                        <button
                                            onClick={() => setCurrentQuizQuestionIndex(prev => prev + 1)}
                                            className="px-4 py-2 bg-orange-500 hover:bg-orange-650 text-white font-extrabold rounded-xl text-xs transition-colors"
                                        >
                                            Continue
                                        </button>
                                    )
                                ) : (
                                    <button
                                        onClick={() => setShowQuizModal(false)}
                                        className="px-5 py-2 bg-gray-900 text-white font-extrabold rounded-xl text-xs hover:bg-gray-800 transition-colors"
                                    >
                                        Close Review
                                    </button>
                                )}
                            </div>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>

            {/* Daily Quiz Result Popup Modal */}
            <AnimatePresence>
                {showQuizResultModal && dailyQuizAttempt && (
                    <div className="fixed inset-0 z-[75] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
                        <motion.div
                            initial={{ opacity: 0, scale: 0.9, y: 20 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.9, y: 20 }}
                            transition={{ type: 'spring', stiffness: 280, damping: 24 }}
                            className="w-full max-w-md bg-white border border-gray-100 rounded-3xl shadow-2xl relative overflow-hidden text-center p-6 sm:p-8"
                        >
                            {/* Accent top gradient */}
                            <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-orange-500 via-amber-500 to-emerald-500" />

                            {/* Close X */}
                            <button
                                onClick={() => {
                                    setShowQuizResultModal(false);
                                    setShowSolutionsBelow(true);
                                    setTimeout(() => {
                                        quizCompletedRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                                    }, 200);
                                }}
                                className="absolute top-4 right-4 p-1.5 rounded-full text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors"
                            >
                                <IoCloseCircle size={24} />
                            </button>

                            {/* Sparkle / Award Icon */}
                            <div className="w-16 h-16 rounded-2xl mx-auto mb-4 flex items-center justify-center shadow-lg"
                                style={{ background: 'linear-gradient(135deg,#f97316,#ea580c)' }}>
                                <IoSparklesOutline size={30} className="text-white" />
                            </div>

                            <h3 className="text-xl font-black text-gray-900 mb-1">Challenge Completed!</h3>
                            <p className="text-xs font-semibold text-gray-500 mb-5">
                                Your response has been submitted and recorded.
                            </p>

                            {/* Score & XP Cards */}
                            <div className="grid grid-cols-2 gap-3 mb-5">
                                <div className="p-3.5 rounded-2xl border border-emerald-100 bg-emerald-50/60">
                                    <span className="text-[10px] font-black uppercase tracking-wider text-emerald-700 block mb-1">Your Score</span>
                                    <p className="text-2xl font-black text-emerald-800">
                                        {dailyQuizAttempt?.score ?? 0} <span className="text-sm font-bold text-emerald-600">/ 5</span>
                                    </p>
                                </div>
                                <div className="p-3.5 rounded-2xl border border-amber-100 bg-amber-50/60">
                                    <span className="text-[10px] font-black uppercase tracking-wider text-amber-700 block mb-1">XP Awarded</span>
                                    <p className="text-2xl font-black text-amber-800">
                                        +{dailyQuizAttempt?.xpAwarded ?? 0}
                                    </p>
                                </div>
                            </div>

                            {/* Single attempt info notice */}
                            <div className="p-3.5 rounded-2xl border border-blue-100 bg-blue-50/50 text-blue-900 text-xs font-medium mb-6 text-left flex items-start gap-2.5">
                                <IoInformationCircleOutline size={18} className="text-blue-600 shrink-0 mt-0.5" />
                                <div>
                                    <strong className="font-bold block text-blue-950">Daily Attempt Locked</strong>
                                    <span>Only 1 attempt is allowed per day. Your submission is locked and saved for today.</span>
                                </div>
                            </div>

                            {/* Action Buttons */}
                            <div className="space-y-2.5">
                                <button
                                    onClick={() => {
                                        setShowQuizResultModal(false);
                                        setShowSolutionsBelow(true);
                                        setTimeout(() => {
                                            quizCompletedRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                                        }, 200);
                                    }}
                                    className="w-full py-3.5 px-5 rounded-xl font-extrabold text-sm text-white shadow-lg transition-all active:scale-95 flex items-center justify-center gap-2"
                                    style={{
                                        background: 'linear-gradient(135deg,#10b981,#059669)',
                                        boxShadow: '0 6px 20px rgba(16,185,129,0.35)'
                                    }}
                                >
                                    <IoDocumentTextOutline size={18} />
                                    View Solution
                                </button>
                                <button
                                    onClick={() => {
                                        setShowQuizResultModal(false);
                                        setQuizAnswers(dailyQuizAttempt?.answers || [null, null, null, null, null]);
                                        setCurrentQuizQuestionIndex(0);
                                        setShowQuizModal(true);
                                    }}
                                    className="w-full py-2.5 px-4 rounded-xl font-bold text-xs text-gray-700 bg-gray-100 hover:bg-gray-200 transition-colors flex items-center justify-center gap-1.5"
                                >
                                    <IoSparklesOutline size={14} />
                                    Review in Interactive Mode
                                </button>
                            </div>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>

            {/* Referral System Info Modal */}
            <AnimatePresence>
                {showReferralModal && (
                    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
                        <motion.div
                            initial={{ opacity: 0, y: 50, scale: 0.95 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            exit={{ opacity: 0, y: 50, scale: 0.95 }}
                            className="w-full max-w-lg bg-white border border-gray-200 rounded-3xl shadow-2xl relative overflow-hidden flex flex-col max-h-[90vh]"
                        >
                            {/* Glowing Accent Line top */}
                            <div className="h-1.5 w-full bg-gradient-to-r from-orange-500 via-pink-500 to-indigo-500" />

                            {/* Header */}
                            <div className="px-6 py-5 border-b border-gray-100 flex items-center justify-between bg-gradient-to-b from-orange-50/40 to-transparent">
                                <style>{`
                                    @keyframes modalGradientShift {
                                        0% { background-position: 0% 50%; }
                                        50% { background-position: 100% 50%; }
                                        100% { background-position: 0% 50%; }
                                    }
                                    .animated-coming-soon {
                                        background: linear-gradient(135deg, #F97316, #EC4899, #8B5CF6, #3B82F6);
                                        background-size: 300% 300%;
                                        -webkit-background-clip: text;
                                        -webkit-text-fill-color: transparent;
                                        animation: modalGradientShift 4s ease infinite;
                                        text-shadow: 0 0 10px rgba(236, 72, 153, 0.1);
                                    }
                                `}</style>
                                <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-orange-400 to-pink-500 flex items-center justify-center shadow-lg shadow-orange-500/20 text-white shrink-0">
                                        <IoGiftOutline size={20} className="animate-pulse" />
                                    </div>
                                    <div>
                                        <h3 className="text-gray-900 font-black text-base sm:text-lg flex flex-wrap items-center gap-1.5">
                                            <span>{modalLang === 'hi' ? 'रेफरल सिस्टम' : 'Referral System'}</span>
                                            <span className="animated-coming-soon text-[10px] sm:text-[11px] font-black px-2 py-0.5 rounded-lg border border-orange-500/20 bg-orange-500/5 tracking-wider uppercase shrink-0">
                                                {modalLang === 'hi' ? 'जल्द आ रहा है' : 'Coming Soon'}
                                            </span>
                                        </h3>
                                        <p className="text-[10px] text-pink-600 font-extrabold uppercase tracking-widest mt-0.5">
                                            {modalLang === 'hi' ? 'विशेष छात्र पुरस्कार' : 'Exclusive Student Rewards'}
                                        </p>
                                    </div>
                                </div>
                                <div className="flex items-center gap-3 shrink-0">
                                    {/* Language Selector Dropdown inside Modal */}
                                    <div className="relative">
                                        <select
                                            value={modalLang}
                                            onChange={(e) => setModalLang(e.target.value)}
                                            className="bg-white border border-gray-200 rounded-xl pl-3 pr-8 py-1.5 text-xs font-black text-gray-700 focus:outline-none focus:border-orange-400 cursor-pointer shadow-sm appearance-none"
                                            style={{ minWidth: '95px' }}
                                        >
                                            <option value="en">English</option>
                                            <option value="hi">हिंदी</option>
                                        </select>
                                        <div className="absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none text-orange-500 flex items-center">
                                            <IoLanguageOutline size={13} />
                                        </div>
                                    </div>
                                    
                                    <button
                                        onClick={() => setShowReferralModal(false)}
                                        className="p-1 rounded-xl hover:bg-gray-100 text-gray-400 hover:text-gray-700 transition-colors"
                                    >
                                        <IoCloseOutline size={24} />
                                    </button>
                                </div>
                            </div>

                            {/* Content */}
                            <div className="p-6 overflow-y-auto flex-1 space-y-4">
                                <p className="text-xs text-gray-500 leading-relaxed font-semibold">
                                    {modalLang === 'hi'
                                        ? 'अपना लक्ष्य में जल्द ही एक नया रेफरल और रिवार्ड्स सिस्टम लाया जा रहा है। अपने सहपाठियों को आमंत्रित करके आप दोनों विशेष लाभ पा सकेंगे। यहाँ कुछ मुख्य विशेषताएं दी गई हैं:'
                                        : 'We are bringing a comprehensive Referral & Rewards System to Apna Lakshay soon. Share the platform with your peers and unlock benefits for both of you. Here is a sneak peek:'}
                                </p>

                                {/* Benefit 1: Fee Discount */}
                                <div className="p-4 rounded-2xl border border-orange-100 bg-orange-50/30 flex gap-3.5">
                                    <div className="w-9 h-9 rounded-xl bg-orange-500/10 flex items-center justify-center text-orange-600 shrink-0">
                                        <IoCashOutline size={18} />
                                    </div>
                                    <div>
                                        <h4 className="font-extrabold text-sm text-gray-900">
                                            {modalLang === 'hi' ? 'मासिक फीस में भारी छूट' : 'Monthly Fee Discounts'}
                                        </h4>
                                        <p className="text-xs text-gray-600 mt-1 leading-normal">
                                            {modalLang === 'hi'
                                                ? 'जब आपके रेफरल से कोई छात्र प्रवेश लेगा, तो आपको और उसे एडमिन द्वारा निर्धारित प्रतिशत और महीनों के लिए फीस में छूट मिलेगी।'
                                                : 'When someone joins using your referral, you get a discount on your monthly subscription fee for the duration set by the administrator.'}
                                        </p>
                                    </div>
                                </div>

                                {/* Benefit 2: Coin Economy */}
                                <div className="p-4 rounded-2xl border border-pink-100 bg-pink-50/20 flex gap-3.5">
                                    <div className="w-9 h-9 rounded-xl bg-pink-500/10 flex items-center justify-center text-pink-600 shrink-0">
                                        <IoSparklesOutline size={18} />
                                    </div>
                                    <div>
                                        <h4 className="font-extrabold text-sm text-gray-900">
                                            {modalLang === 'hi' ? 'लक्ष्य कॉइन्स (Lakshay Coins)' : 'Lakshay Study Coins'}
                                        </h4>
                                        <p className="text-xs text-gray-600 mt-1 leading-normal">
                                            {modalLang === 'hi'
                                                ? 'हर सफल रेफरल, दैनिक क्विज़, निरंतर उपस्थिति और अच्छे स्कोर पर लक्ष्य कॉइन्स कमाएं। इन कॉइन्स का उपयोग अपनी फीस छूट या मॉक टेस्ट के लिए करें!'
                                                : 'Earn Lakshay Coins for successful referrals, daily quiz streaks, regular attendance, and mock tests. Redeem them for fee discounts and features.'}
                                        </p>
                                    </div>
                                </div>

                                {/* Benefit 3: AI Credits */}
                                <div className="p-4 rounded-2xl border border-indigo-100 bg-indigo-50/20 flex gap-3.5">
                                    <div className="w-9 h-9 rounded-xl bg-indigo-500/10 flex items-center justify-center text-indigo-600 shrink-0">
                                        <IoFlashOutline size={18} />
                                    </div>
                                    <div>
                                        <h4 className="font-extrabold text-sm text-gray-900">
                                            {modalLang === 'hi' ? 'फ्री AI क्रेडिट्स' : 'Free AI Credits'}
                                        </h4>
                                        <p className="text-xs text-gray-600 mt-1 leading-normal">
                                            {modalLang === 'hi'
                                                ? 'अपने कॉइन्स का उपयोग करके AI स्टडी प्लानर, नोट समराइज़र और डाउट सोल्विंग टूल्स के लिए अतिरिक्त क्रेडिट्स प्राप्त करें।'
                                                : 'Unlock extra credits for our AI Study Suite. Use AI features like personalized study planners, summarizers, and doubt-solving engines.'}
                                        </p>
                                    </div>
                                </div>

                                {/* Coin Transactions Tracker */}
                                <div className="p-4 rounded-2xl border border-slate-100 bg-slate-50/50 flex gap-3.5">
                                    <div className="w-9 h-9 rounded-xl bg-slate-600/10 flex items-center justify-center text-slate-700 shrink-0">
                                        <IoTimerOutline size={18} />
                                    </div>
                                    <div>
                                        <h4 className="font-extrabold text-sm text-gray-900">
                                            {modalLang === 'hi' ? 'रियल-टाइम एक्टिविटी लेजर' : 'Real-time Wallet Ledger'}
                                        </h4>
                                        <p className="text-xs text-gray-600 mt-1 leading-normal">
                                            {modalLang === 'hi'
                                                ? 'अपने रेफरल इतिहास और कॉइन ट्रांजेक्शन को एक पारदर्शी बैंक पासबुक शैली के लेजर में आसानी से ट्रैक करें।'
                                                : 'Track every coin earned or spent in a transparent, passbook-style ledger directly from your dashboard.'}
                                        </p>
                                    </div>
                                </div>
                            </div>

                            {/* Footer */}
                            <div className="px-6 py-4 border-t border-gray-100 bg-gray-50 flex justify-end">
                                <button
                                    onClick={() => setShowReferralModal(false)}
                                    className="px-5 py-2.5 rounded-xl font-extrabold text-sm text-white bg-slate-900 hover:bg-slate-800 transition-colors shadow-lg shadow-slate-900/10"
                                >
                                    {modalLang === 'hi' ? 'ठीक है, समझ गया' : 'Got it!'}
                                </button>
                            </div>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>

            <AnimatePresence>
                {showUpdateModal && activeUpdate && (
                    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
                        <motion.div
                            initial={{ opacity: 0, scale: 0.92, y: 30 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.92, y: 30 }}
                            transition={{ type: 'spring', stiffness: 280, damping: 26 }}
                            className="w-full max-w-md relative overflow-hidden flex flex-col"
                            style={{
                                background: '#ffffff',
                                borderRadius: '20px',
                                boxShadow: '0 24px 64px rgba(0,0,0,0.18), 0 0 0 1px rgba(249,115,22,0.12)',
                                maxHeight: '88vh',
                            }}
                        >
                            {/* Top orange bar */}
                            <div style={{ height: '3px', background: 'linear-gradient(90deg, #f97316, #fb923c, #fdba74)', flexShrink: 0 }} />

                            {/* Header */}
                            <div
                                className="px-5 pt-5 pb-4 flex items-start gap-4"
                                style={{ background: 'linear-gradient(160deg, #fff7ed 0%, #ffffff 100%)', borderBottom: '1px solid #fed7aa' }}
                            >
                                {/* Icon */}
                                <div
                                    className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0"
                                    style={{ background: 'linear-gradient(135deg, #f97316, #ea580c)', boxShadow: '0 4px 14px rgba(249,115,22,0.30)' }}
                                >
                                    <img src="/app-icon-192.png" alt="AL" style={{ width: '28px', height: '28px', borderRadius: '6px', objectFit: 'cover' }} />
                                </div>

                                {/* Title + subtitle */}
                                <div className="flex-1 min-w-0">
                                    <div className="flex items-center gap-2 mb-0.5">
                                        <span
                                            className="text-[9px] font-black uppercase tracking-widest px-2 py-0.5 rounded-md"
                                            style={{ background: 'rgba(249,115,22,0.12)', color: '#c2410c' }}
                                        >
                                            {language === 'hi' ? 'अपडेट' : 'SYSTEM UPDATE'}
                                        </span>
                                    </div>
                                    <h3 className="text-base font-black text-gray-900 leading-tight">
                                        {modalLang === 'hi' ? activeUpdate.titleHi : activeUpdate.titleEn}
                                    </h3>
                                </div>

                                {/* Controls */}
                                <div className="flex items-center gap-2 shrink-0">
                                    {/* Language selector */}
                                    <div className="relative select-none">
                                        <select
                                            value={modalLang}
                                            onChange={(e) => setModalLang(e.target.value)}
                                            className="appearance-none pl-5 pr-2 py-1 rounded-lg text-[9px] font-black outline-none cursor-pointer"
                                            style={{ background: 'rgba(249,115,22,0.08)', color: '#c2410c', border: '1px solid #fed7aa' }}
                                        >
                                            <option value="en">ENG</option>
                                            <option value="hi">हिंदी</option>
                                        </select>
                                        <div className="absolute left-1.5 top-1/2 -translate-y-1/2 pointer-events-none" style={{ color: '#f97316' }}>
                                            <IoLanguageOutline size={10} />
                                        </div>
                                    </div>
                                    <button
                                        onClick={() => setShowUpdateModal(false)}
                                        className="w-7 h-7 rounded-xl flex items-center justify-center transition-colors"
                                        style={{ background: '#f3f4f6', color: '#6b7280' }}
                                    >
                                        <IoCloseOutline size={16} />
                                    </button>
                                </div>
                            </div>

                            {/* Content */}
                            <div className="px-5 py-5 overflow-y-auto flex-1">
                                <div
                                    className="text-sm leading-relaxed"
                                    style={{ color: '#374151', fontWeight: 500, whiteSpace: 'pre-wrap' }}
                                >
                                    {modalLang === 'hi' ? activeUpdate.contentHi : activeUpdate.contentEn}
                                </div>
                            </div>

                            {/* Footer */}
                            <div
                                className="px-5 py-4 flex items-center justify-between"
                                style={{ borderTop: '1px solid #f3f4f6', background: '#fafafa' }}
                            >
                                <span className="text-[10px] font-semibold" style={{ color: '#9ca3af' }}>Apna Lakshay — Official Notice</span>
                                <button
                                    onClick={() => setShowUpdateModal(false)}
                                    className="flex items-center gap-1.5 px-5 py-2 rounded-xl text-sm font-black text-white transition-all active:scale-95 hover:opacity-90"
                                    style={{ background: 'linear-gradient(135deg, #f97316, #ea580c)', boxShadow: '0 3px 12px rgba(249,115,22,0.30)' }}
                                >
                                    {modalLang === 'hi' ? 'ठीक है, समझ गया' : 'Got it!'}
                                </button>
                            </div>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>
        </div>
    );
};

export default StudentDashboard;
