import { useEffect, useState } from 'react';
import { ArrowRight, Printer } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import LibraryPage from '../../components/public/LibraryPage';
import './policies.css';

const email = 'apnalakshaylms@gmail.com';

function Text({ children }) {
    const [before, after] = children.split(email);
    return <p>{before}{after != null && <><a href={'mailto:' + email}>{email}</a>{after}</>}</p>;
}

export default function PolicyPage({ title, sections, introduction, closing, related }) {
    const { hash } = useLocation();
    const [active, setActive] = useState(sections[0].num);
    useEffect(() => {
        const nodes = sections.map(({ num }) => document.getElementById('section-' + num));
        function trackSection() {
            const atEnd = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2;
            // Short sections at the bottom may be unable to scroll all the way to the top.
            const target = nodes.findIndex(node => '#' + node.id === hash && node.getBoundingClientRect().top >= 0);
            const current = atEnd ? (target >= 0 ? target : nodes.length - 1) : nodes.reduce((last, node, i) =>
                node.getBoundingClientRect().top <= 90 ? i : last, 0);
            setActive(sections[current].num);
        }
        trackSection();
        window.addEventListener('scroll', trackSection, { passive: true });
        return () => window.removeEventListener('scroll', trackSection);
    }, [sections, hash]);

    useEffect(() => {
        if (hash) document.getElementById(hash.slice(1))?.scrollIntoView();
    }, [hash]);

    return (
        <LibraryPage className="lib-policy" title={title}>
            <div className="lib-intro">
                <h1>{title}</h1>
                <Link className="lib-link" to={related.to}>{related.title}<ArrowRight /></Link>
            </div>
            <div className="lib-reader">
                <aside className="ws-panel">
                    <h2>On this page</h2>
                    <nav aria-label="On this page">
                        {sections.map(section => (
                            <a key={section.num} href={'#section-' + section.num}
                                aria-current={active === section.num ? 'location' : undefined}>
                                <span>{section.num}</span>{section.title}
                            </a>
                        ))}
                    </nav>
                    <button className="ws-btn" onClick={() => window.print()}><Printer />Print or save PDF</button>
                </aside>
                <article className="ws-panel">
                    <p>{introduction}</p>
                    {sections.map(({ num, title: heading, content, list }) => (
                        <section id={'section-' + num} key={num}>
                            <h2><span>{num}</span>{heading}</h2>
                            {content && <Text>{content}</Text>}
                            {list && <ul>
                                {list.map(item => typeof item === 'string' ? <li key={item}>{item}</li> :
                                    <li key={item.label}><strong>{item.label}</strong> {item.desc}</li>)}
                            </ul>}
                        </section>
                    ))}
                    {closing && <Text>{closing}</Text>}
                    <Link className="lib-link" to="/contact">Contact the library <ArrowRight /></Link>
                </article>
            </div>
        </LibraryPage>
    );
}
