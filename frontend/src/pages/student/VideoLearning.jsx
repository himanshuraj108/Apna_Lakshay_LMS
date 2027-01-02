import { Panel, Query, Select, Badge, Empty } from '../../components/portal/WorkspaceUI';
import { PlayCircle, Search, Video } from 'lucide-react';
import { PageHeading } from '../../components/portal/StudentWorkspace';
import { StudentLoading } from '../../components/portal/StudentLoading';
import { useState, useEffect, useRef, useCallback } from 'react';
import { useAuth } from '../../context/AuthContext';
import api from '../../utils/api';
import { IoCloseOutline, IoRefreshOutline, IoChevronDownOutline, IoPlayCircle } from 'react-icons/io5';

/* ─── All exams ───────────────────────────────────────────────────────────── */
const ALL_EXAMS = [
    { value: 'upsc_cse',   label: 'UPSC CSE / IAS',  group: 'UPSC' },
    { value: 'upsc_cds',   label: 'UPSC CDS',         group: 'UPSC' },
    { value: 'ssc_cgl',    label: 'SSC CGL',           group: 'SSC' },
    { value: 'ssc_chsl',   label: 'SSC CHSL',          group: 'SSC' },
    { value: 'ssc_gd',     label: 'SSC GD',            group: 'SSC' },
    { value: 'ssc_mts',    label: 'SSC MTS',           group: 'SSC' },
    { value: 'ssc_cpo',    label: 'SSC CPO',           group: 'SSC' },
    { value: 'ibps_po',    label: 'IBPS PO',           group: 'Banking' },
    { value: 'ibps_clerk', label: 'IBPS Clerk',        group: 'Banking' },
    { value: 'sbi_po',     label: 'SBI PO',            group: 'Banking' },
    { value: 'sbi_clerk',  label: 'SBI Clerk',         group: 'Banking' },
    { value: 'rrb_ntpc',   label: 'RRB NTPC',          group: 'Railway' },
    { value: 'jee_main',   label: 'JEE Main',          group: 'Engineering' },
    { value: 'neet_ug',    label: 'NEET UG',           group: 'Medical' },
    { value: 'bpsc_pre',   label: 'BPSC',              group: 'State' },
    { value: 'class_6',    label: 'Class 6',           group: 'School' },
    { value: 'class_7',    label: 'Class 7',           group: 'School' },
    { value: 'class_8',    label: 'Class 8',           group: 'School' },
    { value: 'class_9',    label: 'Class 9',           group: 'School' },
    { value: 'class_10',   label: 'Class 10',          group: 'School' },
    { value: 'class_11',   label: 'Class 11',          group: 'School' },
    { value: 'class_12',   label: 'Class 12',          group: 'School' },
    { value: 'generic',    label: 'General Studies',   group: 'Other' },
];

/* ─── Subject chips per exam ──────────────────────────────────────────────── */
const EXAM_CHIPS = {
    upsc_cse:   ['History', 'Polity', 'Geography', 'Economy', 'Science & Tech', 'Environment', 'Ethics', 'Current Affairs', 'CSAT'],
    upsc_cds:   ['History', 'Geography', 'Polity', 'Maths', 'English', 'Current Affairs'],
    ssc_cgl:    ['Quantitative Aptitude', 'English', 'General Awareness', 'Reasoning', 'Maths'],
    ssc_chsl:   ['English', 'Maths', 'General Awareness', 'Reasoning'],
    ssc_gd:     ['GK', 'Maths', 'English', 'Reasoning'],
    ssc_mts:    ['GK', 'English', 'Maths', 'Reasoning'],
    ssc_cpo:    ['Polity', 'Maths', 'English', 'Reasoning', 'GK'],
    ibps_po:    ['Reasoning', 'Quantitative Aptitude', 'English', 'Banking Awareness', 'Computer'],
    ibps_clerk: ['Reasoning', 'Maths', 'English', 'Banking Awareness', 'Computer'],
    sbi_po:     ['Reasoning', 'Quant', 'English', 'Banking', 'Data Interpretation'],
    sbi_clerk:  ['Reasoning', 'Maths', 'English', 'Banking', 'Computer'],
    rrb_ntpc:   ['Maths', 'GK', 'Reasoning', 'General Science', 'Current Affairs'],
    jee_main:   ['Physics', 'Chemistry', 'Maths', 'Mechanics', 'Organic Chemistry', 'Calculus'],
    neet_ug:    ['Biology', 'Physics', 'Chemistry', 'Botany', 'Zoology', 'Organic Chemistry'],
    bpsc_pre:   ['History', 'Geography', 'Polity', 'Economy', 'Bihar GK', 'Current Affairs'],
    bpse_pre:   ['History', 'Geography', 'Polity', 'Economy', 'Bihar GK'],
    class_6:    ['Maths', 'Science', 'Social Science', 'English', 'Hindi'],
    class_7:    ['Maths', 'Science', 'Social Science', 'English', 'Hindi'],
    class_8:    ['Maths', 'Science', 'Social Science', 'English', 'Hindi'],
    class_9:    ['Maths', 'Science', 'Social Science', 'English', 'Hindi', 'Economics'],
    class_10:   ['Maths', 'Science', 'Social Science', 'English', 'Hindi', 'Economics'],
    class_11:   ['Physics', 'Chemistry', 'Maths', 'Biology', 'Economics', 'English'],
    class_12:   ['Physics', 'Chemistry', 'Maths', 'Biology', 'Economics', 'English'],
    generic:    ['General Knowledge', 'Reasoning', 'Maths', 'English', 'Current Affairs', 'Science'],
};

/* ─── Helpers ─────────────────────────────────────────────────────────────── */
function parseDuration(iso) {
    if (!iso) return '';
    const match = iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
    if (!match) return '';
    const h = parseInt(match[1] || 0);
    const m = parseInt(match[2] || 0);
    const s = parseInt(match[3] || 0);
    if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    return `${m}:${String(s).padStart(2, '0')}`;
}

function fmtViews(n) {
    const num = parseInt(n || 0);
    if (num >= 1e6) return (num / 1e6).toFixed(1) + 'M';
    if (num >= 1e3) return (num / 1e3).toFixed(0) + 'K';
    return String(num);
}

function fmtDate(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    const diff = Date.now() - d.getTime();
    const days = Math.floor(diff / 86400000);
    if (days < 1) return 'Today';
    if (days < 7) return `${days}d ago`;
    if (days < 30) return `${Math.floor(days / 7)}w ago`;
    if (days < 365) return `${Math.floor(days / 30)}mo ago`;
    return `${Math.floor(days / 365)}y ago`;
}

/* ═══ STEP SCREENS ══════════════════════════════════════════════════════════ */

/* ── Step 1: Language selection ─────────────────────────────────────────────── */
function VideoScreen({ lang, exam, onBack }) {
    const examObj   = ALL_EXAMS.find(e => e.value === exam) || ALL_EXAMS.at(-1);
    const examLabel = examObj.label;
    const chips     = EXAM_CHIPS[exam] || EXAM_CHIPS.generic;

    const [query,       setQuery]       = useState('');
    const [inputVal,    setInputVal]    = useState('');
    const [activeChip,  setActiveChip]  = useState('');
    const [videos,      setVideos]      = useState([]);
    const [loading,     setLoading]     = useState(false);
    const [loadingMore, setLoadingMore] = useState(false);
    const [nextPage,    setNextPage]    = useState(null);
    const [error,       setError]       = useState('');
    const [invalidSearch, setInvalidSearch] = useState(false);
    const [playerVid,   setPlayerVid]   = useState(null);
    const requestId = useRef(0);

    const fetchVideos = useCallback(async (searchQ, pageToken = null) => {
        const version = ++requestId.current;
        const isFirst = !pageToken;
        if (isFirst) { setLoading(true); setError(''); setVideos([]); setInvalidSearch(false); }
        else setLoadingMore(true);

        try {
            const params = new URLSearchParams({ q: searchQ, exam, lang });
            if (pageToken) params.set('page', pageToken);
            const res  = await api.get(`/student/videos?${params}`);
            if (version !== requestId.current) return;
            const data = res.data;
            if (isFirst) setVideos(data.videos || []);
            else setVideos(prev => [...prev, ...(data.videos || [])]);
            setNextPage(data.nextPageToken || null);
        } catch (err) {
            if (version !== requestId.current) return;
            if (err.response?.status === 422 && err.response?.data?.invalidSearch) {
                setInvalidSearch(true);
                setVideos([]);
                setNextPage(null);
            } else {
                setError(err.response?.data?.message || 'Could not load videos. Please try again.');
            }
        } finally {
            if (version === requestId.current) { setLoading(false); setLoadingMore(false); }
        }
    }, [exam, lang]);

    useEffect(() => { fetchVideos(''); }, [fetchVideos]);

    const handleSearch = (e) => {
        e.preventDefault();
        const q = inputVal.trim();
        setActiveChip(''); setQuery(q); fetchVideos(q);
    };
    const handleChip = (chip) => {
        setActiveChip(chip); setInputVal(chip); setQuery(chip); fetchVideos(chip);
    };
    const loadMore = () => { if (nextPage && !loadingMore) fetchVideos(query, nextPage); };

    useEffect(() => {
        const handler = (e) => { if (e.key === 'Escape') setPlayerVid(null); };
        window.addEventListener('keydown', handler);
        return () => window.removeEventListener('keydown', handler);
    }, []);

    return (
        <div className="al-page">
            <PageHeading>
                <Badge>{examLabel} · {lang === 'hi' ? 'Hindi' : 'English'}</Badge>
                <button onClick={onBack}>Change exam</button>
            </PageHeading>
            <div className="ws-stack">
                <Panel className="ws-pad ws-stack">
                    <form onSubmit={handleSearch} className="ws-actions ws-library-search">
                        <Query value={inputVal} placeholder="Search lectures by subject" onChange={text => { setInputVal(text); setInvalidSearch(false); }} />
                        <button className="ws-btn ws-primary"><Search />Search</button>
                    </form>
                    <div className="ws-actions">
                        {chips.map(chip => <button key={chip} className="ws-btn" aria-pressed={chip === activeChip} onClick={() => handleChip(chip)}>{chip}</button>)}
                    </div>
                </Panel>
                {loading ? <StudentLoading inline /> :
                    invalidSearch ? <Panel><Empty title="Choose an exam subject">Try History, Physics or Reasoning.</Empty></Panel> :
                    error ? <Panel><Empty title="Could not load videos">{error}<button className="ws-btn" onClick={() => fetchVideos(query)}>Try again</button></Empty></Panel> :
                    !videos.length && <Panel><Empty icon={Video} title="No videos found">Search a different subject.</Empty></Panel>}
                {/* Video grid */}
                {!loading && videos.length > 0 && (
                    <>
                        <div className="ws-videos">
                            {videos.map(vid => (
                                <VideoCard key={vid.id} vid={vid} onPlay={() => setPlayerVid(vid.id)} />
                            ))}
                        </div>
                        {nextPage && (
                            <div style={{ textAlign: 'center', marginTop: 28 }}>
                                <button onClick={loadMore} disabled={loadingMore} style={{
                                    display: 'inline-flex', alignItems: 'center', gap: 7,
                                    padding: '11px 28px', borderRadius: 12,
                                    background: loadingMore ? '#f1f2f5' : '#FFFFFF',
                                    border: '1.5px solid #d9dae0', color: '#786D62', fontSize: 13, fontWeight: 700,
                                    cursor: loadingMore ? 'not-allowed' : 'pointer', fontFamily: "'DM Sans',sans-serif",
                                }}>
                                    {loadingMore
                                        ? <><IoRefreshOutline size={16} style={{ animation: 'spin 1s linear infinite' }} /> Loading...</>
                                        : <><IoChevronDownOutline size={16} /> Load More</>}
                                </button>
                                <style>{`@keyframes spin { from{transform:rotate(0)} to{transform:rotate(360deg)} }`}</style>
                            </div>
                        )}
                    </>
                )}
            </div>

            {/* Player modal */}
            {playerVid && (
                <div onClick={() => setPlayerVid(null)} style={{
                    position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(0,0,0,0.82)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16,
                }}>
                    <div onClick={e => e.stopPropagation()} style={{
                        width: '100%', maxWidth: 860, background: '#11131e',
                        borderRadius: 18, overflow: 'hidden', boxShadow: '0 24px 80px rgba(0,0,0,0.6)',
                    }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 16px', borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                <IoPlayCircle size={20} color="#FF0000" />
                                <span style={{ fontSize: 13, color: 'rgba(255,255,255,0.7)', fontFamily: "'DM Sans',sans-serif" }}>
                                    Study Lecture
                                </span>
                            </div>
                            <button onClick={() => setPlayerVid(null)} style={{
                                background: 'rgba(255,255,255,0.1)', border: 'none', borderRadius: 8,
                                padding: '6px 8px', cursor: 'pointer', color: '#fff', display: 'flex', alignItems: 'center',
                            }}>
                                <IoCloseOutline size={18} />
                            </button>
                        </div>
                        <div style={{ position: 'relative', paddingBottom: '56.25%', height: 0 }}>
                            <iframe
                                src={`https://www.youtube.com/embed/${playerVid}?autoplay=1&rel=0`}
                                title="Study Lecture"
                                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                                allowFullScreen
                                style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', border: 'none' }}
                            />
                        </div>
                        <div style={{ padding: '10px 16px', textAlign: 'right' }}>
                            <a href={`https://www.youtube.com/watch?v=${playerVid}`} target="_blank" rel="noopener noreferrer"
                                style={{ fontSize: 12, color: 'rgba(255,255,255,0.5)', textDecoration: 'none', fontFamily: "'DM Sans',sans-serif" }}>
                                Open in YouTube
                            </a>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

function VideoCard({ vid, onPlay }) {
    const dur = parseDuration(vid.duration);
    return (
        <button className="ws-panel ws-video" onClick={onPlay}>
            <div>
                {vid.thumbnail && <img src={vid.thumbnail} alt="" loading="lazy" />}
                <PlayCircle />
                <span>{vid.seconds >= 3600 && 'Full lecture · '}{dur}</span>
            </div>
            <b>{vid.title}</b>
            <p>{vid.channel}</p>
            <p>{[Number(vid.viewCount) > 0 && fmtViews(vid.viewCount) + ' views', fmtDate(vid.publishedAt)].filter(Boolean).join(' · ')}</p>
        </button>
    );
}

export default function VideoLearning() {
    const { user } = useAuth();
    const [lang, setLang] = useState('hi');
    const [exam, setExam] = useState(user?.examTarget || 'generic');
    const [watching, setWatching] = useState(false);
    const [search, setSearch] = useState('');
    const matches = ALL_EXAMS.filter(e => (e.label + ' ' + e.group).toLowerCase().includes(search.trim().toLowerCase()));
    if (watching) return <VideoScreen lang={lang} exam={exam} onBack={() => setWatching(false)} />;
    return (
        <div className="al-page">
            <PageHeading>
                <Select label="Lecture language" value={lang} onChange={setLang}>
                    <option value="hi">हिन्दी · Hindi</option><option value="en">English</option>
                </Select>
            </PageHeading>
            <Panel title="Choose an exam" actions={<Query placeholder="Find your exam" value={search} onChange={setSearch} />}>
                {matches.length ? <div className="ws-exams">
                    {matches.map(e =>
                        <button key={e.value} onClick={() => { setExam(e.value); setWatching(true); }}>
                            <span><small className="ws-caption">{e.group}</small><b>{e.label}</b></span><PlayCircle />
                        </button>)}
                </div> : <Empty title="No matching exams">Try another name or exam group.</Empty>}
            </Panel>
        </div>
    );
}
