import { PageHeading } from '../../components/portal/StudentWorkspace';
import { StudentLoading } from '../../components/portal/StudentLoading';
import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
    IoSparklesOutline, IoAlertCircleOutline, IoAddOutline, IoCheckmarkCircleOutline, IoTimeOutline,
    IoRefreshOutline,
} from 'react-icons/io5';
import api from '../../utils/api';

const PRIORITY_COLORS = {
    high:   { bg: 'rgba(239,68,68,0.08)',   border: 'rgba(239,68,68,0.2)',   text: '#dc2626',  dot: '#ef4444' },
    medium: { bg: 'rgba(245,158,11,0.08)',  border: 'rgba(245,158,11,0.2)',  text: '#b45309',  dot: '#f59e0b' },
    low:    { bg: 'rgba(16,185,129,0.08)',  border: 'rgba(16,185,129,0.2)',  text: '#059669',  dot: '#10b981' },
};

const AITaskSuggestions = () => {
    const [suggestions, setSuggestions] = useState([]);
    const [motivationTip, setMotivationTip] = useState('');
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [addedTasks, setAddedTasks] = useState({});
    const [addingTask, setAddingTask] = useState({});

    const fetchSuggestions = async () => {
        setLoading(true);
        setError('');
        try {
            const res = await api.post('/student/ai/suggest-tasks', { pendingTasks: [], currentStreak: 0 });
            setSuggestions(res.data.suggestions || []);
            setMotivationTip(res.data.motivationTip || '');
        } catch (e) {
            setError(e.response?.data?.message || 'Failed to load suggestions. Try again.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { fetchSuggestions(); }, []);

    const handleAddTask = async (suggestion, idx) => {
        if (addedTasks[idx]) return;
        setAddingTask(a => ({ ...a, [idx]: true }));
        try {
            await api.post('/student/study/tasks', {
                title: suggestion.title,
                subject: suggestion.subject,
                priority: suggestion.priority,
                estimatedMinutes: suggestion.estimatedMinutes,
                note: `AI suggested task`,
            });
            setAddedTasks(a => ({ ...a, [idx]: true }));
        } catch {
            setAddedTasks(a => ({ ...a, [idx]: true }));
        } finally {
            setAddingTask(a => ({ ...a, [idx]: false }));
        }
    };

    return (
        <div className="al-page al-reading">
            <PageHeading>
                <button aria-label="Refresh" onClick={fetchSuggestions} disabled={loading}
                    className="p-2 rounded-lg transition-all disabled:opacity-50" style={{ color: '#575b67' }}>
                    <IoRefreshOutline size={18} className={loading ? 'animate-spin' : ''} />
                </button>
            </PageHeading>
            <div className="space-y-5">
                {/* Motivation Tip */}
                {motivationTip && !loading && (
                    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
                        className="rounded-2xl px-5 py-4 flex items-start gap-3"
                        style={{ background: '#fff3e8', border: '1.5px solid #ffd1b9' }}>
                        <IoSparklesOutline size={16} className="flex-shrink-0 mt-0.5" style={{ color: '#fb530e' }} />
                        <p className="text-sm font-medium" style={{ color: '#92400E' }}>{motivationTip}</p>
                    </motion.div>
                )}

                {/* Loading */}
                {loading && <StudentLoading inline />}

                {/* Error */}
                {error && !loading && (
                    <div className="flex items-center gap-2 text-sm rounded-xl px-4 py-3" style={{ color: '#dc2626', background: 'rgba(239,68,68,0.06)', border: '1px solid rgba(239,68,68,0.2)' }}>
                        <IoAlertCircleOutline size={16} />{error}
                    </div>
                )}

                {/* Suggestions */}
                {!loading && !error && suggestions.length > 0 && (
                    <div className="space-y-3">
                        <p className="text-xs font-bold uppercase tracking-wider px-1" style={{ color: '#575b67' }}>Suggested for Today</p>
                        {suggestions.map((s, i) => {
                            const pc = PRIORITY_COLORS[s.priority] || PRIORITY_COLORS.medium;
                            const added = addedTasks[i];
                            const adding = addingTask[i];
                            return (
                                <motion.div key={i}
                                    initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.1 }}
                                    className="rounded-2xl overflow-hidden"
                                    style={{ background: '#FFFFFF', border: '1.5px solid #d9dae0', boxShadow: '0 2px 12px rgba(35,43,57,0.06)' }}>
                                    <div className="p-5">
                                        <div className="flex items-start gap-4">
                                            <div className="flex-1 min-w-0">
                                                <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                                                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full uppercase"
                                                        style={{ background: pc.bg, border: `1px solid ${pc.border}`, color: pc.text }}>
                                                        {s.priority} priority
                                                    </span>
                                                    <span className="text-[10px] flex items-center gap-1" style={{ color: '#575b67' }}>
                                                        <IoTimeOutline size={10} />{s.estimatedMinutes} min
                                                    </span>
                                                </div>
                                                <p className="text-sm font-bold" style={{ color: '#11131e' }}>{s.title}</p>
                                                <p className="text-xs mt-0.5" style={{ color: '#575b67' }}>{s.subject}</p>
                                                <p className="text-xs font-medium mt-2" style={{ color: '#c43c06' }}>{s.reason}</p>
                                            </div>
                                            <button
                                                onClick={() => handleAddTask(s, i)}
                                                disabled={added || adding}
                                                className="flex-shrink-0 flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold border transition-all disabled:opacity-70"
                                                style={added
                                                    ? { background: 'rgba(16,185,129,0.08)', borderColor: 'rgba(16,185,129,0.3)', color: '#059669' }
                                                    : { background: '#fff3e8', borderColor: '#ffd1b9', color: '#c43c06' }
                                                }>
                                                {added
                                                    ? <><IoCheckmarkCircleOutline size={13} />Added</>
                                                    : adding
                                                        ? <>Adding...</>
                                                        : <><IoAddOutline size={13} />Add Task</>}
                                            </button>
                                        </div>
                                    </div>
                                </motion.div>
                            );
                        })}
                    </div>
                )}

                {!loading && !error && suggestions.length === 0 && (
                    <div className="flex flex-col items-center justify-center py-24 gap-3">
                        <IoSparklesOutline size={32} style={{ color: '#ffd1b9' }} />
                        <p className="text-sm" style={{ color: '#575b67' }}>No suggestions available right now.</p>
                        <button onClick={fetchSuggestions} className="text-xs font-bold transition-colors" style={{ color: '#fb530e' }}>
                            Try Again
                        </button>
                    </div>
                )}

                {/* Go to Planner */}
                {!loading && suggestions.length > 0 && (
                    <Link to="/student/planner">
                        <div className="rounded-2xl border-dashed border-2 text-center py-4 px-5 cursor-pointer transition-all"
                            style={{ borderColor: '#d9dae0', background: '#FFFFFF' }}
                            onMouseEnter={e => { e.currentTarget.style.borderColor='#ffd1b9'; e.currentTarget.style.background='#fff3e8'; }}
                            onMouseLeave={e => { e.currentTarget.style.borderColor='#d9dae0'; e.currentTarget.style.background='#FFFFFF'; }}>
                            <p className="text-sm font-bold" style={{ color: '#575b67' }}>View Full Study Planner</p>
                        </div>
                    </Link>
                )}
            </div>
        </div>
    );
};

export default AITaskSuggestions;
