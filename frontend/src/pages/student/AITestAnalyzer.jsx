import { StudentLoading } from '../../components/portal/StudentLoading';
import { PageHeading } from '../../components/portal/StudentWorkspace';
import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
    IoAlertCircleOutline, IoCheckmarkCircleOutline, IoCloseCircleOutline, IoBulbOutline, IoTrendingUpOutline,
    IoTrendingDownOutline, IoTimeOutline,
} from 'react-icons/io5';
import api from '../../utils/api';

const EXAM_GROUPS = [
    'Class 6', 'Class 7', 'Class 8', 'Class 9', 'Class 10', 'Class 11', 'Class 12',
    'SSC CGL', 'SSC CHSL', 'SSC GD', 'UPSC CSE',
    'IBPS PO', 'SBI PO', 'RRB NTPC', 'JEE Main', 'NEET UG'
];

const RATING_STYLE = {
    Excellent: { bg: 'rgba(16,185,129,0.08)', border: 'rgba(16,185,129,0.2)', text: '#059669', bar: '#10b981' },
    Good: { bg: 'rgba(37,99,235,0.08)', border: 'rgba(37,99,235,0.2)', text: '#1d4ed8', bar: '#2563eb' },
    Average: { bg: 'rgba(245,158,11,0.08)', border: 'rgba(245,158,11,0.2)', text: '#b45309', bar: '#f59e0b' },
    'Needs Improvement': { bg: 'rgba(239,68,68,0.08)', border: 'rgba(239,68,68,0.2)', text: '#dc2626', bar: '#ef4444' },
};

const AITestAnalyzer = () => {
    const [step, setStep] = useState('form');
    const [form, setForm] = useState({
        examType: '',
        totalScore: '',
        maxScore: '',
        percentage: '',
    });
    const [analysis, setAnalysis] = useState(null);
    const [error, setError] = useState('');
    const [customExam, setCustomExam] = useState('');
    const [history, setHistory] = useState([]);
    const [historyLoading, setHistoryLoading] = useState(false);

    const fetchHistory = async () => {
        try {
            setHistoryLoading(true);
            const res = await api.get('/student/ai/history?toolName=Test Analyzer');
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

    const handleAnalyze = async () => {
        const finalExam = form.examType === 'Other' ? customExam.trim() : form.examType;
        if (!finalExam || !form.totalScore || !form.maxScore) {
            setError('Please fill all required fields.');
            return;
        }
        const pct = form.percentage || Math.round((parseFloat(form.totalScore) / parseFloat(form.maxScore)) * 100);
        setError('');
        setStep('loading');
        try {
            const res = await api.post('/student/ai/analyze-test', {
                examType: finalExam,
                totalScore: parseFloat(form.totalScore),
                maxScore: parseFloat(form.maxScore),
                percentage: pct,
            });
            setAnalysis(res.data.analysis);
            setStep('result');
            fetchHistory();
        } catch (e) {
            setError(e.response?.data?.message || 'Failed to analyze. Try again.');
            setStep('form');
        }
    };

    const rating = analysis?.overallRating;
    const rs = RATING_STYLE[rating] || RATING_STYLE['Average'];

    /* ── shared input style ── */
    const inputStyle = {
        width: '100%',
        background: '#f8f8f9',
        border: '1.5px solid #d9dae0',
        borderRadius: '12px',
        padding: '12px 16px',
        fontSize: '14px',
        fontWeight: 600,
        color: '#11131e',
        outline: 'none',
        transition: 'border-color 0.2s, box-shadow 0.2s',
        fontFamily: "'DM Sans','Inter',sans-serif",
    };

    /* ── shared card style ── */
    const cardStyle = {
        background: '#FFFFFF',
        border: '1.5px solid #d9dae0',
        borderRadius: '16px',
        boxShadow: '0 4px 20px rgba(35,43,57,0.07)',
        overflow: 'hidden',
    };

    /* ── card section header ── */
    const cardHeaderStyle = {
        padding: '12px 20px',
        borderBottom: '1.5px solid #d9dae0',
        background: '#f8f8f9',
        display: 'flex',
        alignItems: 'center',
        gap: '8px',
    };

    return (
        <div className="al-page al-reading">
            <PageHeading>
                {step === 'result' && (
                    <button
                        onClick={() => { setStep('form'); setAnalysis(null); }}
                        style={{
                            fontSize: '12px',
                            fontWeight: 700,
                            padding: '6px 14px',
                            borderRadius: '12px',
                            border: '1.5px solid #d9dae0',
                            background: '#FFFFFF',
                            color: '#232b39',
                            cursor: 'pointer',
                            transition: 'box-shadow 0.2s, border-color 0.2s',
                        }}
                    >
                        Analyze Again
                    </button>
                )}
            </PageHeading>
            <div className="space-y-5">
                <AnimatePresence mode="wait">

                    {step === 'form' && (
                        <motion.div key="form" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                            className="space-y-5">
                            <div style={cardStyle}>
                                {/* Card top accent bar */}
                                <div style={{ height: '3px', background: '#e74607', borderRadius: '16px 16px 0 0' }} />
                                <div style={{ padding: '16px 20px', borderBottom: '1.5px solid #d9dae0', background: '#f8f8f9' }}>
                                    <p style={{ fontSize: '14px', fontWeight: 700, color: '#11131e', margin: 0 }}>Enter Your Test Results</p>
                                    <p style={{ fontSize: '12px', color: '#575b67', marginTop: '2px', marginBottom: 0 }}>
                                        AI will identify weak areas and give you a revision strategy
                                    </p>
                                </div>
                                <div style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
                                    <div>
                                        <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, color: '#575b67', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '8px' }}>
                                            Exam Type
                                        </label>
                                        <div style={{ position: 'relative' }}>
                                            <select
                                                value={form.examType}
                                                onChange={e => setForm(f => ({ ...f, examType: e.target.value }))}
                                                style={{ ...inputStyle, appearance: 'none', WebkitAppearance: 'none' }}
                                                onFocus={e => { e.target.style.borderColor = '#fb530e'; e.target.style.boxShadow = '0 0 0 3px rgba(251,83,14,0.15)'; }}
                                                onBlur={e => { e.target.style.borderColor = '#d9dae0'; e.target.style.boxShadow = 'none'; }}
                                            >
                                                <option value="">Select exam...</option>
                                                {EXAM_GROUPS.map(e => <option key={e} value={e}>{e}</option>)}
                                                <option value="Other">Other (Type custom exam...)</option>
                                            </select>
                                        </div>
                                        {form.examType === 'Other' && (
                                            <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} style={{ marginTop: '12px' }}>
                                                <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, color: '#575b67', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '8px' }}>
                                                    Custom Exam Name
                                                </label>
                                                <input
                                                    type="text"
                                                    value={customExam}
                                                    onChange={e => setCustomExam(e.target.value)}
                                                    placeholder="e.g. UPSC NDA, GATE, CAT..."
                                                    style={inputStyle}
                                                    onFocus={e => { e.target.style.borderColor = '#fb530e'; e.target.style.boxShadow = '0 0 0 3px rgba(251,83,14,0.15)'; }}
                                                    onBlur={e => { e.target.style.borderColor = '#d9dae0'; e.target.style.boxShadow = 'none'; }}
                                                />
                                            </motion.div>
                                        )}
                                    </div>

                                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                                        <div>
                                            <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, color: '#575b67', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '8px' }}>
                                                Score Obtained
                                            </label>
                                            <input
                                                type="number"
                                                value={form.totalScore}
                                                onChange={e => setForm(f => ({ ...f, totalScore: e.target.value }))}
                                                placeholder="e.g. 145"
                                                style={inputStyle}
                                                onFocus={e => { e.target.style.borderColor = '#fb530e'; e.target.style.boxShadow = '0 0 0 3px rgba(251,83,14,0.15)'; }}
                                                onBlur={e => { e.target.style.borderColor = '#d9dae0'; e.target.style.boxShadow = 'none'; }}
                                            />
                                        </div>
                                        <div>
                                            <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, color: '#575b67', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '8px' }}>
                                                Max Score
                                            </label>
                                            <input
                                                type="number"
                                                value={form.maxScore}
                                                onChange={e => setForm(f => ({ ...f, maxScore: e.target.value }))}
                                                placeholder="e.g. 200"
                                                style={inputStyle}
                                                onFocus={e => { e.target.style.borderColor = '#fb530e'; e.target.style.boxShadow = '0 0 0 3px rgba(251,83,14,0.15)'; }}
                                                onBlur={e => { e.target.style.borderColor = '#d9dae0'; e.target.style.boxShadow = 'none'; }}
                                            />
                                        </div>
                                    </div>

                                    {error && (
                                        <div style={{
                                            display: 'flex', alignItems: 'center', gap: '8px',
                                            fontSize: '13px', color: '#dc2626',
                                            background: 'rgba(239,68,68,0.08)',
                                            border: '1.5px solid rgba(239,68,68,0.2)',
                                            borderRadius: '12px', padding: '12px 16px',
                                        }}>
                                            <IoAlertCircleOutline size={16} />{error}
                                        </div>
                                    )}

                                    <button
                                        onClick={handleAnalyze}
                                        style={{
                                            width: '100%',
                                            padding: '14px',
                                            borderRadius: '12px',
                                            fontWeight: 800,
                                            fontSize: '14px',
                                            color: '#FFFFFF',
                                            background: '#e74607',
                                            border: 'none',
                                            cursor: 'pointer',
                                            transition: 'opacity 0.2s, transform 0.1s',
                                            boxShadow: '0 4px 14px rgba(251,83,14,0.3)',
                                        }}
                                        onMouseEnter={e => e.currentTarget.style.opacity = '0.9'}
                                        onMouseLeave={e => e.currentTarget.style.opacity = '1'}
                                        onMouseDown={e => e.currentTarget.style.transform = 'scale(0.98)'}
                                        onMouseUp={e => e.currentTarget.style.transform = 'scale(1)'}
                                    >
                                        Analyze My Performance
                                    </button>
                                </div>
                            </div>

                            {/* Recent History Card */}
                            {historyLoading && <StudentLoading inline variant="compact" message="Loading history…" />}
                            {!historyLoading && history.length > 0 && (
                                <div style={{ ...cardStyle, marginTop: '24px' }}>
                                    <div style={cardHeaderStyle}>
                                        <div style={{ width: '26px', height: '26px', borderRadius: '8px', background: 'rgba(251,83,14,0.12)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                            <IoTimeOutline size={14} style={{ color: '#c43c06' }} />
                                        </div>
                                        <div>
                                            <p style={{ fontSize: '13px', fontWeight: 700, color: '#11131e', margin: 0 }}>Recent Analyses</p>
                                            <p style={{ fontSize: '11px', color: '#575b67', margin: 0 }}>Click any past analysis to restore and view it instantly</p>
                                        </div>
                                    </div>
                                    <div style={{ maxHeight: '240px', overflowY: 'auto' }}>
                                        {history.map((item, idx) => (
                                            <button
                                                key={item._id || idx}
                                                type="button"
                                                onClick={() => {
                                                    setAnalysis(item.payload);
                                                    setStep('result');
                                                }}
                                                style={{
                                                    width: '100%',
                                                    textAlign: 'left',
                                                    padding: '14px 20px',
                                                    display: 'flex',
                                                    justifyContent: 'space-between',
                                                    alignItems: 'center',
                                                    borderBottom: '1.5px solid #d9dae0',
                                                    background: 'transparent',
                                                    border: 'none',
                                                    borderBottomColor: '#d9dae0',
                                                    borderBottomWidth: '1px',
                                                    borderBottomStyle: 'solid',
                                                    cursor: 'pointer',
                                                    transition: 'background 0.15s',
                                                }}
                                                onMouseEnter={e => e.currentTarget.style.background = 'rgba(251,83,14,0.04)'}
                                                onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                                            >
                                                <div style={{ paddingRight: '16px', minWidth: 0, flex: 1 }}>
                                                    <p style={{ fontSize: '12px', fontWeight: 700, color: '#11131e', margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                                        {item.payload?.summary || item.details || 'Test Analysis'}
                                                    </p>
                                                    <p style={{ fontSize: '10px', color: '#575b67', fontWeight: 500, marginTop: '4px', marginBottom: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                                        {new Date(item.createdAt).toLocaleString()}
                                                    </p>
                                                </div>
                                                <span style={{
                                                    fontSize: '10px', fontWeight: 700, color: '#c43c06',
                                                    background: 'rgba(251,83,14,0.08)',
                                                    border: '1.5px solid #ffd1b9',
                                                    padding: '2px 10px', borderRadius: '8px', flexShrink: 0,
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

                    {step === 'loading' && (
                        <motion.div key="loading" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="al-card p-6">
                            <p className="text-lg font-bold mb-5">Analysing your test results…</p>
                            <StudentLoading inline variant="form" message="Analysing your test results…" />
                        </motion.div>
                    )}

                    {step === 'result' && analysis && (
                        <motion.div key="result" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}
                            className="space-y-4">

                            {/* Rating Banner */}
                            <div style={{ borderRadius: '16px', padding: '16px', display: 'flex', alignItems: 'center', gap: '16px', background: rs.bg, border: `1.5px solid ${rs.border}` }}>
                                <div style={{
                                    width: '48px', height: '48px', borderRadius: '12px',
                                    display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                                    background: '#FFFFFF', border: `1.5px solid ${rs.border}`,
                                }}>
                                    <span style={{ fontSize: '20px', fontWeight: 900, color: rs.text }}>
                                        {rating === 'Excellent' ? 'A' : rating === 'Good' ? 'B' : rating === 'Average' ? 'C' : 'D'}
                                    </span>
                                </div>
                                <div style={{ flex: 1 }}>
                                    <p style={{ fontSize: '13px', fontWeight: 900, color: rs.text, margin: 0 }}>{rating}</p>
                                    <p style={{ fontSize: '12px', color: '#232b39', marginTop: '2px', marginBottom: 0 }}>{analysis.summary}</p>
                                </div>
                            </div>

                            {/* Weak Areas */}
                            {analysis.weakAreas?.length > 0 && (
                                <div style={cardStyle}>
                                    <div style={cardHeaderStyle}>
                                        <div style={{ width: '26px', height: '26px', borderRadius: '8px', background: 'rgba(239,68,68,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                            <IoTrendingDownOutline size={14} style={{ color: '#dc2626' }} />
                                        </div>
                                        <p style={{ fontSize: '13px', fontWeight: 700, color: '#11131e', margin: 0 }}>Weak Areas</p>
                                    </div>
                                    <div>
                                        {analysis.weakAreas.map((w, i) => (
                                            <div key={i} style={{ padding: '14px 20px', borderBottom: i < analysis.weakAreas.length - 1 ? '1.5px solid #d9dae0' : 'none' }}>
                                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                                                    <IoCloseCircleOutline size={14} style={{ color: '#dc2626', flexShrink: 0 }} />
                                                    <p style={{ fontSize: '13px', fontWeight: 700, color: '#11131e', margin: 0 }}>{w.topic}</p>
                                                </div>
                                                <p style={{ fontSize: '12px', color: '#575b67', marginBottom: '4px', paddingLeft: '22px' }}>{w.reason}</p>
                                                <p style={{ fontSize: '12px', fontWeight: 600, color: '#c43c06', margin: 0, paddingLeft: '22px' }}>{w.action}</p>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {/* Strong Areas */}
                            {analysis.strongAreas?.length > 0 && (
                                <div style={cardStyle}>
                                    <div style={cardHeaderStyle}>
                                        <div style={{ width: '26px', height: '26px', borderRadius: '8px', background: 'rgba(16,185,129,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                            <IoTrendingUpOutline size={14} style={{ color: '#059669' }} />
                                        </div>
                                        <p style={{ fontSize: '13px', fontWeight: 700, color: '#11131e', margin: 0 }}>Strong Areas</p>
                                    </div>
                                    <div style={{ padding: '20px', display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                                        {analysis.strongAreas.map((s, i) => (
                                            <span key={i} style={{
                                                display: 'flex', alignItems: 'center', gap: '6px',
                                                fontSize: '12px', fontWeight: 700,
                                                padding: '6px 12px', borderRadius: '999px',
                                                background: 'rgba(16,185,129,0.08)',
                                                border: '1.5px solid rgba(16,185,129,0.2)',
                                                color: '#059669',
                                            }}>
                                                <IoCheckmarkCircleOutline size={12} />{s}
                                            </span>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {/* Next Steps */}
                            {analysis.nextSteps && (
                                <div style={cardStyle}>
                                    <div style={cardHeaderStyle}>
                                        <div style={{ width: '26px', height: '26px', borderRadius: '8px', background: 'rgba(245,158,11,0.12)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                            <IoBulbOutline size={14} style={{ color: '#b45309' }} />
                                        </div>
                                        <p style={{ fontSize: '13px', fontWeight: 700, color: '#11131e', margin: 0 }}>Next 3 Days Action Plan</p>
                                    </div>
                                    <div style={{ padding: '20px' }}>
                                        <p style={{ fontSize: '13px', color: '#11131e', lineHeight: '1.7', margin: 0 }}>{analysis.nextSteps}</p>
                                    </div>
                                </div>
                            )}

                            {/* Exam Tips */}
                            {analysis.examTips?.length > 0 && (
                                <div style={cardStyle}>
                                    <div style={cardHeaderStyle}>
                                        <div style={{ width: '26px', height: '26px', borderRadius: '8px', background: 'rgba(251,83,14,0.12)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                            <IoCheckmarkCircleOutline size={14} style={{ color: '#c43c06' }} />
                                        </div>
                                        <p style={{ fontSize: '13px', fontWeight: 700, color: '#11131e', margin: 0 }}>Exam Tips</p>
                                    </div>
                                    <div style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                                        {analysis.examTips.map((t, i) => (
                                            <div key={i} style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', fontSize: '13px', color: '#11131e' }}>
                                                <IoCheckmarkCircleOutline size={16} style={{ color: '#fb530e', flexShrink: 0, marginTop: '2px' }} />
                                                <span>{t}</span>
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

export default AITestAnalyzer;
