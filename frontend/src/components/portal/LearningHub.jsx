import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Bell, ChevronRight, Globe, Newspaper, Search, Sparkles } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { learningTitle } from './Overview';
import books from './art/books.webp';
import notes from './art/notes.webp';
import videos from './art/videos.webp';

const art = { books, notes, videos };
const prep = [
    ['current-affairs', 'Current affairs', Globe],
    ['newspaper', 'Newspaper', Newspaper],
    ['exam-alerts', 'Exam alerts', Bell],
];

function ToolList({ heading, items }) {
    if (!items.length) return null;
    return (
        <section>
            <h2>{heading}</h2>
            <div className="al-card al-tools">
                {items.map(({ id, label, icon: Icon, action, link, _isNew }) => {
                    const content = <><Icon />{label}{_isNew && <small>New</small>}<ChevronRight /></>;
                    return action ? <button key={id} onClick={action}>{content}</button>
                        : <Link key={id} to={link}>{content}</Link>;
                })}
            </div>
        </section>
    );
}

export default function LearningHub({ resources, actions, ai, insight }) {
    const [query, setQuery] = useState('');
    const { language } = useLanguage();
    const term = query.trim().toLowerCase();
    const matches = card => [card.label, card.desc, learningTitle(card, language), card.id.replaceAll('-', ' ')]
        .some(text => text?.toLowerCase().includes(term));
    const mock = resources.find(card => card.id === 'mock-test' && matches(card));
    const categories = resources.filter(card => art[card.id] && matches(card));
    const exams = prep.filter(([id]) => actions[id] && matches(actions[id]))
        .map(([id, label, icon]) => ({ ...actions[id], label, icon }));
    const tools = ai.filter(matches);
    return (
        <div className="al-hub">
            <div className="al-row al-hub-head">
                <h1>Study resources</h1>
                <label>
                    <Search />
                    <input type="search" placeholder="Search resources" aria-label="Search resources"
                        value={query} onChange={event => setQuery(event.target.value)} />
                </label>
            </div>
            {mock && (
                <section className="al-study">
                    <div className="al-kicker"><Sparkles /> AI mock test</div>
                    <h2>Practice for your exam</h2>
                    <Link className="al-button al-dark" to={mock.to}>Create mock test <ArrowRight /></Link>
                </section>
            )}
            {categories.length > 0 && (
                <section className="al-categories">
                    {categories.map(card => (
                        <Link className="al-card" to={card.to} key={card.id}>
                            <img src={art[card.id]} alt="" />
                            <div className="al-row">{learningTitle(card, language)} <ArrowRight /></div>
                        </Link>
                    ))}
                </section>
            )}
            <ToolList heading="Exam prep" items={exams} />
            <ToolList heading="AI study tools" items={tools} />
            {insight && tools.some(tool => tool.id === 'ai-readiness') && (
                <Link className="al-card al-insight" to="/student/ai/readiness-score">
                    <strong>Exam readiness · {insight.score}%</strong>
                    <p>{insight.insight}</p>
                </Link>
            )}
            {!mock && !categories.length && !exams.length && !tools.length && (
                <p role="status">{term ? 'No matching resources. Try another search.' : 'No resources available yet.'}</p>
            )}
        </div>
    );
}
