import { PageHeading } from '../../components/portal/StudentWorkspace';
import { StudentLoading } from '../../components/portal/StudentLoading';
import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { IoRefresh, IoOpenOutline, IoTimeOutline } from 'react-icons/io5';
import api from '../../utils/api';

const CATEGORY_COLORS = {
    india:   { bg: 'rgba(251,83,14,0.08)',  border: 'rgba(251,83,14,0.2)',  text: '#c43c06' },
    world:   { bg: 'rgba(59,130,246,0.08)',  border: 'rgba(59,130,246,0.2)',  text: '#2563eb' },
    economy: { bg: 'rgba(34,197,94,0.08)',   border: 'rgba(34,197,94,0.2)',   text: '#16a34a' },
    science: { bg: 'rgba(139,92,246,0.08)',  border: 'rgba(139,92,246,0.2)',  text: '#7c3aed' },
    sports:  { bg: 'rgba(239,68,68,0.08)',   border: 'rgba(239,68,68,0.2)',   text: '#dc2626' },
    govt:    { bg: 'rgba(234,179,8,0.08)',   border: 'rgba(234,179,8,0.2)',   text: '#b45309' },
};

const TABS = [
    { id: 'all',     label: 'All'     },
    { id: 'india',   label: 'India'   },
    { id: 'world',   label: 'World'   },
    { id: 'economy', label: 'Economy' },
    { id: 'science', label: 'Science' },
    { id: 'sports',  label: 'Sports'  },
    { id: 'govt',    label: 'Govt'    },
];

const timeAgo = (isoStr) => {
    const diff = (Date.now() - new Date(isoStr)) / 1000;
    if (diff < 60) return 'just now';
    if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
    if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
    return `${Math.floor(diff / 86400)}d ago`;
};

const CurrentAffairs = () => {
    const [articles, setArticles] = useState([]);
    const [loading, setLoading]   = useState(true);
    const [error, setError]       = useState(null);
    const [activeTab, setTab]     = useState('all');
    const [refreshing, setRefreshing] = useState(false);
    const [lang, setLang]         = useState('en');

    useEffect(() => { fetchArticles(); }, [lang]);

    const fetchArticles = async (isRefresh = false) => {
        if (isRefresh) setRefreshing(true); else setLoading(true);
        setError(null);
        try {
            const res = await api.get(`/student/current-affairs?lang=${lang}`);
            setArticles(res.data.data || []);
        } catch {
            setError('Failed to load news. Check your connection.');
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    const handleLangToggle = (newLang) => { if (newLang === lang) return; setLang(newLang); setTab('all'); };
    const filtered = activeTab === 'all' ? articles : articles.filter(a => a.category === activeTab);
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
                                color: lang === l ? '#FFFFFF' : '#575b67',
                            }}>
                            {l === 'en' ? 'EN' : 'HI'}
                        </button>
                    ))}
                </div>
                <button aria-label="Refresh" onClick={() => fetchArticles(true)} disabled={refreshing}
                    className="p-2 rounded-lg transition-all disabled:opacity-50"
                    style={{ color: '#575b67' }}
                    onMouseEnter={e => { e.currentTarget.style.color = '#c43c06'; e.currentTarget.style.background = '#FFF7ED'; }}
                    onMouseLeave={e => { e.currentTarget.style.color = '#575b67'; e.currentTarget.style.background = 'transparent'; }}>
                    <IoRefresh size={18} className={refreshing ? 'animate-spin' : ''} />
                </button>
            </PageHeading>
                <div className="al-tabs al-card">
                    {TABS.map(tab => (
                        <button key={tab.id} onClick={() => setTab(tab.id)}
                            className="flex-shrink-0 text-xs font-bold px-3 py-1.5 rounded-full transition-all"
                            style={{
                                background: activeTab === tab.id ? '#FFFFFF' : '#f1f2f5',
                                color: activeTab === tab.id ? '#c43c06' : '#575b67',
                                border: activeTab === tab.id ? '1.5px solid #ffd1b9' : '1px solid transparent',
                            }}>
                            {tab.label}
                        </button>
                    ))}
                </div>
            <div className="py-5">
                <div className="flex items-center gap-2 mb-4">
                    <div className="w-1 h-4 rounded-full" style={{ background: '#fb530e' }} />
                    <p className="text-xs font-medium" style={{ color: '#575b67' }}>{today}</p>
                    {!loading && <span className="ml-auto text-xs" style={{ color: '#575b67' }}>{filtered.length} articles</span>}
                </div>

                {loading && <StudentLoading inline />}

                {error && !loading && (
                    <div className="rounded-xl p-4 text-red-600 text-sm border border-red-200 bg-red-50 text-center">
                        {error}
                        <button onClick={() => fetchArticles()} className="block mx-auto mt-2 text-xs text-red-500 underline">Try again</button>
                    </div>
                )}

                {!loading && !error && (
                    <AnimatePresence mode="wait">
                        <motion.div key={activeTab} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="grid gap-3">
                            {filtered.length === 0 ? (
                                <div className="py-16 text-center text-sm" style={{ color: '#575b67' }}>No articles in this category</div>
                            ) : filtered.map((article, i) => {
                                const c = CATEGORY_COLORS[article.category] || CATEGORY_COLORS.india;
                                return (
                                    <motion.a key={article.id || i} href={article.link} target="_blank" rel="noopener noreferrer"
                                        initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.03 }}
                                        className="block group rounded-xl p-4 transition-all cursor-pointer"
                                        style={{ background: '#FFFFFF', border: '1.5px solid #d9dae0', boxShadow: '0 4px 20px rgba(35,43,57,0.07)' }}
                                        onMouseEnter={e => { e.currentTarget.style.borderColor = '#ffd1b9'; e.currentTarget.style.boxShadow = '0 8px 28px rgba(251,83,14,0.11)'; }}
                                        onMouseLeave={e => { e.currentTarget.style.borderColor = '#d9dae0'; e.currentTarget.style.boxShadow = '0 4px 20px rgba(35,43,57,0.07)'; }}>
                                        <div className="flex items-start gap-3">
                                            <div className="w-1 h-full min-h-[40px] rounded-full flex-shrink-0 mt-0.5" style={{ background: '#fb530e', opacity: 0.85 }} />
                                            <div className="flex-1 min-w-0">
                                                <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                                                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                                                        style={{ background: c.bg, border: `1px solid ${c.border}`, color: c.text }}>
                                                        {article.categoryName}
                                                    </span>
                                                    <span className="text-[10px] flex items-center gap-1" style={{ color: '#575b67' }}>
                                                        <IoTimeOutline size={10} />{timeAgo(article.pubDate)}
                                                    </span>
                                                </div>
                                                <h3 className="text-sm font-semibold leading-snug line-clamp-2 transition-colors group-hover:text-orange-600" style={{ color: '#11131e' }}>
                                                    {article.title}
                                                </h3>
                                                <div className="flex items-center justify-between mt-2">
                                                    <p className="text-[11px] truncate" style={{ color: '#575b67' }}>{article.source}</p>
                                                    <IoOpenOutline size={12} className="transition-colors flex-shrink-0 ml-2 group-hover:text-orange-500" style={{ color: '#ffd1b9' }} />
                                                </div>
                                            </div>
                                        </div>
                                    </motion.a>
                                );
                            })}
                        </motion.div>
                    </AnimatePresence>
                )}
            </div>
            <style>{`.no-scrollbar::-webkit-scrollbar{display:none}.no-scrollbar{-ms-overflow-style:none;scrollbar-width:none;}`}</style>
        </div>
    );
};

export default CurrentAffairs;
