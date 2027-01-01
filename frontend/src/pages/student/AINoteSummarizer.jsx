import { StudentLoading } from '../../components/portal/StudentLoading';
import { PageHeading } from '../../components/portal/StudentWorkspace';
import { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
    IoAlertCircleOutline, IoCheckmarkCircleOutline, IoCopyOutline, IoChevronDownOutline, IoBulbOutline,
    IoHelpCircleOutline, IoTimeOutline,
} from 'react-icons/io5';
import api from '../../utils/api';

const SUBJECTS = [
    'general', 'history', 'polity', 'economy', 'geography',
    'science', 'maths', 'english', 'current affairs', 'other'
];

const AINoteSummarizer = () => {
    const [text, setText] = useState('');
    const [subject, setSubject] = useState('general');
    const [customSubject, setCustomSubject] = useState('');
    const [step, setStep] = useState('form');
    const [result, setResult] = useState(null);
    const [error, setError] = useState('');
    const [copiedIndex, setCopiedIndex] = useState(null);
    const [quizAnswers, setQuizAnswers] = useState({});
    const [quizRevealed, setQuizRevealed] = useState({});
    const [history, setHistory] = useState([]);
    const [historyLoading, setHistoryLoading] = useState(false);
    const textareaRef = useRef(null);

    const fetchHistory = async () => {
        try {
            setHistoryLoading(true);
            const res = await api.get('/student/ai/history?toolName=Notes Summarizer');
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

    const handleSummarize = async () => {
        const finalSubject = subject === 'other' ? customSubject.trim() : subject;
        if (subject === 'other' && !finalSubject) {
            setError('Please enter a custom subject name.');
            return;
        }
        if (!text.trim() || text.trim().length < 30) {
            setError('Please enter at least 30 characters of study material.');
            return;
        }
        setError('');
        setStep('loading');
        try {
            const res = await api.post('/student/ai/summarize-notes', { text: text.trim(), subject: finalSubject });
            setResult(res.data.result);
            setStep('result');
            fetchHistory();
        } catch (e) {
            setError(e.response?.data?.message || 'Failed to summarize. Try again.');
            setStep('form');
        }
    };

    const copyToClipboard = (txt, idx) => {
        navigator.clipboard.writeText(txt).then(() => {
            setCopiedIndex(idx);
            setTimeout(() => setCopiedIndex(null), 1500);
        });
    };

    return (
        <div className="al-page al-reading">
            <PageHeading>
                {step === 'result' && (
                    <button onClick={() => { setStep('form'); setResult(null); setQuizAnswers({}); setQuizRevealed({}); }}
                        className="text-xs font-bold px-3 py-1.5 rounded-xl transition-all"
                        style={{ background: '#FFFFFF', border: '1.5px solid #d9dae0', color: '#232b39' }}>
                        Summarize More
                    </button>
                )}
            </PageHeading>
            <div className="space-y-5">
                <AnimatePresence mode="wait">

                    {step === 'form' && (
                        <motion.div key="form" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                            className="space-y-4">
                            <div className="rounded-2xl overflow-hidden" style={{ background: '#FFFFFF', border: '1.5px solid #d9dae0', boxShadow: '0 4px 20px rgba(35,43,57,0.07)' }}>
                                {/* Card accent bar */}
                                <div style={{ height: 3, background: '#e74607', borderRadius: '12px 12px 0 0' }} />
                                <div className="px-5 py-4 border-b" style={{ borderColor: '#d9dae0', background: '#FAFAF8' }}>
                                    <p className="text-sm font-bold" style={{ color: '#11131e' }}>Paste Your Study Material</p>
                                    <p className="text-xs mt-0.5" style={{ color: '#575b67' }}>AI will summarize, extract key facts, and generate practice questions</p>
                                </div>
                                <div className="p-5 space-y-4">
                                    {/* Subject */}
                                    <div>
                                        <label className="block text-xs font-bold uppercase tracking-wider mb-2" style={{ color: '#575b67' }}>Subject</label>
                                        <div className="relative">
                                            <select value={subject} onChange={e => setSubject(e.target.value)}
                                                className="w-full appearance-none rounded-xl px-4 py-3 text-sm font-semibold focus:outline-none transition-all capitalize"
                                                style={{ background: '#FAFAF8', border: '1.5px solid #d9dae0', color: '#11131e' }}
                                                onFocus={e => { e.target.style.borderColor = '#fb530e'; e.target.style.boxShadow = '0 0 0 3px rgba(251,83,14,0.12)'; }}
                                                onBlur={e => { e.target.style.borderColor = '#d9dae0'; e.target.style.boxShadow = 'none'; }}>
                                                {SUBJECTS.map(s => <option key={s} value={s} className="capitalize">{s.charAt(0).toUpperCase() + s.slice(1)}</option>)}
                                            </select>
                                            <IoChevronDownOutline size={14} className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" style={{ color: '#575b67' }} />
                                        </div>
                                        {subject === 'other' && (
                                            <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} className="mt-3">
                                                <label className="block text-xs font-bold uppercase tracking-wider mb-2" style={{ color: '#575b67' }}>Custom Subject Name</label>
                                                <input type="text" value={customSubject}
                                                    onChange={e => setCustomSubject(e.target.value)}
                                                    placeholder="e.g. Physics, Chemistry, Biology..."
                                                    className="w-full rounded-xl px-4 py-3 text-sm font-semibold focus:outline-none transition-all"
                                                    style={{ background: '#FAFAF8', border: '1.5px solid #d9dae0', color: '#11131e' }}
                                                    onFocus={e => { e.target.style.borderColor = '#fb530e'; e.target.style.boxShadow = '0 0 0 3px rgba(251,83,14,0.12)'; }}
                                                    onBlur={e => { e.target.style.borderColor = '#d9dae0'; e.target.style.boxShadow = 'none'; }} />
                                            </motion.div>
                                        )}
                                    </div>

                                    {/* Textarea */}
                                    <div>
                                        <label className="block text-xs font-bold uppercase tracking-wider mb-2" style={{ color: '#575b67' }}>
                                            Study Material — <span className="normal-case font-semibold" style={{ color: '#fb530e' }}>{text.length}/4000 chars</span>
                                        </label>
                                        <textarea ref={textareaRef} value={text}
                                            onChange={e => setText(e.target.value)}
                                            rows={8}
                                            maxLength={4000}
                                            placeholder="Paste chapter notes, textbook paragraphs, articles, or any study content here..."
                                            className="w-full rounded-xl px-4 py-3 text-sm resize-none focus:outline-none transition-all leading-relaxed"
                                            style={{ background: '#FAFAF8', border: '1.5px solid #d9dae0', color: '#11131e' }}
                                            onFocus={e => { e.target.style.borderColor = '#fb530e'; e.target.style.boxShadow = '0 0 0 3px rgba(251,83,14,0.12)'; }}
                                            onBlur={e => { e.target.style.borderColor = '#d9dae0'; e.target.style.boxShadow = 'none'; }} />
                                    </div>

                                    {error && (
                                        <div className="flex items-center gap-2 text-sm rounded-xl px-4 py-3" style={{ color: '#dc2626', background: '#fef2f2', border: '1px solid #fecaca' }}>
                                            <IoAlertCircleOutline size={16} />{error}
                                        </div>
                                    )}

                                    <button onClick={handleSummarize} disabled={text.length < 30}
                                        className="w-full py-3.5 rounded-xl font-extrabold text-white text-sm transition-all hover:opacity-90 active:scale-[0.98] disabled:opacity-40"
                                        style={{ background: '#e74607' }}>
                                        Summarize with AI
                                    </button>
                                </div>
                            </div>

                            {/* Recent History Card */}
                            {historyLoading && <StudentLoading inline variant="compact" message="Loading history…" />}
                            {!historyLoading && history.length > 0 && (
                                <div className="rounded-2xl overflow-hidden mt-6" style={{ background: '#FFFFFF', border: '1.5px solid #d9dae0', boxShadow: '0 4px 20px rgba(35,43,57,0.07)' }}>
                                    <div className="px-5 py-4 border-b flex justify-between items-center" style={{ borderColor: '#d9dae0', background: '#FAFAF8' }}>
                                        <div>
                                            <p className="text-sm font-bold flex items-center gap-2" style={{ color: '#11131e' }}>
                                                <IoTimeOutline style={{ color: '#fb530e' }} />
                                                Recent Summaries
                                            </p>
                                            <p className="text-xs mt-0.5" style={{ color: '#575b67' }}>Click any past summary to restore and view it instantly</p>
                                        </div>
                                    </div>
                                    <div className="divide-y max-h-60 overflow-y-auto" style={{ borderColor: '#d9dae0' }}>
                                        {history.map((item, idx) => (
                                            <button
                                                key={item._id || idx}
                                                type="button"
                                                onClick={() => {
                                                    setResult(item.payload);
                                                    setStep('result');
                                                }}
                                                className="w-full text-left px-5 py-3.5 transition-colors flex justify-between items-center group"
                                                style={{ borderColor: '#d9dae0' }}
                                                onMouseEnter={e => e.currentTarget.style.background = 'rgba(251,83,14,0.04)'}
                                                onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                                            >
                                                <div className="pr-4 min-w-0 flex-1">
                                                    <p className="text-xs font-bold truncate transition-colors" style={{ color: '#11131e' }}>
                                                        {item.payload?.title || item.details || 'Note Summary'}
                                                    </p>
                                                    <p className="text-[10px] font-medium mt-1 truncate" style={{ color: '#575b67' }}>
                                                        {new Date(item.createdAt).toLocaleString()}
                                                    </p>
                                                </div>
                                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-lg shrink-0"
                                                    style={{ color: '#c43c06', background: 'rgba(251,83,14,0.08)', border: '1px solid rgba(251,83,14,0.2)' }}>
                                                    Restore
                                                </span>
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </motion.div>
                    )}

                    {step === 'loading' && (
                        <motion.div key="loading" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="al-card p-6">
                            <p className="text-lg font-bold mb-5">Summarising your notes…</p>
                            <StudentLoading inline variant="form" message="Summarising your notes…" />
                        </motion.div>
                    )}

                    {step === 'result' && result && (
                        <motion.div key="result" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}
                            className="space-y-4">

                            {/* Title + Summary */}
                            <div className="rounded-2xl overflow-hidden" style={{ background: '#FFFFFF', border: '1.5px solid #d9dae0', boxShadow: '0 4px 20px rgba(35,43,57,0.07)' }}>
                                <div style={{ height: 3, background: '#e74607', borderRadius: '12px 12px 0 0' }} />
                                <div className="px-5 py-4 flex items-center justify-between border-b" style={{ borderColor: '#d9dae0', background: '#FAFAF8' }}>
                                    <p className="text-sm font-bold" style={{ color: '#11131e' }}>{result.title}</p>
                                    <button onClick={() => copyToClipboard(result.summary, 'summary')}
                                        className="p-1.5 rounded-lg transition-all"
                                        style={{ color: '#575b67' }}
                                        onMouseEnter={e => { e.currentTarget.style.background = '#f1f2f5'; e.currentTarget.style.color = '#11131e'; }}
                                        onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = '#575b67'; }}>
                                        {copiedIndex === 'summary' ? <IoCheckmarkCircleOutline size={14} style={{ color: '#22c55e' }} /> : <IoCopyOutline size={14} />}
                                    </button>
                                </div>
                                <div className="p-5">
                                    <p className="text-sm leading-relaxed" style={{ color: '#575b67' }}>{result.summary}</p>
                                    {result.examRelevance && (
                                        <p className="text-xs font-semibold mt-3 pt-3" style={{ color: '#c43c06', borderTop: '1px solid #d9dae0' }}>{result.examRelevance}</p>
                                    )}
                                </div>
                            </div>

                            {/* Key Points */}
                            {result.keyPoints?.length > 0 && (
                                <div className="rounded-2xl overflow-hidden" style={{ background: '#FFFFFF', border: '1.5px solid #d9dae0', boxShadow: '0 4px 20px rgba(35,43,57,0.07)' }}>
                                    <div className="px-5 py-3 border-b flex items-center gap-2" style={{ borderColor: '#d9dae0', background: '#FAFAF8' }}>
                                        <div className="w-6 h-6 rounded-lg flex items-center justify-center" style={{ background: 'rgba(251,83,14,0.1)' }}>
                                            <IoBulbOutline size={13} style={{ color: '#fb530e' }} />
                                        </div>
                                        <p className="text-sm font-bold" style={{ color: '#11131e' }}>Key Points</p>
                                    </div>
                                    <div className="p-5 space-y-2.5">
                                        {result.keyPoints.map((point, i) => (
                                            <div key={i} className="flex items-start gap-2.5">
                                                <span className="w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0 text-[10px] font-black mt-0.5"
                                                    style={{ background: 'rgba(251,83,14,0.1)', color: '#c43c06' }}>{i + 1}</span>
                                                <p className="text-sm" style={{ color: '#575b67' }}>{point}</p>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {/* Important Facts */}
                            {result.importantFacts?.length > 0 && (
                                <div className="rounded-2xl overflow-hidden" style={{ background: '#FFFFFF', border: '1.5px solid #d9dae0', boxShadow: '0 4px 20px rgba(35,43,57,0.07)' }}>
                                    <div className="px-5 py-3 border-b" style={{ borderColor: '#d9dae0', background: '#FAFAF8' }}>
                                        <p className="text-sm font-bold" style={{ color: '#11131e' }}>Important Facts for Exam</p>
                                    </div>
                                    <div className="divide-y" style={{ borderColor: '#d9dae0' }}>
                                        {result.importantFacts.map((f, i) => (
                                            <div key={i} className="px-5 py-3.5">
                                                <p className="text-sm font-semibold" style={{ color: '#11131e' }}>{f.fact}</p>
                                                <p className="text-xs mt-0.5" style={{ color: '#c43c06' }}>{f.importance}</p>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {/* Practice Questions */}
                            {result.practiceQuestions?.length > 0 && (
                                <div className="rounded-2xl overflow-hidden" style={{ background: '#FFFFFF', border: '1.5px solid #d9dae0', boxShadow: '0 4px 20px rgba(35,43,57,0.07)' }}>
                                    <div className="px-5 py-3 border-b flex items-center gap-2" style={{ borderColor: '#d9dae0', background: '#FAFAF8' }}>
                                        <div className="w-6 h-6 rounded-lg flex items-center justify-center" style={{ background: 'rgba(251,83,14,0.1)' }}>
                                            <IoHelpCircleOutline size={13} style={{ color: '#fb530e' }} />
                                        </div>
                                        <p className="text-sm font-bold" style={{ color: '#11131e' }}>Practice Questions</p>
                                    </div>
                                    <div className="divide-y" style={{ borderColor: '#d9dae0' }}>
                                        {result.practiceQuestions.map((q, qi) => (
                                            <div key={qi} className="p-5 space-y-3">
                                                <p className="text-sm font-bold" style={{ color: '#11131e' }}>Q{qi + 1}. {q.question}</p>
                                                <div className="grid grid-cols-1 gap-1.5">
                                                    {q.options.map((opt, oi) => {
                                                        const letter = opt.charAt(0);
                                                        const isCorrect = letter === q.answer;
                                                        const isSelected = quizAnswers[qi] === letter;
                                                        const revealed = quizRevealed[qi];
                                                        return (
                                                            <button key={oi}
                                                                onClick={() => { setQuizAnswers(a => ({ ...a, [qi]: letter })); setQuizRevealed(r => ({ ...r, [qi]: true })); }}
                                                                className="text-left px-3 py-2 rounded-xl text-xs font-semibold border transition-all"
                                                                style={{
                                                                    background: !revealed ? (isSelected ? 'rgba(251,83,14,0.08)' : 'transparent')
                                                                        : isCorrect ? 'rgba(16,185,129,0.08)' : (isSelected ? 'rgba(239,68,68,0.08)' : 'transparent'),
                                                                    borderColor: !revealed ? (isSelected ? 'rgba(251,83,14,0.3)' : '#d9dae0')
                                                                        : isCorrect ? 'rgba(16,185,129,0.3)' : (isSelected ? 'rgba(239,68,68,0.3)' : '#d9dae0'),
                                                                    color: !revealed ? (isSelected ? '#c43c06' : '#575b67')
                                                                        : isCorrect ? '#059669' : (isSelected ? '#dc2626' : '#575b67'),
                                                                }}>
                                                                {opt}
                                                            </button>
                                                        );
                                                    })}
                                                </div>
                                                {quizRevealed[qi] && q.explanation && (
                                                    <div className="text-xs rounded-xl px-3 py-2.5" style={{ color: '#575b67', background: '#f1f2f5', border: '1px solid #d9dae0' }}>
                                                        {q.explanation}
                                                    </div>
                                                )}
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

export default AINoteSummarizer;
