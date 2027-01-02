import { useState, useEffect } from 'react';
import StaffKiosk from '../subadmin/StaffKiosk';
import { QRCodeCanvas } from 'qrcode.react';
import api from '../../utils/api';
import { Link } from 'react-router-dom';
import { IoRefresh, IoDownload, IoArrowBack, IoWifiOutline, IoTimeOutline } from 'react-icons/io5';
import { motion } from 'framer-motion';
import html2canvas from 'html2canvas';
import { useAuth } from '../../context/AuthContext';

const PAGE_BG = { background: '#FAF6F0' };

const QrKiosk = () => {
    const { user } = useAuth();
    const isSuperAdmin = user?.role !== 'subadmin';
    const [qrData, setQrData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [lastUpdated, setLastUpdated] = useState(new Date());

    const fetchQrToken = async (forceNew = false) => {
        try {
            setLoading(true);
            let response;
            if (forceNew) {
                response = await api.post('/admin/qr/generate');
            } else {
                try {
                    response = await api.get('/admin/qr/token');
                    if (!response.data.token) {
                        response = await api.post('/admin/qr/generate');
                    }
                } catch (err) {
                    response = await api.post('/admin/qr/generate');
                }
            }
            if (response.data.success && response.data.token) {
                setQrData(response.data.token);
                setLastUpdated(new Date());
            }
        } catch (error) {
            console.error('Failed to fetch kiosk QR:', error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchQrToken();
    }, []);

    const handleDownload = async (lang = 'en') => {
        const canvas = document.getElementById('kiosk-qr');
        if (!canvas) return;
        const { jsPDF } = await import('jspdf');
        const qrDataUrl = canvas.toDataURL('image/png');
        const W = 148, H = 210;

        if (lang === 'hi') {
            const template = document.getElementById('hindi-pdf-template');
            if (template) {
                const qrImg = document.getElementById('hindi-template-qr');
                if (qrImg) qrImg.src = qrDataUrl;

                template.style.left = '0';

                try {
                    const canvasHtml = await html2canvas(template, {
                        scale: 2,
                        useCORS: true,
                        backgroundColor: '#0a0c1c'
                    });
                    const imgData = canvasHtml.toDataURL('image/jpeg', 0.95);
                    const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a5' });
                    pdf.addImage(imgData, 'JPEG', 0, 0, W, H);
                    pdf.save(`kiosk_qr_hi_${new Date().getTime()}.pdf`);
                } finally {
                    template.style.left = '-9999px';
                }
                return;
            }
        }

        const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a5' });

        pdf.setFillColor(10, 12, 28);
        pdf.rect(0, 0, W, H, 'F');
        pdf.setFillColor(59, 130, 246);
        pdf.rect(0, 0, W, 2, 'F');

        pdf.setFillColor(59, 130, 246);
        pdf.setGState(pdf.GState({ opacity: 0.07 }));
        pdf.circle(-20, -20, 60, 'F');
        pdf.setFillColor(168, 85, 247);
        pdf.circle(W + 20, H + 20, 60, 'F');
        pdf.setGState(pdf.GState({ opacity: 1 }));

        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(22);
        pdf.setTextColor(255, 255, 255);
        pdf.text('Apna Lakshay Library', W / 2, 22, { align: 'center' });
        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(9);
        pdf.setTextColor(148, 163, 184);
        pdf.text('Smart Attendance System', W / 2, 29, { align: 'center' });
        pdf.setDrawColor(255, 255, 255);
        pdf.setLineWidth(0.2);
        pdf.setGState(pdf.GState({ opacity: 0.15 }));
        pdf.line(20, 33, W - 20, 33);
        pdf.setGState(pdf.GState({ opacity: 1 }));

        const headY = 46;
        const word1 = 'Mark ', word2 = 'Attendance', word3 = ' here';

        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(15);
        const w1 = pdf.getTextWidth(word1);

        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(26); // Make Attendance big
        const w2 = pdf.getTextWidth(word2);

        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(15);
        const w3 = pdf.getTextWidth(word3);

        const totalW = w1 + w2 + w3;
        const startX = (W - totalW) / 2;

        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(15);
        pdf.setTextColor(255, 255, 255);
        // Add a slight y-offset for the smaller text to align the baseline with the big text
        pdf.text(word1, startX, headY);

        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(26);
        pdf.setTextColor(96, 165, 250);
        pdf.text(word2, startX + w1, headY + 1.5); // align baseline

        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(15);
        pdf.setTextColor(255, 255, 255);
        pdf.text(word3, startX + w1 + w2, headY);

        pdf.setDrawColor(255, 255, 255);
        pdf.setLineWidth(0.15);
        pdf.setGState(pdf.GState({ opacity: 0.10 }));
        pdf.line(30, headY + 7, W - 30, headY + 7);
        pdf.setGState(pdf.GState({ opacity: 1 }));

        const steps = [
            { num: '1', title: 'Open Website', url: 'apnalakshay.com', desc: '' },
            { num: '2', title: 'Click on Mark Attendance', url: '', desc: 'Find scanner icon to open camera. Open location (if required).' },
            { num: '3', title: 'Scan QR Code', url: '', desc: 'Allow camera access and point it at the QR.' },
            { num: '4', title: 'Scan & Done!', url: '', desc: 'Your attendance is marked automatically.' },
        ];
        let stepY = headY + 15;
        const circleX = 22, textColX = 35;
        steps.forEach((step) => {
            pdf.setFillColor(59, 130, 246);
            pdf.setGState(pdf.GState({ opacity: 0.85 }));
            pdf.circle(circleX, stepY - 1.5, 5, 'F');
            pdf.setGState(pdf.GState({ opacity: 1 }));
            pdf.setFont('helvetica', 'bold');
            pdf.setFontSize(9);
            pdf.setTextColor(255, 255, 255);
            pdf.text(step.num, circleX, stepY - 0.2, { align: 'center' });
            pdf.setFont('helvetica', 'bold');
            pdf.setFontSize(10);
            pdf.setTextColor(255, 255, 255);
            pdf.text(step.title, textColX, stepY - 1.5);
            if (step.url) {
                pdf.setFont('helvetica', 'bold');
                pdf.setFontSize(18);
                pdf.setTextColor(167, 139, 250);
                pdf.text(step.url, textColX, stepY + 8);
                stepY += 20;
            } else {
                pdf.setFont('helvetica', 'normal');
                pdf.setFontSize(8);
                pdf.setTextColor(148, 163, 184);
                pdf.text(step.desc, textColX, stepY + 3.5);
                stepY += 14;
            }
        });

        const qrSize = 52;
        const qrX = (W - qrSize) / 2;
        const qrY = stepY + 10;
        pdf.setFillColor(255, 255, 255);
        pdf.setGState(pdf.GState({ opacity: 0.06 }));
        pdf.roundedRect(qrX - 7, qrY - 7, qrSize + 14, qrSize + 14, 6, 6, 'F');
        pdf.setGState(pdf.GState({ opacity: 1 }));
        pdf.setFillColor(255, 255, 255);
        pdf.roundedRect(qrX - 4, qrY - 4, qrSize + 8, qrSize + 8, 4, 4, 'F');
        pdf.addImage(qrDataUrl, 'PNG', qrX, qrY, qrSize, qrSize);

        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(18);

        // ENTRY text (Green)
        const textY = qrY + (qrSize / 2) + 2;
        const arrowY = textY + 4;

        pdf.setTextColor(34, 197, 94); // Tailwind green-500
        pdf.text('ENTRY', qrX - 12, textY, { align: 'right' });

        // Green Arrow (pointing right)
        pdf.setDrawColor(34, 197, 94); // green-500
        pdf.setFillColor(34, 197, 94);
        pdf.setLineWidth(0.8);
        pdf.line(qrX - 25, arrowY, qrX - 15, arrowY); // line body
        pdf.triangle(qrX - 12, arrowY, qrX - 15, arrowY - 2, qrX - 15, arrowY + 2, 'F'); // arrow head

        // EXIT text (Red)
        pdf.setTextColor(239, 68, 68); // Tailwind red-500
        pdf.text('EXIT', qrX + qrSize + 12, textY, { align: 'left' });

        // Red Arrow (pointing left)
        pdf.setDrawColor(239, 68, 68); // red-500
        pdf.setFillColor(239, 68, 68);
        pdf.setLineWidth(0.8);
        pdf.line(qrX + qrSize + 25, arrowY, qrX + qrSize + 15, arrowY); // line body
        pdf.triangle(qrX + qrSize + 12, arrowY, qrX + qrSize + 15, arrowY - 2, qrX + qrSize + 15, arrowY + 2, 'F'); // arrow head

        pdf.setFillColor(59, 130, 246);
        pdf.rect(0, H - 4, W, 2, 'F');
        pdf.setFillColor(168, 85, 247);
        pdf.rect(0, H - 2, W, 2, 'F');
        pdf.save(`kiosk_qr_${new Date().getTime()}.pdf`);
    };

    return (
        <div className={isSuperAdmin ? "relative min-h-screen flex flex-col items-center justify-center p-6 overflow-hidden" : "relative overflow-hidden"} style={isSuperAdmin ? PAGE_BG : undefined}>
            {!isSuperAdmin ? <StaffKiosk qrData={qrData} loading={loading} retry={() => fetchQrToken()} download={handleDownload} lastUpdated={lastUpdated} /> : <>
            {/* Unified Warm 28px Dot Grid */}
            <div
                className="fixed inset-0 pointer-events-none z-0"
                style={{
                    backgroundImage: 'radial-gradient(circle at 1px 1px, rgba(180,120,60,0.07) 1px, transparent 0)',
                    backgroundSize: '28px 28px'
                }}
            />

            {/* Back button */}
            <div className="absolute top-6 left-6 z-20">
                <Link to="/admin">
                    <motion.button whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}
                        className="flex items-center gap-2 px-4 py-2.5 bg-white hover:bg-[#FAF6F0] border border-[#EDE8E0] text-stone-700 rounded-xl text-xs font-bold shadow-2xs transition-all cursor-pointer">
                        <IoArrowBack size={15} /> Back
                    </motion.button>
                </Link>
            </div>

            {/* Kiosk ID footer */}
            <div className="absolute bottom-5 text-center z-10">
                <p className="text-stone-500 text-[11px] font-mono tracking-widest uppercase">
                    KIOSK ID: {import.meta.env.VITE_KIOSK_ID || 'SYS-01'}
                </p>
            </div>

            {/* Main card */}
            <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
                transition={{ duration: 0.5, type: 'spring' }}
                className="relative z-10 w-full max-w-sm">

                {/* Warm Card */}
                <div className="bg-white border border-[#EDE8E0] rounded-3xl overflow-hidden shadow-xl">
                    {/* Gradient header bar */}
                    <div className="h-1.5 bg-gradient-to-r from-orange-500 via-amber-500 to-orange-600" />

                    <div className="p-8 text-center">
                        {/* Header */}
                        <div className="mb-6">
                            <div className="inline-flex items-center gap-2 bg-orange-500/10 border border-orange-500/20 rounded-full px-4 py-1.5 mb-4">
                                <IoWifiOutline size={13} className="text-orange-600" />
                                <span className="text-[11px] font-bold text-orange-600 uppercase tracking-widest">Live Kiosk</span>
                            </div>
                            <h1 className="text-2xl font-black text-[#0F172A] mb-1.5">Attendance Kiosk</h1>
                            <p className="text-stone-500 text-xs font-medium">Scan QR code with your student app to mark attendance</p>
                        </div>

                        {/* QR Code */}
                        <div className="relative inline-block mb-6">
                            {/* Outer glow ring */}
                            <div className="absolute inset-[-8px] rounded-3xl bg-gradient-to-br from-orange-500/15 to-amber-500/15 blur-lg" />
                            <div className="relative bg-white p-4 rounded-2xl shadow-sm border border-[#EDE8E0]">
                                {loading ? (
                                    <div className="w-[200px] h-[200px] flex items-center justify-center">
                                        <IoRefresh className="animate-spin text-4xl text-orange-500" />
                                    </div>
                                ) : qrData ? (
                                    <QRCodeCanvas
                                        id="kiosk-qr"
                                        value={qrData}
                                        size={200}
                                        level="H"
                                        includeMargin={false}
                                        imageSettings={{
                                            src: '/logo.png',
                                            height: 36,
                                            width: 36,
                                            excavate: true,
                                        }}
                                    />
                                ) : (
                                    <div className="w-[200px] h-[200px] flex items-center justify-center text-rose-500 text-xs font-bold">
                                        Failed to load QR
                                    </div>
                                )}
                            </div>
                            {/* Active indicator */}
                            <div className="absolute -top-1.5 -right-1.5">
                                <span className="relative flex h-4 w-4">
                                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                                    <span className="relative inline-flex rounded-full h-4 w-4 bg-emerald-500" />
                                </span>
                            </div>
                        </div>

                        {/* Last updated */}
                        <div className="flex items-center justify-center gap-1.5 text-xs text-stone-500 mb-5 font-medium">
                            <IoTimeOutline size={13} />
                            <span>Updated {lastUpdated.toLocaleTimeString()}</span>
                        </div>

                        {/* Action buttons */}
                        <div className="flex flex-col gap-3">
                            <div className="grid grid-cols-2 gap-3">
                                <motion.button whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}
                                    onClick={() => handleDownload('en')}
                                    disabled={loading || !qrData}
                                    className="flex items-center justify-center gap-2 w-full py-2.5 rounded-xl text-xs font-bold bg-white hover:bg-[#FAF6F0] border border-[#EDE8E0] text-stone-700 transition-all disabled:opacity-40 cursor-pointer shadow-2xs">
                                    <IoDownload size={15} /> PDF (EN)
                                </motion.button>
                                <motion.button whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}
                                    onClick={() => handleDownload('hi')}
                                    disabled={loading || !qrData}
                                    className="flex items-center justify-center gap-2 w-full py-2.5 rounded-xl text-xs font-bold bg-white hover:bg-[#FAF6F0] border border-[#EDE8E0] text-stone-700 transition-all disabled:opacity-40 cursor-pointer shadow-2xs">
                                    <IoDownload size={15} /> PDF (HI)
                                </motion.button>
                            </div>
                            {isSuperAdmin && (
                                <>
                                    <motion.button whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}
                                        onClick={() => fetchQrToken(true)}
                                        disabled={loading}
                                        className="flex items-center justify-center gap-2 w-full py-2.5 rounded-xl text-xs font-bold bg-gradient-to-r from-orange-500 to-amber-600 hover:from-orange-600 hover:to-amber-700 text-white shadow-md shadow-orange-500/25 transition-all disabled:opacity-40 cursor-pointer">
                                        <IoRefresh size={15} className={loading ? 'animate-spin' : ''} /> Refresh QR
                                    </motion.button>
                                    <p className="text-[11px] text-stone-400 mt-4">Manual refresh only • QR stays valid until refreshed</p>
                                </>
                            )}
                        </div>

                    </div>
                </div>
            </motion.div>

            </>}
            {/* Hidden A5 Template for Hindi PDF - dimensions: 559.37x793.7 (scaled to 559x794 to simulate A5 at 96dpi) */}
            <div id="hindi-pdf-template" className="absolute left-[-9999px] top-0 w-[559px] h-[794px] overflow-hidden" style={{ backgroundColor: '#0a0c1c', fontFamily: 'helvetica, sans-serif' }}>
                {/* Background elements */}
                <div className="absolute top-0 left-0 w-[559px] h-[8px] bg-[#3b82f6]"></div>
                <div className="absolute rounded-full bg-[#3b82f6]" style={{ width: 453, height: 453, left: -302, top: -302, opacity: 0.07 }}></div>
                <div className="absolute rounded-full bg-[#a855f7]" style={{ width: 453, height: 453, left: 409, top: 643, opacity: 0.07 }}></div>

                {/* Header Texts */}
                <div className="absolute w-full text-center" style={{ top: 55 }}>
                    <span style={{ fontSize: 29, fontWeight: 'bold', color: '#fff' }}>Apna Lakshay Library</span>
                </div>
                <div className="absolute w-full text-center" style={{ top: 95 }}>
                    <span style={{ fontSize: 12, color: '#94a3b8' }}>स्मार्ट उपस्थिति प्रणाली</span>
                </div>

                {/* Header Line */}
                <div className="absolute bg-white" style={{ top: 124, left: 75, width: 409, height: 1, opacity: 0.15 }}></div>

                {/* Mark Attendance */}
                <div className="absolute w-full flex justify-center items-baseline gap-2" style={{ top: 145 }}>
                    <span style={{ fontSize: 20, color: '#fff' }}>यहाँ</span>
                    <span style={{ fontSize: 35, fontWeight: 'bold', color: '#60a5fa' }}>उपस्थिति</span>
                    <span style={{ fontSize: 20, color: '#fff' }}>दर्ज करें</span>
                </div>

                {/* Sub header line */}
                <div className="absolute bg-white" style={{ top: 200, left: 113, width: 333, height: 1, opacity: 0.10 }}></div>

                {/* Steps */}
                {[
                    { num: '1', title: 'वेबसाइट खोलें', url: 'apnalakshay.com', desc: '', y: 61 },
                    { num: '2', title: '"Mark Attendance" पर क्लिक करें', url: '', desc: 'कैमरा खोलने के लिए स्कैनर आइकन खोजें। (यदि आवश्यक हो तो लोकेशन खोलें)', y: 81 },
                    { num: '3', title: 'QR कोड स्कैन करें', url: '', desc: 'कैमरे की अनुमति दें और इसे QR पर इंगित करें।', y: 95 },
                    { num: '4', title: 'स्कैन और पूरा!', url: '', desc: 'आपकी उपस्थिति स्वचालित रूप से दर्ज हो गई है।', y: 109 },
                ].map((step, idx) => {
                    const stepYPx = step.y * 3.78;
                    return (
                        <div key={idx}>
                            <div className="absolute rounded-full bg-[#3b82f6] flex items-center justify-center text-gray-900"
                                style={{ width: 38, height: 38, left: 64, top: stepYPx - 25, opacity: 0.85, fontSize: 12, fontWeight: 'bold' }}>
                                {step.num}
                            </div>
                            <div className="absolute" style={{ left: 132, top: stepYPx - 20 }}>
                                <span style={{ fontSize: 14, fontWeight: 'bold', color: '#fff' }}>{step.title}</span>
                            </div>
                            {step.url ? (
                                <div className="absolute" style={{ left: 132, top: stepYPx + 6 }}>
                                    <span style={{ fontSize: 24, fontWeight: 'bold', color: '#a78bfa' }}>{step.url}</span>
                                </div>
                            ) : (
                                <div className="absolute" style={{ left: 132, top: stepYPx + 1, width: 350 }}>
                                    <span style={{ fontSize: 11, color: '#94a3b8' }}>{step.desc}</span>
                                </div>
                            )}
                        </div>
                    );
                })}

                {/* QR Box */}
                <div className="absolute bg-white rounded-xl" style={{ left: 155, top: 476, width: 248, height: 248, opacity: 0.06 }}></div>
                <div className="absolute bg-white rounded-lg flex items-center justify-center p-2" style={{ left: 166, top: 487, width: 226, height: 226 }}>
                    <img id="hindi-template-qr" src="" style={{ width: 196, height: 196 }} alt="QR" />
                </div>

                {/* Entry / Exit Tags */}
                <div className="absolute" style={{ right: 559 - 136, top: 584, textAlign: 'right' }}>
                    <span style={{ fontSize: 24, fontWeight: 'bold', color: '#22c55e' }}>ENTRY</span>
                </div>
                <svg className="absolute" style={{ left: 81, top: 616, width: 55, height: 16 }} viewBox="0 0 55 16">
                    <line x1="0" y1="8" x2="44" y2="8" stroke="#22c55e" strokeWidth="3.2" />
                    <polygon points="44,0 55,8 44,16" fill="#22c55e" />
                </svg>

                <div className="absolute" style={{ left: 423, top: 584 }}>
                    <span style={{ fontSize: 24, fontWeight: 'bold', color: '#ef4444' }}>EXIT</span>
                </div>
                <svg className="absolute" style={{ left: 423, top: 616, width: 55, height: 16 }} viewBox="0 0 55 16">
                    <line x1="11" y1="8" x2="55" y2="8" stroke="#ef4444" strokeWidth="3.2" />
                    <polygon points="11,0 0,8 11,16" fill="#ef4444" />
                </svg>

                {/* Bottom borders */}
                <div className="absolute bottom-[8px] left-0 w-[559px] h-[8px] bg-[#3b82f6]"></div>
                <div className="absolute bottom-0 left-0 w-[559px] h-[8px] bg-[#a855f7]"></div>
            </div>

        </div>
    );
};

export default QrKiosk;
