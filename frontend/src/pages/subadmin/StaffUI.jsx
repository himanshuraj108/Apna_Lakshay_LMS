import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Inbox, RefreshCw, Search, X } from 'lucide-react';
import api from '../../utils/api';
import { StaffLoading } from './StaffLoading';

export function useRecords(path, interval = 0, pausePolling = false) {
    const paused = useRef(pausePolling);
    useEffect(() => { paused.current = pausePolling; }, [pausePolling]);
    const [result, setResult] = useState({});
    const [version, setVersion] = useState(0);
    const [busy, setBusy] = useState(false);
    useEffect(() => {
        if (!path) return;
        const controller = new AbortController();
        let pending = false;
        async function fetchRecords(quiet = false) {
            if (pending) return;
            pending = true;
            if (!quiet) setBusy(true);
            try {
                const { data } = await api.get(path, { signal: controller.signal });
                if (!controller.signal.aborted) setResult({ path, data, updated: new Date() });
            } catch (error) {
                if (!controller.signal.aborted) setResult(previous => ({
                    ...(quiet ? previous : {}), path,
                    error: error.response?.data?.message || 'Couldn’t load the latest records.',
                }));
            } finally {
                if (!controller.signal.aborted) setBusy(false);
                pending = false;
            }
        }
        fetchRecords();
        const timer = interval && setInterval(() => { if (!paused.current) fetchRecords(true); }, interval);
        return () => { controller.abort(); clearInterval(timer); };
    }, [path, version, interval]);
    return {
        ...(path === result.path ? result : {}),
        loading: Boolean(path && (result.path !== path || busy)),
        reload: () => setVersion(v => v + 1),
    };
}

export function useAction() {
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [notice, setNotice] = useState('');
    const lock = useRef(false);
    useEffect(() => {
        if (notice) {
            const timer = setTimeout(() => setNotice(''), 4800);
            return () => clearTimeout(timer);
        }
    }, [notice]);
    async function run(task, done) {
        if (lock.current) return;
        lock.current = true;
        setBusy(true);
        setError('');
        setNotice('');
        try {
            const response = await task();
            const message = done(response?.data);
            if (message) setNotice(message);
        } catch (e) {
            setError(e.response?.data?.message || 'Couldn’t save changes. Check your connection and try again.');
        } finally { lock.current = false; setBusy(false); }
    }
    return { busy, run, error, notice, clear: () => setError('') };
}

export function Feedback({ action }) {
    return action.notice && <div role="status" className="sa-success">{action.notice}</div>;
}

export function Heading({ title, text, source, children }) {
    return <header className="sa-heading">
        <div><h1>{title}</h1>{text && <p>{text}</p>}</div>
        <div className="sa-actions">
            {source && <button className="sa-btn" disabled={source.loading} onClick={source.reload}><RefreshCw />Refresh</button>}
            {children}
        </div>
    </header>;
}

export function Results({ source, children }) {
    if (source.loading) return <StaffLoading inline />;
    if (source.error && !source.data) return <div className="sa-panel sa-empty">
        <p role="alert">{source.error}</p><button className="sa-btn" onClick={source.reload}>Try again</button>
    </div>;
    return <>{source.error && <p className="sa-error" role="alert">{source.error} Showing the last successful update.</p>}{children}</>;
}

export function Dialog({ title, close, action, children, wide = false }) {
    const ref = useRef(null);
    useLayoutEffect(() => {
        const modal = ref.current;
        modal.showModal();
        return () => modal.close();
    }, []);
    const dismiss = () => { if (!action?.busy) { action?.clear(); close(); } };
    return <dialog className={'sa-dialog' + (wide ? ' sa-wide' : '')} ref={ref} aria-label={title}
        onCancel={e => { e.preventDefault(); dismiss(); }} onClick={e => { if (e.target === e.currentTarget) dismiss(); }}>
        <div>
            <header><h2>{title}</h2><button disabled={action?.busy} onClick={dismiss} className="sa-icon" aria-label="Close"><X /></button></header>
            <div className="sa-dialog-body">{children}
                {action?.error && <div role="alert" className="sa-error">{action.error}</div>}
            </div>
        </div>
    </dialog>;
}

export function Submit({ action, label, disabled, danger, onClick }) {
    return <button type={onClick ? 'button' : 'submit'} onClick={onClick}
        className={'sa-btn ' + (danger ? 'sa-danger' : 'sa-primary')} disabled={action.busy || disabled}>
        {action.busy ? 'Saving…' : label}
    </button>;
}

export function Stats({ items }) {
    return <dl className="sa-stats">{items.map(([title, value, Icon, detail]) =>
        <div key={title}><dt>{Icon && <Icon />}{title}</dt><dd>{value ?? '—'}</dd>{detail && <dd>{detail}</dd>}</div>
    )}</dl>;
}

export function SearchBox({ value, set, placeholder = 'Search students' }) {
    return <label className="sa-search"><Search />
        <input type="search" placeholder={placeholder} aria-label={placeholder} value={value} onChange={e => set(e.target.value)} />
    </label>;
}

export function Select({ label, value, set, options }) {
    return <select value={value} aria-label={label} onChange={e => set(e.target.value)}>
        {options.map(([key, name]) => <option key={key} value={key}>{name}</option>)}
    </select>;
}

export function Tabs({ label, items, value, set }) {
    return <div className="sa-tabs" role="group" aria-label={label}>
        {items.map(([key, title, count]) => <button key={key} aria-pressed={value === key} onClick={() => set(key)}>
            {title}{count != null && <span>{count}</span>}
        </button>)}
    </div>;
}

export function Tag({ children, tone = '' }) {
    return <span className={'sa-tag ' + tone}>{children}</span>;
}

export function Facts({ items }) {
    return <dl className="sa-facts">{items.filter(([,v]) => v != null && v !== '').map(([name, value]) =>
        <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>;
}

export function List({ rows, render, empty = 'No matching records', limit = 15, reset = '', className = '' }) {
    const [state, setState] = useState({ page: 0 });
    const page = state.reset === reset ? Math.max(0, Math.min(state.page, Math.ceil(rows.length / limit) - 1)) : 0;
    const start = page * limit;
    if (!rows.length) return <div className="sa-empty"><Inbox />{empty}</div>;
    return <>
        <div className={'sa-list ' + className}>{rows.slice(start, start + limit).map(render)}</div>
        {rows.length > limit && <div className="sa-pager">
            <span>{start + 1}–{Math.min(rows.length, start + limit)} of {rows.length}</span>
            <button className="sa-btn" disabled={!page} onClick={() => setState({ page: page - 1, reset })}><ChevronLeft />Previous</button>
            <button className="sa-btn" disabled={start + limit >= rows.length} onClick={() => setState({ page: page + 1, reset })}>Next<ChevronRight /></button>
        </div>}
    </>;
}
