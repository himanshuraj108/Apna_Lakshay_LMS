import './staff.css';

export function StaffLoading({ inline = false }) {
    return <div className={'sa-loading' + (inline ? '' : ' sa-startup')} role="status">
        <span className="sr-only">Loading workspace…</span>
        {!inline && <div className="sa-ghost-nav" aria-hidden="true">{Array.from({ length: 8 }, (_, i) => <i key={i} />)}</div>}
        <div className="sa-ghost-body" aria-hidden="true">
            <i /><div><i /><i /><i /></div>
            <section>{Array.from({ length: 6 }, (_, i) => <div key={i}><i /><i /><i /></div>)}</section>
        </div>
    </div>;
}
