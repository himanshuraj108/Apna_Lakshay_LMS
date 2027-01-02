import { useState } from 'react';
import { ChevronDown, Inbox, Search, X, ArrowLeft, ArrowRight } from 'lucide-react';

export function Panel({ title, actions, className = '', children }) {
    return <section className={'ws-panel ' + className}>
        {(title || actions) && <div className="ws-bar"><h2>{title}</h2>{actions}</div>}
        {children}
    </section>;
}

export function Tabs({ label, items, value, onChange }) {
    return <div role="group" aria-label={label} className="ws-tabs">
        {items.map(([id, name, count]) => <button type="button" key={id}
            aria-pressed={id === value} onClick={() => onChange(id)}>
            {name}{count != null && <span>{count}</span>}
        </button>)}
    </div>;
}

export function Query({ value, onChange, placeholder, ...rest }) {
    return <div className="ws-query">
        <Search /><input type="search" aria-label={placeholder} placeholder={placeholder}
            value={value} onChange={event => onChange(event.target.value)} {...rest} />
        {value && <button type="button" aria-label="Clear search" onClick={() => onChange('')}><X /></button>}
    </div>;
}

export function Select({ label, value, onChange, children }) {
    return <label className="ws-select"><select aria-label={label} value={value}
        onChange={event => onChange(event.target.value)}>{children}</select><ChevronDown /></label>;
}

export function Empty({ icon: Icon = Inbox, title, children }) {
    return <div className="ws-empty"><Icon /><strong>{title}</strong>{children}</div>;
}

export function Metrics({ items }) {
    return <dl className="ws-metrics">{items.map(([label, value, Icon, description]) =>
        <div key={label}>
            <dt><Icon />{label}</dt>
            <dd>{value}</dd>
            {description && <dd className="ws-caption">{description}</dd>}
        </div>)}</dl>;
}

export function Badge({ tone = '', children }) {
    return <span className={'ws-badge ' + tone}>{children}</span>;
}

export function Results({ rows, children, pageSize = 10 }) {
    const [index, setIndex] = useState(0);
    const last = Math.max(0, Math.ceil(rows.length / pageSize) - 1);
    const current = Math.min(index, last);
    const start = current * pageSize;
    return <>
        {children(rows.slice(start, start + pageSize))}
        {last > 0 && <div className="ws-pages">
            <span>{start + 1}–{Math.min(start + pageSize, rows.length)} of {rows.length}</span>
            <button className="ws-btn" aria-label="Previous page" disabled={!current} onClick={() => setIndex(current - 1)}><ArrowLeft /></button>
            <button className="ws-btn" aria-label="Next page" disabled={current === last} onClick={() => setIndex(current + 1)}><ArrowRight /></button>
        </div>}
    </>;
}

export function shortDate(value) {
    if (!value || Number.isNaN(Date.parse(value))) return '—';
    return new Date(value).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' });
}
