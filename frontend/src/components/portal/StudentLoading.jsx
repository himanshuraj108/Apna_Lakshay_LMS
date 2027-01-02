import { useLocation } from 'react-router-dom';
import { studentPages, studentPath } from './studentPages';
import './portal.css';
import './student.css';

function Blocks({ count }) {
    return Array.from({ length: count }, (_, i) => <i key={i} />);
}

function Records() {
    return <div className="al-ghost-rows">
        {Array.from({ length: 6 }, (_, i) => (
            <div key={i}><i /><i /><i /><i /></div>
        ))}
    </div>;
}

function Placeholder({ layout }) {
    if (layout === 'stats' || layout === 'list') return <Records />;
    if (layout === 'form' || layout === 'split') {
        return <div className="al-ghost-columns">
            {layout === 'form' ? <div className="al-ghost-fields"><Blocks count={5} /></div> : <Records />}
            <div className="al-ghost-fields"><Blocks count={3} /></div>
        </div>;
    }
    if (layout === 'chat') {
        return <div className="al-ghost-conversation">
            <i />
            <div className="al-ghost-chat"><Blocks count={3} /></div>
            <i />
        </div>;
    }
    return <div className={'al-ghost-' + layout}>
        <Blocks count={({ dashboard: 2, shelf: 8, compact: 2, map: 40 })[layout] || 5} />
    </div>;
}

export function StudentLoading({ variant, inline = false, message }) {
    const path = studentPath(useLocation().pathname);
    const layout = variant || studentPages[path]?.[2] || 'list';
    const dashboard = layout === 'dashboard';
    const profile = path === 'profile' && !variant && !inline;
    return (
        <div role="status" aria-live="polite" className={'al-loading' + (inline ? '' : ' al-page')}>
            <span className="sr-only">{message || `Loading ${studentPages[path]?.[0] || 'content'}…`}</span>
            {profile && <div aria-hidden="true" className="al-ghost-profile"><i /><i /><i /><i /></div>}
            {!profile && !inline && layout !== 'chat' && (
                <div aria-hidden="true" className={'al-ghost-title' + (dashboard ? '' : ' ws-ghost-heading')}><i /><i /></div>
            )}
            {(dashboard || layout === 'stats') && <div aria-hidden="true" className="al-ghost-stats"><Blocks count={4} /></div>}
            <div aria-hidden="true" className="al-ghost-body"><Placeholder layout={layout} /></div>
            {dashboard && <div aria-hidden="true" className="al-ghost-stats"><Blocks count={4} /></div>}
        </div>
    );
}

export function StudentStartup() {
    return (
        <div className="al-ui al-shell">
            <div aria-hidden="true" className="al-desktop al-side al-ghost-side"><Blocks count={11} /></div>
            <div><div className="al-header" /><StudentLoading /></div>
        </div>
    );
}
