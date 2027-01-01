import { PageHeading } from '../../components/portal/StudentWorkspace';
import { StudentLoading } from '../../components/portal/StudentLoading';
import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { IoOpenOutline, IoRefresh, IoTimeOutline, IoCalendarOutline } from 'react-icons/io5';
import api from '../../utils/api';

const CATEGORY_COLORS = {
    red:    { bg: 'rgba(239,68,68,0.08)',   border: 'rgba(239,68,68,0.2)',   text: '#dc2626' },
    blue:   { bg: 'rgba(59,130,246,0.08)',  border: 'rgba(59,130,246,0.2)',  text: '#2563eb' },
    green:  { bg: 'rgba(34,197,94,0.08)',   border: 'rgba(34,197,94,0.2)',   text: '#16a34a' },
    purple: { bg: 'rgba(139,92,246,0.08)',  border: 'rgba(139,92,246,0.2)',  text: '#7c3aed' },
    orange: { bg: 'rgba(251,83,14,0.08)',  border: 'rgba(251,83,14,0.2)',  text: '#c43c06' },
};

const SOURCES = ['All', 'UPSC', 'SSC', 'IBPS', 'NTA'];

const formatDate = (iso) => {
    try {
        const diff = (Date.now() - new Date(iso)) / 1000;
        if (diff < 60) return 'just now';
        if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
        if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
        return new Date(iso).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
    } catch { return ''; }
};

const ExamAlerts = () => {
    const [alerts, setAlerts]       = useState([]);
    const [loading, setLoading]     = useState(true);
    const [error, setError]         = useState(null);
    const [activeTab, setTab]       = useState('All');
    const [refreshing, setRefreshing] = useState(false);
    const [lang, setLang]           = useState('en');

    useEffect(() => { fetchAlerts(); }, [lang]);

    const fetchAlerts = async (isRefresh = false) => {
        if (isRefresh) setRefreshing(true); else setLoading(true);
        setError(null);
        try {
            const res = await api.get(`/student/exam-alerts?lang=${lang}`);
            setAlerts(res.data.data || []);
        } catch {
            setError('Failed to load exam alerts.');
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    const handleLangToggle = (l) => { if (l === lang) return; setLang(l); setTab('All'); };
    const filtered = activeTab === 'All' ? alerts : alerts.filter(a => a.source === activeTab);
    const today = new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

    return (
        <div className="al-page al-reading">
            <PageHeading>
                <div className="flex rounded-lg overflow-hidden" style={{ border: '1.5px solid #d9dae0' }}>
                    {['en', 'hi'].map(l => (
                        <button key={l} onClick={() => handleLangToggle(l)}
                            className="px-3 py-1.5 text-xs font-bold transition-all"
                            style={{
                                background: lang === l ? '#fb530e' : 'transparent',
                                color: lang === l ? '#fff' : '#575b67',
                            }}>
                            {l === 'en' ? 'EN' : 'HI'}
                        </button>
                    ))}
                </div>
                <button aria-label="Refresh" onClick={() => fetchAlerts(true)} disabled={refreshing}
                    className="p-2 rounded-lg transition-all disabled:opacity-50"
                    style={{ color: '#575b67' }}>
                    <IoRefresh size={18} className={refreshing ? 'animate-spin' : ''} />
                </button>
            </PageHeading>
                <div className="al-tabs al-card">
                    {SOURCES.map(src => (
                        <button key={src} onClick={() => setTab(src)}
                            className="flex-shrink-0 text-xs font-bold px-3 py-1.5 rounded-full transition-all"
                            style={{
                                background: activeTab === src ? '#fb530e' : '#f1f2f5',
                                color: activeTab === src ? '#fff' : '#575b67',
                                border: activeTab === src ? 'none' : '1px solid #d9dae0',
                            }}>
                            {src}
                        </button>
                    ))}
                </div>
            <div className="py-5">
                <div className="flex items-center gap-2 mb-4">
                    <div className="w-1 h-4 rounded-full" style={{ background: '#fb530e' }} />
                    <p className="text-xs font-medium" style={{ color: '#575b67' }}>{today}</p>
                    {!loading && <span className="ml-auto text-xs" style={{ color: '#575b67' }}>{filtered.length} alerts</span>}
                </div>

                {loading && <StudentLoading inline />}

                {error && !loading && (
                    <div className="rounded-xl p-4 text-red-600 text-sm border border-red-200 bg-red-50 text-center">
                        {error}
                        <button onClick={() => fetchAlerts()} className="block mx-auto mt-2 text-xs text-red-500 underline">Try again</button>
                    </div>
                )}

                {!loading && !error && (
                    <AnimatePresence mode="wait">
                        <motion.div key={activeTab} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="grid gap-3">
                            {filtered.length === 0 ? (
                                <div className="py-16 text-center">
                                    <IoCalendarOutline size={32} className="mx-auto mb-3" style={{ color: '#ffd1b9' }} />
                                    <p className="text-sm" style={{ color: '#575b67' }}>No alerts for {activeTab}</p>
                                </div>
                            ) : filtered.map((item, i) => {
                                const c = CATEGORY_COLORS[item.color] || CATEGORY_COLORS.orange;
                                return (
                                    <motion.a key={i} href={item.link} target="_blank" rel="noopener noreferrer"
                                        initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.03 }}
                                        className="block group rounded-xl p-4 transition-all cursor-pointer"
                                        style={{ background: '#FFFFFF', border: '1.5px solid #d9dae0', boxShadow: '0 4px 20px rgba(35,43,57,0.07)' }}
                                        onMouseEnter={e => { e.currentTarget.style.borderColor = '#ffd1b9'; e.currentTarget.style.boxShadow = '0 8px 28px rgba(251,83,14,0.11)'; }}
                                        onMouseLeave={e => { e.currentTarget.style.borderColor = '#d9dae0'; e.currentTarget.style.boxShadow = '0 4px 20px rgba(35,43,57,0.07)'; }}>
                                        <div className="flex items-start gap-3">
                                            <div className="w-1 min-h-[40px] rounded-full flex-shrink-0 mt-0.5" style={{ background: '#fb530e', opacity: 0.8 }} />
                                            <div className="flex-1 min-w-0">
                                                <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                                                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                                                        style={{ background: c.bg, border: `1px solid ${c.border}`, color: c.text }}>
                                                        {item.source}
                                                    </span>
                                                    {item.category && <span className="text-[10px]" style={{ color: '#575b67' }}>{item.category}</span>}
                                                    <span className="text-[10px] flex items-center gap-1 ml-auto" style={{ color: '#575b67' }}>
                                                        <IoTimeOutline size={10} />{formatDate(item.pubDate)}
                                                    </span>
                                                </div>
                                                <h3 className="text-sm font-semibold leading-snug group-hover:text-orange-600 transition-colors line-clamp-2" style={{ color: '#11131e' }}>
                                                    {item.title}
                                                </h3>
                                                {item.description && <p className="text-xs mt-1 line-clamp-2" style={{ color: '#575b67' }}>{item.description}</p>}
                                                <div className="flex items-center justify-end mt-2">
                                                    <IoOpenOutline size={12} className="group-hover:text-orange-400 transition-colors" style={{ color: '#ffd1b9' }} />
                                                </div>
                                            </div>
                                        </div>
                                    </motion.a>
                                );
                            })}
                        </motion.div>
                    </AnimatePresence>
                )}

                {!loading && (
                    <p className="text-center text-[10px] mt-8" style={{ color: '#575b67' }}>
                        Sourced from official RSS feeds · UPSC · SSC · IBPS · NTA · Updates every 30 min
                    </p>
                )}
            </div>
            <style>{`.no-scrollbar::-webkit-scrollbar{display:none}.no-scrollbar{-ms-overflow-style:none;scrollbar-width:none;}`}</style>
        </div>
    );
};

export default ExamAlerts;
