import { createContext, useCallback, useContext, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation } from 'react-router-dom';
import { AlertCircle, CheckCircle2, CircleHelp, X } from 'lucide-react';
import './student-dialog.css';

// The popup lives in the top layer even when a parent is animated or clipped.
export function StudentDialog({ title, description, icon: Icon, onClose, children, footer, busy, size = '', tone = '', className = '', bodyKey, closeLabel = 'Close' }) {
    const ref = useRef(null);
    const titleId = useId();
    useLayoutEffect(() => {
        const dialog = ref.current;
        dialog.showModal();
        const initial = dialog.querySelector('[data-initial-focus]');
        initial?.focus();
        return () => dialog.close();
    }, []);
    const close = () => { if (!busy) onClose?.(); };
    return createPortal(
        <dialog ref={ref} aria-labelledby={titleId} className={['al-ui', 'sd-dialog', size, tone, className].join(' ')}
            onCancel={e => { e.preventDefault(); close(); }}
            onClick={e => { e.stopPropagation(); if (e.target === ref.current) close(); }}>
            <div className="sd-window">
                <header className="sd-header">
                    {Icon && <span aria-hidden="true"><Icon /></span>}
                    <div><h2 id={titleId}>{title}</h2>{description && <p>{description}</p>}</div>
                    {onClose && <button type="button" className="sd-close" aria-label={closeLabel} disabled={busy} onClick={close}><X /></button>}
                </header>
                <div className="sd-body" key={bodyKey}>{children}</div>
                {footer && <footer className="sd-footer">{footer}</footer>}
            </div>
        </dialog>, document.body
    );
}

export function useCloseAfterSuccess(success, onClose, delay) {
    const close = useRef(onClose);
    useLayoutEffect(() => { close.current = onClose; }, [onClose]);
    useEffect(() => {
        if (!success) return;
        const timer = setTimeout(() => close.current(), delay);
        return () => clearTimeout(timer);
    }, [success, delay]);
}

export function Busy({ children }) {
    return <span role="status" className="sd-busy"><span aria-hidden="true" />{children}</span>;
}

export function Notice({ children, error, onClose }) {
    // A native modal covers the entire document. Keep feedback visible even
    // when the form that generated it closes in the same render.
    const [host, setHost] = useState(document.body);
    useLayoutEffect(() => {
        if (!children) return;
        const update = () => setHost(Array.from(document.querySelectorAll('dialog[open]')).at(-1) || document.body);
        const observer = new MutationObserver(update);
        observer.observe(document.body, { childList: true });
        update();
        return () => observer.disconnect();
    }, [children]);
    if (!children) return null;
    const Icon = error ? AlertCircle : CheckCircle2;
    return createPortal(<div className={'al-ui sd-notice' + (error ? ' is-error' : '')} role={error ? 'alert' : 'status'}>
        <Icon /><span>{children}</span>
        {onClose && <button type="button" className="sd-close" aria-label="Dismiss" onClick={onClose}><X /></button>}
    </div>, host);
}

export function Details({ rows }) {
    return <dl className="sd-details">{rows.filter(([,v]) => v != null && v !== '' && v !== false).map(([label, value]) =>
        <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>;
}

export function Language({ value, onChange }) {
    return <div role="group" aria-label="Language" className="sd-switch">
        <button type="button" aria-pressed={value === 'en'} onClick={() => onChange('en')}>English</button>
        <button type="button" lang="hi" aria-pressed={value === 'hi'} onClick={() => onChange('hi')}>हिन्दी</button>
    </div>;
}

const PromptContext = createContext(null);
export const useStudentPrompt = () => useContext(PromptContext);

export function StudentPrompts({ children }) {
    const [prompt, setPrompt] = useState(null);
    const [message, setMessage] = useState(null);
    const pending = useRef(null);
    const { pathname } = useLocation();
    const respond = useCallback(value => {
        pending.current?.(value);
        pending.current = null;
        setPrompt(null);
    }, []);
    useEffect(() => {
        setMessage(null);
        respond(false);
        return () => { pending.current?.(false); pending.current = null; };
    }, [pathname, respond]);
    const ask = useCallback((title, text, action, danger = true) => new Promise(resolve => {
        pending.current?.(false);
        pending.current = resolve;
        setPrompt({ title, text, action, danger });
    }), []);
    const notify = useCallback((text, error = true) => setMessage({ text, error }), []);
    useEffect(() => {
        if (!message) return;
        const id = setTimeout(() => setMessage(null), 5500);
        return () => clearTimeout(id);
    }, [message]);
    return <PromptContext.Provider value={{ ask, notify }}>
        {children}
        {message && <Notice error={message.error} onClose={() => setMessage(null)}>{message.text}</Notice>}
        {prompt && <StudentDialog title={prompt.title} icon={prompt.danger ? AlertCircle : CircleHelp}
            tone={prompt.danger ? 'danger' : ''} size="small" onClose={() => respond(false)}
            footer={<>
                <button className="sd-btn" data-initial-focus onClick={() => respond(false)}>Cancel</button>
                <button className={'sd-btn ' + (prompt.danger ? 'danger' : 'primary')} onClick={() => respond(true)}>{prompt.action}</button>
            </>}>
            <p>{prompt.text}</p>
        </StudentDialog>}
    </PromptContext.Provider>;
}
