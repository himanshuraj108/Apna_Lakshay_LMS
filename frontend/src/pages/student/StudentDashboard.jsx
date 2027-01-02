import { ManualAttendance, AttendanceResultCard, LocationPromptModal } from '../../components/portal/AttendanceDialogs';
import { FeeReminder, OccupyDesk, HolidayNotice, HolidayList, Challenge, ChooseLanguage, BulletinDialog } from '../../components/portal/DashboardDialogs';
import { Notice, useStudentPrompt } from '../../components/portal/StudentDialog';
import '../../components/portal/workspace.css';
import { Tabs, Panel, Empty, Badge } from '../../components/portal/WorkspaceUI';
import { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { StudentStartup, StudentLoading } from '../../components/portal/StudentLoading';
import IDCard from '../../components/dashboard/IDCard';
import { membership, studentForIDCard } from '../../components/portal/studentIdentity';
import api from '../../utils/api';
import {
    IoCalendarOutline, IoBookOutline, IoNotificationsOutline, IoPersonOutline, IoIdCardOutline,
    IoChatbubblesOutline, IoHelpCircleOutline, IoNewspaper, IoFlashOutline, IoSparklesOutline, IoGiftOutline,
    IoAlertCircleOutline, IoTimeOutline, IoDocumentTextOutline, IoInformationCircleOutline, IoGridOutline,
    IoTrophyOutline, IoPlayCircleOutline,
} from 'react-icons/io5';
import AttendanceScanner from '../../components/student/AttendanceScanner';
import HelpSupportModal from '../../components/student/HelpSupportModal';
import RequestHistoryModal from '../../components/student/RequestHistoryModal';
import RequestFeedbackModal from '../../components/student/RequestFeedbackModal';
import LmsGuideSection from '../../components/student/LmsGuideSection';
import NewspaperModal from '../../components/student/NewspaperModal';
import MembershipStatus from '../../components/student/MembershipStatus';
import { studentStatus } from '../../components/portal/studentStatus';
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

/* ══════════════════════════════════════════════════════════════════════
   MODULE-LEVEL CACHE  (survives navigate-away / back, clears on refresh)
   ══════════════════════════════════════════════════════════════════════ */
const CACHE_TTL = 3 * 60 * 1000; // 3 minutes in ms
const _cache = {};
const bustCache = (...keys) => { keys.forEach(k => { delete _cache[k]; }); };

const StudentDashboard = () => {
    const { ask, notify } = useStudentPrompt();
    const { logout, user, updateUser } = useAuth();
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
    const isActive = user?.isActive && dashboardData?.isActive !== false;
    const [seenAllocation, setSeenAllocation] = useState(() => sessionStorage.getItem('seenAllocation') === (user.id || user._id));
    const { isWaiting, isWalkin, flexShift } = membership(user, dashboardData);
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
                    isTentative: !!h.isTentative,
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
        if (!await ask('Release your desk?', 'Your desk will be available to others. You can choose another free desk later.', 'Release desk')) return;
        setReleasingFlexDesk(true);
        try {
            await api.delete('/walkin/occupy');
            playSuccessBeep();
            await fetchDashboardData(true);
        } catch (err) {
            notify(err?.response?.data?.message || 'Failed to release desk');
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


    const submitQuiz = async () => {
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
                        setShowSolutionsBelow(true);
                        return;
                    }
                } catch (_) {}
            }
            setQuizError(e.response?.data?.message || 'Submission failed. Please try again.');
        } finally {
            setQuizSubmitting(false);
        }
    };

    if (loading) return <StudentStartup />;
    const status = studentStatus(user, dashboardData);
    if (!isActive) return <MembershipStatus status={status === 'review' ? 'review' : 'inactive'} />;

    // Show the initial allocation page once per sign-in. Study links stay accessible.
    const pending = user.role === 'student' && dashboardData?.seat === null && status === 'pending';
    if (pending && view === 'overview' && !seenAllocation) {
        return <MembershipStatus status="pending" onContinue={() => setSeenAllocation(true)} />;
    }

    // ── Dynamic section visibility ──────────────────────────────────────────────
    const visibleAiCards = (() => {
        if (!showAITools) return [];
        // IDs must match backend DEFAULT_AI_STUDY_SUITE exactly
        const BASE_AI = [
            { id: 'ai-study-plan', label: 'Study Plan',       desc: 'AI weekly schedule',  accentColor: '#6366f1', icon: IoBookOutline,         link: '/student/ai/study-planner'        },
            { id: 'ai-test',       label: 'Test Analyzer',    desc: 'Weak area insights',  accentColor: '#c43c06', icon: IoSparklesOutline,     link: '/student/ai/test-analyzer'        },
            { id: 'ai-notes',      label: 'Note Summarizer',  desc: 'Paste and summarize', accentColor: '#7c3aed', icon: IoDocumentTextOutline, link: '/student/ai/note-summarizer'      },
            { id: 'ai-ca-quiz',    label: 'News Quiz',        desc: 'Quiz from articles',  accentColor: '#0ea5e9', icon: IoGridOutline,         link: '/student/ai/current-affairs-quiz' },
            { id: 'ai-tasks',      label: 'Task Suggestions', desc: 'Smart daily tasks',   accentColor: '#fb530e', icon: IoFlashOutline,        link: '/student/ai/task-suggestions'     },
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
            { id: 'discussion',     icon: IoChatbubblesOutline, label: 'Discussion',     accentColor: '#fb530e', link: '/student/chat' },
            { id: 'newspaper',      icon: IoNewspaper,          label: 'Newspaper',      accentColor: '#8b5cf6', action: () => setShowNewspaper(true) },
            { id: 'current-affairs',icon: IoGridOutline,        label: 'Current Affairs',accentColor: '#38bdf8', link: '/student/current-affairs', live: true },
            { id: 'exam-alerts',    icon: IoAlertCircleOutline, label: 'Exam Alerts',    accentColor: '#fb530e', link: '/student/exam-alerts', live: true },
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
            {showIDCard && <IDCard student={studentForIDCard(user, dashboardData)} onClose={() => setShowIDCard(false)} />}
            {showNewspaper && <NewspaperModal onClose={() => setShowNewspaper(false)} />}
            {showPinModal && <ManualAttendance pinEnabled={pinEnabled} locked={attendanceTimeCheck.locked && attendanceTimeCheck.windowText}
                value={pinValue} setValue={v => { setPinValue(v); setPinError(''); }} error={pinError}
                busy={pinEnabled ? pinLoading : directMarkLoading} submit={pinEnabled ? handlePinAttendance : handleDirectMark}
                onClose={() => { setShowPinModal(false); setPinValue(''); setPinError(''); }} />}
            {showFeeReminder && dashboardData?.feeReminder && !showHolidayGateModal &&
                <FeeReminder reminder={dashboardData.feeReminder} pay={dashboardData.onlinePaymentEnabled} close={() => setShowFeeReminder(false)} />}
            {attendanceResult && <AttendanceResultCard result={attendanceResult} onClose={handleDismissAttendanceResult} />}
            {showOccupyModal && <OccupyDesk shift={flexShift?.startTime && flexShift?.endTime && fmt12h(flexShift.startTime) + ' – ' + fmt12h(flexShift.endTime)}
                seats={availFlexSeats} error={occupyError} loading={occupyLoading} busy={occupyingDeskId}
                occupy={handleOccupyDesk} close={() => setShowOccupyModal(false)} />}
            {showHolidayGateModal && <HolidayNotice groups={groupedHolidaysToDisplay} time={fmt12h} percentage={dashboardData?.attendance?.percentage}
                acknowledge={handleAcknowledgeHolidays} later={handleRemindLaterHolidays} />}
            {showUpcomingHolidayListModal && isHolidayListVisibleOnDashboard && <HolidayList year={activeSelectedHolidayYear}
                setYear={setSelectedStudentHolidayYear} years={availableStudentHolidayYears} filter={studentHolidayFilter}
                setFilter={setStudentHolidayFilter} items={displayedYearHolidays} today={todayISTStr} time={fmt12h}
                counts={[selectedYearAllHolidays.length, selectedYearUpcomingHolidays.length, selectedYearPastHolidays.length]}
                close={() => setShowUpcomingHolidayListModal(false)} />}
            <HelpSupportModal isOpen={showSupportModal} onClose={() => setShowSupportModal(false)} />
            {view === 'support' && pendingFeedback && actions.support && !showHolidayGateModal && !showFeeReminder && (
                <RequestFeedbackModal request={pendingFeedback} onClose={() => { setPendingFeedback(null); bustCache('feedback'); }} />
            )}
            <RequestHistoryModal isOpen={showHistoryModal} onClose={() => setShowHistoryModal(false)} />
            {showLocationPrompt && (
                <LocationPromptModal onClose={() => setShowLocationPrompt(false)}
                    onEnable={handleEnableLocation} enabling={enablingLocation} />
            )}
            {showScanner && <AttendanceScanner onScanSuccess={handleQrScan} onClose={() => setShowScanner(false)} />}
            {scanMessage && <Notice error onClose={() => setScanMessage(null)}>{scanMessage.text}</Notice>}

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
                            pending={pending} attendance={{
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
                    <section className="ws-dashboard ws-stack">
                        <h1>Leaderboard</h1>
                        <Panel className="ws-ranking">
                            <Tabs label="Sort leaderboard" value={leaderboardSortBy} onChange={setLeaderboardSortBy}
                                items={[['xp', 'XP'], ['streak', 'Streak'], ['focus', 'Focus time']]} />
                            {leaderboardLoading ? (
                                <StudentLoading inline variant="list" />
                            ) : leaderboard.length === 0 ? (
                                <Empty icon={IoTrophyOutline} title="No students on the board yet" />
                            ) : (
                                <table className="ws-table">
                                    <thead>
                                        <tr><th>Rank</th><th>Student</th><th>Level</th>
                                            <th>{{ xp: 'Total XP', streak: 'Streak', focus: 'Focus time' }[leaderboardSortBy]}</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {leaderboard.map(item => {
                                            const isMe = item.userId === user?.id;
                                            return (
                                                <tr key={item.userId} className={isMe ? 'ws-me' : ''}>
                                                    <td><strong>#{item.rank}</strong></td>
                                                    <td><strong>{item.name}</strong> {isMe && <Badge>You</Badge>}
                                                        <span className="ws-caption">{item.studentId}
                                                            <span className="ws-mobile-level"> · Lv {item.level || 1}</span>
                                                        </span>
                                                    </td>
                                                    <td>{item.level || 1}</td>
                                                    <td><strong>{leaderboardSortBy === 'xp' ? `${item.value || 0} XP` :
                                                        leaderboardSortBy === 'streak' ? `${item.value || 0}d` :
                                                            `${((item.value || 0) / 60).toFixed(1)}h`}</strong></td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            )}
                        </Panel>
                    </section>
                )}
                {view === 'support' && <>
                    <section className="ws-dashboard ws-stack">
                        <h1>Help &amp; support</h1>
                        <div className="ws-layout">
                            <LmsGuideSection />
                            <aside className="ws-stack">
                                {actions.support && (
                                    <Panel title="Support requests">
                                        <div className="ws-pad ws-stack">
                                            <p className="ws-muted">Report issues with your seat, Wi-Fi or library facilities.</p>
                                            <button className="ws-btn ws-primary" onClick={actions.support.action}>
                                                <IoHelpCircleOutline />Contact support
                                            </button>
                                            <button className="ws-btn" onClick={() => setShowHistoryModal(true)}>
                                                <IoTimeOutline />Request history
                                            </button>
                                        </div>
                                    </Panel>
                                )}
                                <Panel title="Library contacts" className="ws-links">
                                    <Link to="/contact"><IoPersonOutline />Contact admin</Link>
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
                                </Panel>
                            </aside>
                        </div>
                    </section>
                    <Footer compact />
                </>}
            </PortalShell>
            {showQuizLangModal && <ChooseLanguage close={() => setShowQuizLangModal(false)} start={lang => {
                handleSetQuizLang(lang);
                setShowQuizLangModal(false);
                setQuizAnswers(Array(dailyQuiz?.questions?.length || 5).fill(null));
                setCurrentQuizQuestionIndex(0);
                setQuizError('');
                setShowQuizModal(true);
            }} />}
            {showQuizModal && dailyQuiz && <Challenge quiz={dailyQuiz} attempt={dailyQuizAttempt} review={dailyQuizAttempted}
                index={currentQuizQuestionIndex} go={setCurrentQuizQuestionIndex} answers={quizAnswers} select={i => {
                    setQuizAnswers(answers => answers.map((answer, index) => index === currentQuizQuestionIndex ? i : answer));
                    setQuizError('');
                }} close={() => setShowQuizModal(false)} lang={quizLang} language={handleSetQuizLang}
                exam={EXAM_TARGET_NAMES[user?.examTarget] || 'General Aptitude'} error={quizError} busy={quizSubmitting} submit={submitQuiz} />}
            {showReferralModal && <BulletinDialog lang={modalLang} language={setModalLang} close={() => setShowReferralModal(false)} />}
            {showUpdateModal && activeUpdate && <BulletinDialog update={activeUpdate} lang={modalLang} language={setModalLang}
                close={() => setShowUpdateModal(false)} />}
        </div>
    );
};

export default StudentDashboard;
