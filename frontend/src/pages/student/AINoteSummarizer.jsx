import ToolForm from '../../components/portal/ToolForm';
import { StudentLoading } from '../../components/portal/StudentLoading';
import { PageHeading } from '../../components/portal/StudentWorkspace';
import { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { IoCheckmarkCircleOutline, IoCopyOutline, IoBulbOutline, IoHelpCircleOutline } from 'react-icons/io5';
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
                        <ToolForm key="form" title="Study material" cta="Summarise notes" submit={handleSummarize} disabled={text.trim().length < 30} error={error}
                            history={history} loading={historyLoading} fallback="Note summary"
                            open={item => { setResult(item); setQuizAnswers({}); setQuizRevealed({}); setStep('result'); }}>
                            <div className="ws-fields">
                                <label className="ws-field">Subject
                                    <select value={subject} onChange={e => setSubject(e.target.value)}>
                                        {SUBJECTS.map(s => <option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</option>)}
                                    </select>
                                </label>
                                {subject === 'other' && <label className="ws-field">Subject name<input value={customSubject} onChange={e => setCustomSubject(e.target.value)} /></label>}
                            </div>
                            <label className="ws-field">Your notes
                                <textarea ref={textareaRef} value={text} rows={10} maxLength={4000} placeholder="Paste a chapter, article or your own notes…"
                                    onChange={e => setText(e.target.value)} />
                                <span className="ws-row ws-caption"><span>At least 30 characters</span><span>{text.length} / 4,000</span></span>
                            </label>
                        </ToolForm>
                    )}
                    {step === 'loading' && (
                        <motion.div key="loading" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="al-card p-6">
                            <p className="text-lg font-bold mb-5">Summarising your notes…</p>
                            <StudentLoading inline variant="form" message="Summarising your notes…" />
                        </motion.div>
                    )}

                    {step === 'result' && result && (
                        <motion.div key="result" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}
                            className="ws-results ws-stack">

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
