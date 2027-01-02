import { useEffect, useRef, useState } from 'react';
import { Download, Maximize, Minimize } from 'lucide-react';
import { QRCodeCanvas } from 'qrcode.react';
import Brand from '../../components/portal/Brand';
import { Heading, Tag } from './StaffUI';

export default function StaffKiosk({ qrData, lastUpdated, loading, retry, download }) {
    const screen = useRef(null);
    const [full, setFull] = useState(false);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    useEffect(() => {
        const sync = () => setFull(document.fullscreenElement === screen.current);
        document.addEventListener('fullscreenchange', sync);
        return () => document.removeEventListener('fullscreenchange', sync);
    }, []);
    async function toggle() {
        setError('');
        try {
            if (full) await document.exitFullscreen();
            else await screen.current.requestFullscreen();
        } catch { setError('Full screen is unavailable on this device.'); }
    }
    async function save(language) {
        setSaving(true);
        setError('');
        try { await download(language); }
        catch { setError('Couldn’t create the PDF. Please try again.'); }
        finally { setSaving(false); }
    }
    return <div className="sa-kiosk">
        <Heading title="QR kiosk" text="Display this code at the entrance or print an A5 poster." />
        <section className="sa-panel" ref={screen}>
            <Brand />
            <h2>Scan to check in or out</h2>
            {loading ? <div role="status">Loading QR code…</div> : qrData ? <>
                <div className="sa-qr">
                    <QRCodeCanvas id="kiosk-qr" value={qrData} size={540} level="H" title="Attendance QR code" style={{ width: '100%', height: 'auto' }} />
                </div>
                <Tag tone="good">{import.meta.env.VITE_KIOSK_ID || 'SYS-01'} · Updated {lastUpdated.toLocaleTimeString('en-IN')}</Tag>
                {document.fullscreenEnabled && <button className="sa-btn" onClick={toggle}>
                    {full ? <><Minimize />Exit full screen</> : <><Maximize />Full screen</>}
                </button>}
            </> : <>
                <p role="alert">Couldn’t load the QR code.</p>
                <button className="sa-btn" onClick={retry}>Try again</button>
            </>}
            {error && <div className="sa-error" role="alert">{error}</div>}
        </section>
        <div className="sa-actions">
            {['en','hi'].map(lang => <button key={lang} disabled={loading || !qrData || saving} className="sa-btn" onClick={() => save(lang)}>
                <Download />{lang === 'en' ? 'English PDF' : 'हिंदी PDF'}
            </button>)}
        </div>
    </div>;
}
