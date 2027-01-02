import { useEffect, useRef, useState } from 'react';
import { ZoomIn, ZoomOut } from 'lucide-react';

export default function PaperPreview({ children }) {
    const frame = useRef(null);
    const [scale, setScale] = useState(1);
    const [expanded, setExpanded] = useState(false);

    useEffect(() => {
        const paper = frame.current.querySelector('#admission-form-preview, #payment-receipt-preview');
        if (!paper) return;
        const observer = new ResizeObserver(([entry]) => {
            if (paper.offsetWidth) setScale(Math.min(1, entry.contentRect.width / paper.offsetWidth));
        });
        observer.observe(frame.current);
        return () => observer.disconnect();
    }, []);

    return (
        <>
            {scale < 1 && (
                <button className="ws-link pf-zoom" type="button" onClick={() => setExpanded(!expanded)}>
                    {expanded ? <><ZoomOut size={18} />Fit to screen</> : <><ZoomIn size={18} />View full size</>}
                </button>
            )}
            <div className="pf-paper" ref={frame} style={{ '--paper-scale': expanded ? 1 : scale }}>
                {children}
            </div>
        </>
    );
}
