import { useLocation } from 'react-router-dom';
import { studentPages, studentPath } from './studentPages';
import './portal.css';
import './student.css';

function Blocks({ count }) {
    return Array.from({ length: count }, (_, i) => <i key={i} />);
}

export function StudentLoading({ variant, inline = false, message }) {
    const path = studentPath(useLocation().pathname);
    const layout = variant || studentPages[path]?.[2] || 'list';
    const dashboard = layout === 'dashboard';
    return (
        <div role="status" aria-live="polite" className={'al-loading' + (inline ? '' : ' al-page')}>
            <span className="sr-only">{message || `Loading ${studentPages[path]?.[0] || 'content'}…`}</span>
            {!inline && layout !== 'chat' && <div aria-hidden="true" className="al-ghost-title"><i /><i /></div>}
            {(dashboard || layout === 'stats') && <div aria-hidden="true" className="al-ghost-stats"><Blocks count={4} /></div>}
            <div aria-hidden="true" className={'al-ghost-' + layout}>
                <Blocks count={({ dashboard: 2, split: 2, shelf: 8, compact: 2, form: 3, map: 40, chat: 4 })[layout] || 5} />
            </div>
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
