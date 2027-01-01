import { StudentLoading } from '../../components/portal/StudentLoading';
import { PageHeading } from '../../components/portal/StudentWorkspace';
import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
    IoCalendarOutline, IoSparklesOutline, IoChevronDownOutline, IoCheckmarkCircleOutline, IoAlertCircleOutline,
    IoTimeOutline, IoBulbOutline,
} from 'react-icons/io5';
import api from '../../utils/api';
import { useAuth } from '../../context/AuthContext';

const EXAM_OPTIONS = [
    'Class 6', 'Class 7', 'Class 8', 'Class 9', 'Class 10', 'Class 11', 'Class 12',
    'SSC CGL', 'SSC CHSL', 'SSC GD', 'SSC MTS', 'SSC CPO',
    'UPSC CSE', 'UPSC CDS', 'IBPS PO', 'IBPS Clerk',
    'SBI PO', 'SBI Clerk', 'RRB NTPC', 'RRB Group D',
    'JEE Main', 'NEET UG',
    'BPSC CCE Prelims (BPSE)'
];

const SUBJECTS = [
    'Maths', 'Reasoning', 'English', 'GK / Current Affairs',
    'Science', 'History', 'Polity', 'Geography', 'Economy'
];

const PRIORITY_COLORS = {
    high: { bg: 'rgba(239,68,68,0.08)', border: 'rgba(239,68,68,0.2)', text: '#dc2626' },
    medium: { bg: 'rgba(245,158,11,0.08)', border: 'rgba(245,158,11,0.2)', text: '#b45309' },
    low: { bg: 'rgba(16,185,129,0.08)', border: 'rgba(16,185,129,0.2)', text: '#059669' },
};

const formatDaysLeft = (days) => {
    if (!days || days <= 0) return '0 days';
    const years = Math.floor(days / 365);
    const months = Math.floor((days % 365) / 30);
    const remainingDays = (days % 365) % 30;

    const parts = [];
    if (years > 0) parts.push(`${years} year${years > 1 ? 's' : ''}`);
    if (months > 0) parts.push(`${months} month${months > 1 ? 's' : ''}`);
    if (remainingDays > 0 && years === 0) parts.push(`${remainingDays} day${remainingDays > 1 ? 's' : ''}`);

    return parts.length > 0 ? `${parts.join(', ')} remaining` : `${days} days remaining`;
};

const AIStudyPlanner = () => {
    const { user } = useAuth();
    const [step, setStep] = useState('form'); // form | loading | result
    const [form, setForm] = useState({
        examTarget: user?.examTarget?.replace(/_/g, ' ').toUpperCase() || '',
        examDate: '',
        studyHoursPerDay: 6,
        weakSubjects: [],
    });
    const [plan, setPlan] = useState(null);
    const [error, setError] = useState('');
    const [activeWeek, setActiveWeek] = useState(0);
    const [customExam, setCustomExam] = useState('');
    const [history, setHistory] = useState([]);
    const [historyLoading, setHistoryLoading] = useState(false);

    const fetchHistory = async () => {
        try {
            setHistoryLoading(true);
            const res = await api.get('/student/ai/history?toolName=Study Planner');
            setHistory(res.data.history || []);
        } catch (e) {
            console.error('Failed to fetch history:', e);
        } finally {
            setHistoryLoading(false);
        }
    };

    useEffect(() => {
        fetchHistory();
    }, []);

    const toggleSubject = (sub) => {
        setForm(f => ({
            ...f,
            weakSubjects: f.weakSubjects.includes(sub)
                ? f.weakSubjects.filter(s => s !== sub)
                : [...f.weakSubjects, sub]
        }));
    };

    const handleGenerate = async () => {
        const finalExam = form.examTarget === 'Other' ? customExam.trim() : form.examTarget;
        if (!finalExam || !form.examDate) {
            setError('Please select an exam and exam date.');
            return;
        }
        setError('');
        setStep('loading');
        try {
            const res = await api.post('/student/ai/generate-study-plan', {
                examTarget: finalExam,
                examDate: form.examDate,
                studyHoursPerDay: form.studyHoursPerDay,
                weakSubjects: form.weakSubjects,
            });
            setPlan(res.data.plan);
            setStep('result');
            fetchHistory();
        } catch (e) {
            setError(e.response?.data?.message || 'Failed to generate plan. Please try again.');
            setStep('form');
        }
    };

    return (
        <div className="al-page al-reading">
            <PageHeading>
                {step === 'result' && (
                    <button onClick={() => { setStep('form'); setPlan(null); }}
                        className="text-xs font-bold px-3 py-1.5 rounded-xl transition-all"
                        style={{
                            background: '#FFFFFF',
                            border: '1.5px solid #d9dae0',
                            color: '#232b39',
                        }}>
                        New Plan
                    </button>
                )}
            </PageHeading>
            <div className="space-y-5">
                <AnimatePresence mode="wait">

                    {/* FORM */}
                    {step === 'form' && (
                        <motion.div key="form" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -16 }}
                            className="space-y-5">
                            <div className="rounded-2xl overflow-hidden" style={{
                                background: '#FFFFFF',
                                border: '1.5px solid #d9dae0',
                                boxShadow: '0 4px 20px rgba(35,43,57,0.07)',
                            }}>
                                <div className="px-5 py-4" style={{
                                    borderBottom: '1.5px solid #d9dae0',
                                    background: '#f8f8f9',
                                }}>
                                    <p className="text-sm font-bold" style={{ color: '#11131e' }}>Configure Your Plan</p>
                                    <p className="text-xs mt-0.5" style={{ color: '#575b67' }}>AI will create a personalized week-wise study schedule</p>
                                </div>
                                <div className="p-5 space-y-5">
                                    <div>
                                        <label className="block text-xs font-bold uppercase tracking-wider mb-2" style={{ color: '#575b67' }}>Target Exam</label>
                                        <div className="relative">
                                            <select value={form.examTarget} onChange={e => setForm(f => ({ ...f, examTarget: e.target.value }))}
                                                className="w-full appearance-none rounded-xl px-4 py-3 text-sm font-semibold transition-all focus:outline-none"
                                                style={{
                                                    background: '#f8f8f9',
                                                    border: '1.5px solid #d9dae0',
                                                    color: '#11131e',
                                                }}
                                                onFocus={e => { e.target.style.borderColor = '#fb530e'; e.target.style.boxShadow = '0 0 0 3px rgba(251,83,14,0.12)'; }}
                                                onBlur={e => { e.target.style.borderColor = '#d9dae0'; e.target.style.boxShadow = 'none'; }}>
                                                <option value="">Select exam...</option>
                                                {EXAM_OPTIONS.map(e => <option key={e} value={e}>{e}</option>)}
                                                <option value="Other">Other (Type custom exam...)</option>
                                            </select>
                                            <IoChevronDownOutline size={14} className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" style={{ color: '#575b67' }} />
                                        </div>
                                        {form.examTarget === 'Other' && (
                                            <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} className="mt-3">
                                                <label className="block text-xs font-bold uppercase tracking-wider mb-2" style={{ color: '#575b67' }}>Custom Target Exam</label>
                                                <input type="text" value={customExam}
                                                    onChange={e => setCustomExam(e.target.value)}
                                                    placeholder="e.g. UPSC NDA, GATE, CAT..."
                                                    className="w-full rounded-xl px-4 py-3 text-sm font-semibold transition-all focus:outline-none"
                                                    style={{
                                                        background: '#f8f8f9',
                                                        border: '1.5px solid #d9dae0',
                                                        color: '#11131e',
                                                    }}
                                                    onFocus={e => { e.target.style.borderColor = '#fb530e'; e.target.style.boxShadow = '0 0 0 3px rgba(251,83,14,0.12)'; }}
                                                    onBlur={e => { e.target.style.borderColor = '#d9dae0'; e.target.style.boxShadow = 'none'; }} />
                                            </motion.div>
                                        )}
                                    </div>

                                    {/* Exam Date */}
                                    <div>
                                        <label className="block text-xs font-bold uppercase tracking-wider mb-2" style={{ color: '#575b67' }}>Exam Date</label>
                                        <div className="relative">
                                            <input type="date" value={form.examDate}
                                                min={new Date().toISOString().split('T')[0]}
                                                onChange={e => setForm(f => ({ ...f, examDate: e.target.value }))}
                                                className="w-full rounded-xl px-4 py-3 text-sm font-semibold transition-all focus:outline-none"
                                                style={{
                                                    background: '#f8f8f9',
                                                    border: '1.5px solid #d9dae0',
                                                    color: '#11131e',
                                                }}
                                                onFocus={e => { e.target.style.borderColor = '#fb530e'; e.target.style.boxShadow = '0 0 0 3px rgba(251,83,14,0.12)'; }}
                                                onBlur={e => { e.target.style.borderColor = '#d9dae0'; e.target.style.boxShadow = 'none'; }} />
                                            <IoCalendarOutline size={14} className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" style={{ color: '#575b67' }} />
                                        </div>
                                    </div>

                                    {/* Study Hours */}
                                    <div>
                                        <label className="block text-xs font-bold uppercase tracking-wider mb-2" style={{ color: '#575b67' }}>
                                            Study Hours Per Day — <span style={{ color: '#c43c06' }}>{form.studyHoursPerDay} hrs</span>
                                        </label>
                                        <input type="range" min={2} max={12} step={1}
                                            value={form.studyHoursPerDay}
                                            onChange={e => setForm(f => ({ ...f, studyHoursPerDay: parseInt(e.target.value) }))}
                                            className="w-full accent-orange-500" />
                                        <div className="flex justify-between text-[10px] mt-1" style={{ color: '#575b67' }}>
                                            <span>2 hrs</span><span>12 hrs</span>
                                        </div>
                                    </div>

                                    {/* Weak Subjects */}
                                    <div>
                                        <label className="block text-xs font-bold uppercase tracking-wider mb-2" style={{ color: '#575b67' }}>Weak Subjects (optional)</label>
                                        <div className="flex flex-wrap gap-2">
                                            {SUBJECTS.map(sub => (
                                                <button key={sub} onClick={() => toggleSubject(sub)}
                                                    className="px-3 py-1.5 rounded-full text-xs font-bold border transition-all"
                                                    style={{
                                                        background: form.weakSubjects.includes(sub) ? 'rgba(251,83,14,0.1)' : 'transparent',
                                                        borderColor: form.weakSubjects.includes(sub) ? 'rgba(251,83,14,0.4)' : '#d9dae0',
                                                        color: form.weakSubjects.includes(sub) ? '#fb530e' : '#575b67',
                                                    }}>
                                                    {sub}
                                                </button>
                                            ))}
                                        </div>
                                    </div>

                                    {error && (
                                        <div className="flex items-center gap-2 text-sm text-red-600 bg-red-50 border border-red-200 rounded-xl px-4 py-3">
                                            <IoAlertCircleOutline size={16} className="flex-shrink-0" />
                                            {error}
                                        </div>
                                    )}

                                    <button onClick={handleGenerate}
                                        className="w-full py-3.5 rounded-xl font-extrabold text-white text-sm transition-all hover:opacity-90 active:scale-[0.98]"
                                        style={{ background: '#e74607' }}>
                                        Generate Study Plan with AI
                                    </button>
                                </div>
                            </div>

                            {/* Recent History Card */}
                            {historyLoading && <StudentLoading inline variant="compact" message="Loading history…" />}
                            {!historyLoading && history.length > 0 && (
                                <div className="rounded-2xl overflow-hidden mt-6" style={{
                                    background: '#FFFFFF',
                                    border: '1.5px solid #d9dae0',
                                    boxShadow: '0 4px 20px rgba(35,43,57,0.07)',
                                }}>
                                    <div className="px-5 py-4 flex justify-between items-center" style={{
                                        borderBottom: '1.5px solid #d9dae0',
                                        background: '#f8f8f9',
                                    }}>
                                        <div>
                                            <p className="text-sm font-bold flex items-center gap-2" style={{ color: '#11131e' }}>
                                                <IoTimeOutline style={{ color: '#fb530e' }} />
                                                Recent Study Plans
                                            </p>
                                            <p className="text-xs mt-0.5" style={{ color: '#575b67' }}>Click any past plan to restore and view it instantly</p>
                                        </div>
                                    </div>
                                    <div className="max-h-60 overflow-y-auto">
                                        {history.map((item, idx) => (
                                            <button
                                                key={item._id || idx}
                                                type="button"
                                                onClick={() => {
                                                    setPlan(item.payload);
                                                    setStep('result');
                                                }}
                                                className="w-full text-left px-5 py-3.5 transition-colors flex justify-between items-center group"
                                                style={{ borderBottom: '1px solid #eceef2' }}
                                                onMouseEnter={e => e.currentTarget.style.background = 'rgba(251,83,14,0.04)'}
                                                onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                                            >
                                                <div className="pr-4 min-w-0 flex-1">
                                                    <p className="text-xs font-bold truncate" style={{ color: '#11131e' }}>
                                                        {item.payload?.summary || item.details || 'Study Plan'}
                                                    </p>
                                                    <p className="text-[10px] font-medium mt-1 truncate" style={{ color: '#575b67' }}>
                                                        {new Date(item.createdAt).toLocaleString()}
                                                    </p>
                                                </div>
                                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-lg shrink-0" style={{
                                                    background: 'rgba(251,83,14,0.08)',
                                                    border: '1px solid #ffd1b9',
                                                    color: '#c43c06',
                                                }}>
                                                    Restore
                                                </span>
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </motion.div>
                    )}

                    {/* LOADING */}
                    {step === 'loading' && (
                        <motion.div key="loading" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="al-card p-6">
                            <p className="text-lg font-bold mb-5">Building your study plan…</p>
                            <StudentLoading inline variant="form" message="Building your study plan…" />
                        </motion.div>
                    )}

                    {/* RESULT */}
                    {step === 'result' && plan && (
                        <motion.div key="result" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}
                            className="space-y-4">
                            {/* Summary Card */}
                            <div className="rounded-2xl overflow-hidden" style={{
                                background: '#FFFFFF',
                                border: '1.5px solid #d9dae0',
                                boxShadow: '0 4px 20px rgba(35,43,57,0.07)',
                            }}>
                                <div className="px-5 py-4 flex items-center gap-3" style={{ background: 'rgba(251,83,14,0.04)' }}>
                                    <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{
                                        background: 'rgba(251,83,14,0.1)',
                                        border: '1px solid rgba(251,83,14,0.2)',
                                    }}>
                                        <IoSparklesOutline size={18} style={{ color: '#fb530e' }} />
                                    </div>
                                    <div>
                                        <p className="text-sm font-bold" style={{ color: '#11131e' }}>{plan.summary}</p>
                                        <p className="text-xs mt-0.5" style={{ color: '#575b67' }}>{formatDaysLeft(plan.daysLeft)} ({plan.daysLeft} days)</p>
                                    </div>
                                </div>
                            </div>

                            {/* Long-Term Roadmap */}
                            {plan.roadmap && plan.roadmap.length > 0 && (
                                <div className="rounded-2xl overflow-hidden" style={{
                                    background: '#FFFFFF',
                                    border: '1.5px solid #d9dae0',
                                    boxShadow: '0 4px 20px rgba(35,43,57,0.07)',
                                }}>
                                    <div className="px-5 py-4" style={{
                                        borderBottom: '1.5px solid #d9dae0',
                                        background: '#f8f8f9',
                                    }}>
                                        <p className="text-sm font-bold flex items-center gap-2" style={{ color: '#11131e' }}>
                                            <IoCalendarOutline style={{ color: '#fb530e' }} />
                                            Long-Term Preparation Roadmap
                                        </p>
                                        <p className="text-xs mt-0.5" style={{ color: '#575b67' }}>Your study timeline divided into targeted phases</p>
                                    </div>
                                    <div className="p-5 space-y-4">
                                        {plan.roadmap.map((phase, idx) => (
                                            <div key={idx} className="flex gap-4 relative">
                                                {idx < plan.roadmap.length - 1 && (
                                                    <div className="absolute left-[15px] top-8 bottom-[-16px] w-[2px]" style={{ backgroundColor: '#d9dae0' }}></div>
                                                )}
                                                <div className="w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs shrink-0 z-10 transition-all"
                                                    style={phase.status === 'active'
                                                        ? { background: '#e74607', color: '#FFFFFF', boxShadow: '0 4px 10px rgba(251,83,14,0.35)' }
                                                        : { background: '#f1f2f5', color: '#575b67' }
                                                    }>
                                                    {phase.phase || (idx + 1)}
                                                </div>
                                                <div className="flex-1 min-w-0 pb-2">
                                                    <div className="flex justify-between items-start flex-wrap gap-1">
                                                        <p className="text-sm font-bold" style={{ color: phase.status === 'active' ? '#c43c06' : '#11131e' }}>{phase.title}</p>
                                                        <span className="text-[10px] font-black px-2 py-0.5 rounded-lg border shrink-0" style={{
                                                            color: '#575b67',
                                                            background: '#f1f2f5',
                                                            borderColor: '#d9dae0',
                                                        }}>{phase.duration}</span>
                                                    </div>
                                                    <p className="text-xs mt-1 leading-relaxed" style={{ color: '#575b67' }}>{phase.focus}</p>
                                                    {phase.status === 'active' && (
                                                        <span className="inline-block text-[9px] font-bold px-2 py-0.5 rounded-md mt-2" style={{
                                                            color: '#c43c06',
                                                            background: 'rgba(251,83,14,0.08)',
                                                            border: '1px solid #ffd1b9',
                                                        }}>Active Phase (Detailed Daily Schedule below)</span>
                                                    )}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {/* Week Tabs */}
                            <div className="flex gap-2 overflow-x-auto pb-1" style={{ scrollbarWidth: 'none' }}>
                                {plan.weeklyPlans?.map((w, i) => (
                                    <button key={i} onClick={() => setActiveWeek(i)}
                                        className="flex-shrink-0 px-4 py-2 rounded-xl text-xs font-bold border transition-all"
                                        style={{
                                            background: '#FFFFFF',
                                            borderColor: activeWeek === i ? '#ffd1b9' : '#d9dae0',
                                            color: activeWeek === i ? '#c43c06' : '#575b67',
                                            boxShadow: activeWeek === i ? '0 2px 8px rgba(251,83,14,0.10)' : 'none',
                                        }}>
                                        Week {w.week}
                                    </button>
                                ))}
                            </div>

                            {/* Week Plan */}
                            {plan.weeklyPlans?.[activeWeek] && (
                                <div className="rounded-2xl overflow-hidden" style={{
                                    background: '#FFFFFF',
                                    border: '1.5px solid #d9dae0',
                                    boxShadow: '0 4px 20px rgba(35,43,57,0.07)',
                                }}>
                                    <div className="px-5 py-3" style={{
                                        borderBottom: '1.5px solid #d9dae0',
                                        background: '#f8f8f9',
                                    }}>
                                        <p className="text-sm font-bold" style={{ color: '#11131e' }}>Week {plan.weeklyPlans[activeWeek].week}: {plan.weeklyPlans[activeWeek].focus}</p>
                                    </div>
                                    <div>
                                        {plan.weeklyPlans[activeWeek].days?.map((day, i) => {
                                            const pc = PRIORITY_COLORS[day.priority] || PRIORITY_COLORS.medium;
                                            return (
                                                <div key={i} className="px-5 py-3.5 flex items-center gap-4" style={{
                                                    borderBottom: i < plan.weeklyPlans[activeWeek].days.length - 1 ? '1px solid #eceef2' : 'none',
                                                }}>
                                                    <div className="w-20 flex-shrink-0">
                                                        <p className="text-xs font-black" style={{ color: '#11131e' }}>{day.day}</p>
                                                    </div>
                                                    <div className="flex-1 min-w-0">
                                                        <p className="text-sm font-bold truncate" style={{ color: '#11131e' }}>{day.subject}</p>
                                                        <p className="text-[11px] truncate mt-0.5" style={{ color: '#575b67' }}>{day.topics}</p>
                                                    </div>
                                                    <div className="flex items-center gap-2 flex-shrink-0">
                                                        <span className="flex items-center gap-1 text-[10px] font-bold" style={{ color: '#575b67' }}>
                                                            <IoTimeOutline size={11} />{day.hours}h
                                                        </span>
                                                        <span className="text-[9px] font-black px-1.5 py-0.5 rounded-full uppercase"
                                                            style={{ background: pc.bg, border: `1px solid ${pc.border}`, color: pc.text }}>
                                                            {day.priority}
                                                        </span>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            )}

                            {/* Tips */}
                            {plan.tips?.length > 0 && (
                                <div className="rounded-2xl overflow-hidden" style={{
                                    background: '#FFFFFF',
                                    border: '1.5px solid #d9dae0',
                                    boxShadow: '0 4px 20px rgba(35,43,57,0.07)',
                                }}>
                                    <div className="px-5 py-3 flex items-center gap-2" style={{
                                        borderBottom: '1.5px solid #d9dae0',
                                        background: '#f8f8f9',
                                    }}>
                                        <IoBulbOutline size={14} className="text-amber-500" />
                                        <p className="text-sm font-bold" style={{ color: '#11131e' }}>AI Tips</p>
                                    </div>
                                    <div className="p-5 space-y-2">
                                        {plan.tips.map((tip, i) => (
                                            <div key={i} className="flex items-start gap-2 text-sm" style={{ color: '#11131e' }}>
                                                <IoCheckmarkCircleOutline size={16} className="flex-shrink-0 mt-0.5" style={{ color: '#fb530e' }} />
                                                <span>{tip}</span>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </motion.div>
                    )}
                </AnimatePresence>
            </div>
        </div>
    );
};

export default AIStudyPlanner;
