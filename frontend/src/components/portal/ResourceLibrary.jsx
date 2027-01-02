import { useEffect, useState } from 'react';
import { ArrowUpRight, BookOpen, Download, FileText, Library, Search, Star } from 'lucide-react';
import { PageHeading } from './StudentWorkspace';
import { StudentLoading } from './StudentLoading';
import { Badge, Panel, Empty, Query, Select } from './WorkspaceUI';
import api from '../../utils/api';

const exams = [['upsc', 'UPSC / IAS'], ['ssc', 'SSC'], ['banking', 'Banking'], ['nta', 'JEE / NEET'], ['ncert', 'NCERT'], ['rrb', 'RRB / Railway']];
const subjects = [['reasoning', 'Reasoning'], ['english', 'English'], ['gk', 'GK / Current affairs']];
const extra = [['polity', 'Polity'], ['history', 'History'], ['geography', 'Geography'], ['economy', 'Economy']];

function Book({ item }) {
    const [failed, setFailed] = useState(false);
    const info = [item.pageCount && item.pageCount + ' pages', item.publishedDate?.slice(0, 4)].filter(Boolean);
    return <article className="ws-panel ws-book">
        <div className="ws-cover">
            {item.thumbnail && !failed ?
                <img src={item.thumbnail} loading="lazy" alt="" onError={() => setFailed(true)} /> :
                <div><BookOpen /><span>{item.title}</span></div>}
        </div>
        <div>
            <h3>{item.title}</h3>
            {item.authors?.length > 0 && <p className="ws-muted">{item.authors.join(', ')}</p>}
            <div className="ws-actions ws-caption">{info.join(' · ')}
                {!!item.rating && <span className="ws-pair"><Star />{Number(item.rating).toFixed(1)}</span>}
            </div>
            {item.description && <details><summary>About this book</summary><p>{item.description}</p></details>}
            {item.previewLink ? <a href={item.previewLink} target="_blank" rel="noopener noreferrer" className="ws-link">
                Preview book <ArrowUpRight /></a> : <span className="ws-caption">Preview unavailable</span>}
        </div>
    </article>;
}

function Note({ item }) {
    return <article className="ws-note">
        <span className="ws-symbol"><FileText /></span>
        <div className="min-w-0">
            <h3>{item.title}</h3>
            <p className="ws-caption">{[item.author, item.year, item.downloads > 0 && item.downloads.toLocaleString('en-IN') + ' downloads'].filter(Boolean).join(' · ')}</p>
            {item.description && <p className="ws-muted line-clamp-2">{item.description}</p>}
            <div className="ws-actions">{item.hasPdf && <Badge tone="bad">PDF</Badge>}
                {item.subjects?.slice(0, 3).map(s => <Badge key={s}>{s}</Badge>)}</div>
        </div>
        <div className="ws-actions">
            {item.detailUrl && <a href={item.detailUrl} target="_blank" rel="noopener noreferrer" className="ws-btn">View <ArrowUpRight /></a>}
            {item.downloadUrl && <a href={item.downloadUrl} target="_blank" rel="noopener noreferrer" className="ws-btn ws-primary"><Download />Download</a>}
        </div>
    </article>;
}

export default function ResourceLibrary({ type }) {
    const books = type === 'books';
    const topics = books ? subjects : [...extra, ...subjects];
    const [lang, setLang] = useState('en');
    const [category, setCategory] = useState('upsc');
    const [draft, setDraft] = useState('');
    const [term, setTerm] = useState('');
    const [items, setItems] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(false);
    const [retry, setRetry] = useState(0);
    const [order, setOrder] = useState('default');
    useEffect(() => {
        let active = true;
        setLoading(true);
        setError(false);
        const params = new URLSearchParams({ limit: '20', lang });
        if (term) params.set('q', term);
        else params.set('category', category);
        api.get('/student/' + type + '?' + params).then(res => {
            if (active) setItems(res.data.data || []);
        }).catch(() => { if (active) setError(true); })
            .finally(() => { if (active) setLoading(false); });
        return () => { active = false; };
    }, [type, category, lang, term, retry]);

    const choose = id => { setDraft(''); setTerm(''); setCategory(id); };
    const topic = [...exams, ...topics].find(([id]) => id === category)?.[1];
    const sorted = order === 'title' ? [...items].sort((a, b) => a.title.localeCompare(b.title)) : items;
    const options = values => values.map(([key, label]) => <option key={key} value={key}>{label}</option>);
    const menu = values => values.map(([key, label]) => <button key={key} aria-pressed={!term && key === category} onClick={() => choose(key)}>{label}</button>);

    return <div className="al-page">
        <PageHeading><Select label="Language" value={lang} onChange={setLang}>
            <option value="en">English</option><option value="hi">हिन्दी</option>
        </Select></PageHeading>
        <div className="ws-catalog">
            <aside className="ws-stack">
                <Panel className="ws-menu">
                    <h2 className="ws-label">Exams</h2>{menu(exams)}
                    <h2 className="ws-label">Subjects</h2>{menu(topics)}
                </Panel>
                <Select label="Browse by exam or subject" value={term ? '' : category} onChange={choose}>
                    <option disabled value="">Browse categories</option>
                    <optgroup label="Exams">{options(exams)}</optgroup>
                    <optgroup label="Subjects">{options(topics)}</optgroup>
                </Select>
            </aside>
            <div className="ws-stack">
                <form className="ws-actions ws-library-search" onSubmit={event => { event.preventDefault(); setTerm(draft.trim()); }}>
                    <Query placeholder={books ? 'Search books, authors or topics' : 'Search notes or subjects'} value={draft}
                        onChange={text => { setDraft(text); if (!text) setTerm(''); }} />
                    <button className="ws-btn ws-primary"><Search /> Search</button>
                </form>
                <div className="ws-row">
                    <h2 className="ws-title">{term ? 'Results for “' + term + '”' : topic} {!loading && !error && <Badge>{items.length}</Badge>}</h2>
                    <Select label="Sort results" value={order} onChange={setOrder}>
                        <option value="default">Relevance</option><option value="title">Title A–Z</option>
                    </Select>
                </div>
                {loading ? <StudentLoading inline variant={books ? 'shelf' : 'list'} /> : error ?
                    <Panel><Empty title={'Could not load ' + type}><button className="ws-btn" onClick={() => setRetry(n => n + 1)}>Try again</button></Empty></Panel> :
                    !items.length ? <Panel><Empty icon={Library} title={'No ' + type + ' found'}>Try another topic, language or keyword.</Empty></Panel> :
                    <div className={books ? 'ws-books' : 'ws-panel ws-list'}>
                        {sorted.map((item, i) => books ? <Book key={item.id || item.title + i} item={item} /> : <Note key={item.id || item.title + i} item={item} />)}
                    </div>}
            </div>
        </div>
    </div>;
}
