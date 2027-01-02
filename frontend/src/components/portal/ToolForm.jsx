import { ChevronRight, History, Sparkles } from 'lucide-react';
import { Empty, Panel, shortDate } from './WorkspaceUI';
import { StudentLoading } from './StudentLoading';

export default function ToolForm({ title, cta, error, submit, disabled, children, history, loading, open, fallback }) {
    return (
        <div className="ws-layout">
            <Panel title={title}>
                <form className="ws-stack ws-pad" onSubmit={event => { event.preventDefault(); submit(); }}>
                    {children}
                    {error && <p role="alert" className="text-red-700">{error}</p>}
                    <div className="ws-actions justify-end">
                        <button className="ws-btn ws-primary" disabled={disabled}><Sparkles />{cta}</button>
                    </div>
                </form>
            </Panel>
            <Panel title="Recent results" actions={<History />}>
                {loading ? <StudentLoading inline variant="compact" message="Loading history…" /> :
                    !history.length ? <Empty icon={History} title="No results yet">Your previous work will appear here.</Empty> :
                    <div className="ws-list ws-history">{history.map(item =>
                        <button className="ws-line" key={item._id || item.createdAt} onClick={() => open(item.payload)}>
                            <span>
                                <strong className="line-clamp-2">{item.payload?.title || item.payload?.summary || item.details || fallback}</strong>
                                <time className="ws-caption">{shortDate(item.createdAt)}</time>
                            </span>
                            <ChevronRight />
                        </button>)}</div>}
            </Panel>
        </div>
    );
}
