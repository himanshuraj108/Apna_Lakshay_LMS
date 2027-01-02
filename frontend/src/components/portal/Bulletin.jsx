import { useEffect, useState } from 'react';
import { ArrowUpRight, Newspaper, RefreshCw } from 'lucide-react';
import api from '../../utils/api';
import { PageHeading } from './StudentWorkspace';
import { Badge, Panel, Select, Tabs, Query, Empty, Results } from './WorkspaceUI';
import { StudentLoading } from './StudentLoading';

const topics = [['all', 'All'], ['india', 'India'], ['world', 'World'], ['economy', 'Economy'],
    ['science', 'Science'], ['sports', 'Sports'], ['govt', 'Government']];
const sources = ['All', 'UPSC', 'SSC', 'IBPS', 'NTA'].map(id => [id, id]);

export default function Bulletin({ alerts = false, renderQuiz }) {
    const [lang, setLang] = useState('en');
    const [filter, setFilter] = useState(alerts ? 'All' : 'all');
    const [query, setQuery] = useState('');
    const [items, setItems] = useState([]);
    const [error, setError] = useState(false);
    const [loading, setLoading] = useState(true);
    const [revision, setRevision] = useState(0);
    useEffect(() => {
        let active = true;
        setLoading(true);
        setError(false);
        const path = alerts ? 'exam-alerts' : 'current-affairs';
        api.get('/student/' + path + '?lang=' + lang).then(({ data }) => {
            if (active) setItems(data.data || []);
        }).catch(() => { if (active) setError(true); })
            .finally(() => { if (active) setLoading(false); });
        return () => { active = false; };
    }, [alerts, lang, revision]);
    const visible = items.filter(item => {
        const selected = filter.toLowerCase() === 'all' || filter === (alerts ? item.source : item.category);
        return selected && [item.title, item.source, item.description].join(' ').toLowerCase().includes(query.trim().toLowerCase());
    });
    const refresh = () => setRevision(v => v + 1);
    return <div className="al-page al-reading">
        <PageHeading>
            <Select label="Language" value={lang} onChange={value => { setLang(value); setQuery(''); }}>
                <option value="en">English</option><option value="hi">हिन्दी</option>
            </Select>
            <button onClick={refresh} aria-label="Refresh" disabled={loading}><RefreshCw />Refresh</button>
        </PageHeading>
        <Panel>
            <Tabs label={alerts ? 'Source' : 'News topic'} items={alerts ? sources : topics} value={filter} onChange={setFilter} />
            <div className="ws-toolrow">
                <Query placeholder={alerts ? 'Search exam notices' : 'Search headlines or sources'} value={query} onChange={setQuery} />
                {!loading && !error && <span className="ws-muted">{visible.length} {alerts ? 'notices' : 'articles'}</span>}
            </div>
            {loading ? <StudentLoading inline /> : error ?
                <Empty title="Couldn’t load updates"><button className="ws-btn" onClick={refresh}>Try again</button></Empty> :
                !visible.length ? <Empty title="No matching updates" icon={Newspaper}>Try another filter or check back later.</Empty> :
                <Results key={query + filter + lang} rows={visible}>{rows =>
                    <div className="ws-list ws-bulletins">
                        {rows.map(item => (
                            <article key={item.id || item.link || item.title} className="ws-pad">
                                <div className="ws-actions ws-caption">
                                    <Badge tone={alerts ? 'info' : ''}>{alerts ? item.source : item.categoryName || item.category}</Badge>
                                    {alerts ? item.category : item.source}
                                    {item.pubDate && <time>{new Date(item.pubDate).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</time>}
                                </div>
                                <h2><a href={item.link} target="_blank" rel="noopener noreferrer">{item.title} <ArrowUpRight /></a></h2>
                                {item.description && <p className="ws-muted">{item.description}</p>}
                                {renderQuiz?.(item)}
                            </article>
                        ))}
                    </div>
                }</Results>}
        </Panel>
    </div>;
}
