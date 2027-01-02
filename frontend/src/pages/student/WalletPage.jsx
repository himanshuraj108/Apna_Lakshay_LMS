import { Panel, Tabs, Metrics, Empty, Badge } from '../../components/portal/WorkspaceUI';
import { Wallet, TrendingUp, TrendingDown, Gift, Copy, Users, RefreshCw } from 'lucide-react';
import { PageHeading } from '../../components/portal/StudentWorkspace';
import { StudentLoading } from '../../components/portal/StudentLoading';
import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import api from '../../utils/api';
import {
    IoArrowBack, IoWallet, IoPeople, IoCheckmark, IoClose, IoInformationCircle, IoAlert, IoChevronDown,
    IoChevronUp, IoHardwareChip, IoDocumentText, IoBarChart, IoFlame, IoHandLeft,
} from 'react-icons/io5';

/* ───── helpers ─────────────────────────────────────────── */
const fmt = (n) => (n || 0).toLocaleString('en-IN');
const fmtDate = (d) => d ? new Date(d).toLocaleDateString('en-IN') : '—';

const activityLabel = {
    referral:          'Referral Reward',
    daily_quiz:        'Daily Quiz',
    streak:            '7-Day Streak',
    attendance:        'Attendance',
    mock_test:         'Mock Test',
    ai_tool:           'AI Tool Used',
    fee_discount:      'Fee Discount',
    mock_test_credit:  'Mock Test Credit',
    doubt_credit:      'Doubt Credit',
    study_planner:     'Study Planner',
    note_summarizer:   'Note Summarizer',
    manual:            'Manual Adjustment',
    expiry:            'Coins Expired',
};

const statusColor = {
    rewarded: { bg: '#dcfce7', text: '#16a34a', label: 'Rewarded' },
    pending:  { bg: '#fef9c3', text: '#b45309', label: 'Pending' },
    approved: { bg: '#dbeafe', text: '#1d4ed8', label: 'Approved' },
    rejected: { bg: '#fee2e2', text: '#dc2626', label: 'Rejected' },
};

/* ── Coin chip — replaces all 🪙 occurrences ── */
const WalletPage = () => {
    const [tab, setTab] = useState('wallet');
    const [wallet, setWallet] = useState(null);
    const [transactions, setTransactions] = useState([]);
    const [referral, setReferral] = useState(null);
    const [loading, setLoading] = useState(true);
    const [txnLoading, setTxnLoading] = useState(false);
    const [copied, setCopied] = useState(false);
    const [toast, setToast] = useState(null);
    const [redeemModal, setRedeemModal] = useState(false);
    const [redeemType, setRedeemType] = useState('');
    const [redeemCoins, setRedeemCoins] = useState('');
    const [redeemLoading, setRedeemLoading] = useState(false);
    const [txnPage, setTxnPage] = useState(1);
    const [txnTotal, setTxnTotal] = useState(0);
    const [showAllReferrals, setShowAllReferrals] = useState(false);
    const [instrLang, setInstrLang] = useState('en');
    const [referralEnabled, setReferralEnabled] = useState(true);


    const showToast = (msg, type = 'success') => {
        setToast({ msg, type });
        setTimeout(() => setToast(null), 3500);
    };

    const fetchWallet = useCallback(async () => {
        try {
            const res = await api.get('/student/wallet');
            setWallet(res.data.wallet);
        } catch {/* silent */}
    }, []);

    const fetchTransactions = useCallback(async (page = 1) => {
        setTxnLoading(true);
        try {
            const res = await api.get(`/student/wallet/transactions?page=${page}&limit=20`);
            setTransactions(res.data.transactions || []);
            setTxnTotal(res.data.total || 0);
        } catch {/* silent */} finally {
            setTxnLoading(false);
        }
    }, []);

    const fetchReferral = useCallback(async () => {
        try {
            const res = await api.get('/student/referral/my-code');
            setReferral(res.data);
        } catch {/* silent */}
    }, []);

    useEffect(() => {
        const load = async () => {
            setLoading(true);
            try {
                const [, , , settingsRes] = await Promise.allSettled([
                    fetchWallet(),
                    fetchReferral(),
                    fetchTransactions(1),
                    api.get('/public/settings')
                ]);
                if (settingsRes.status === 'fulfilled' && settingsRes.value.data?.success) {
                    const settings = settingsRes.value.data.settings;
                    setReferralEnabled(!!settings.referral?.enabled);
                }
            } catch (err) {
                console.error('Failed to load wallet:', err);
            } finally {
                setLoading(false);
            }
        };
        load();
    }, [fetchWallet, fetchReferral, fetchTransactions]);

    const copyCode = () => {
        if (!referral?.referralCode) return;
        navigator.clipboard.writeText(referral.referralCode).then(() => {
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        });
    };

    const shareWhatsApp = () => {
        const code = referral?.referralCode;
        const coins = referral?.settings?.coinsPerReferral || 500;
        const msg = `Join Apna Lakshya Library using my referral code *${code}* and I'll earn ${coins} Lakshay Coins!\n\nDownload: https://apnalakshay.com`;
        window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank');
    };

    const handleRedeem = async () => {
        if (!redeemType || !redeemCoins || Number(redeemCoins) <= 0) return;
        setRedeemLoading(true);
        try {
            const res = await api.post('/student/wallet/redeem', {
                type: redeemType,
                coinsToSpend: Number(redeemCoins)
            });
            showToast(`Redeemed! ${res.data.discountAmount > 0 ? `Rs.${res.data.discountAmount} discount applied.` : 'Credits added.'}`);
            setRedeemModal(false);
            setRedeemCoins('');
            setRedeemType('');
            fetchWallet();
            fetchTransactions(1);
        } catch (err) {
            showToast(err.response?.data?.message || 'Redemption failed', 'error');
        } finally {
            setRedeemLoading(false);
        }
    };

    const changeTxnPage = (p) => {
        setTxnPage(p);
        fetchTransactions(p);
    };

    // ─── loading skeleton ─────────────────────────────────────────────
    if (loading) {
        return (
            <StudentLoading />
        );
    }

    if (!referralEnabled) {
        return (
            <div className="al-page al-reading">
                <PageHeading />
                <div className="al-card p-8 text-center">
                    <div className="w-16 h-16 bg-rose-50 border border-rose-100 text-rose-500 rounded-2xl flex items-center justify-center mx-auto mb-6">
                        <IoAlert size={32} />
                    </div>
                    <h2 className="text-2xl font-black text-gray-900 mb-3">Wallet unavailable</h2>
                    <p className="text-sm text-gray-500 mb-8 leading-relaxed">
                        The referral rewards and coin wallet features have been temporarily turned off by the administration.
                    </p>
                    <Link to="/student" className="inline-flex items-center gap-2 text-xs font-bold px-5 py-3 rounded-2xl bg-gray-900 text-white hover:bg-gray-800 transition-all hover:shadow-lg active:scale-95">
                        <IoArrowBack size={14} /> Back to Dashboard
                    </Link>
                </div>
            </div>
        );
    }

    const redeemOptions = wallet?.redeemEnabled ? Object.entries(wallet.redeemEnabled)
        .filter(([, enabled]) => enabled)
        .map(([key]) => ({
            key,
            label: activityLabel[key] || key,
            rate: wallet.redeemRates?.[key] || 100
        })) : [];

    const refList = referral?.referrals || [];
    const visibleRefs = showAllReferrals ? refList : refList.slice(0, 5);

    return (
        <div>

            {/* ── Toast ─ */}
            <AnimatePresence>
                {toast && (
                    <motion.div initial={{ opacity: 0, y: -60, x: '-50%' }} animate={{ opacity: 1, y: 0, x: '-50%' }}
                        exit={{ opacity: 0, y: -60, x: '-50%' }}
                        className="fixed top-5 left-1/2 z-50 flex items-center gap-2.5 px-5 py-3 rounded-2xl text-sm font-semibold shadow-2xl"
                        style={{
                            background: toast.type === 'error' ? '#fee2e2' : '#dcfce7',
                            border: toast.type === 'error' ? '1px solid #fca5a5' : '1px solid #86efac',
                            color: toast.type === 'error' ? '#dc2626' : '#16a34a'
                        }}>
                        {toast.type === 'error' ? <IoAlert size={17} /> : <IoCheckmark size={17} />}
                        {toast.msg}
                    </motion.div>
                )}
            </AnimatePresence>

            <div className="al-page al-reading">

                {/* ── Header ─ */}
                <PageHeading />

                <div className="mb-5">
                    <Tabs label="Wallet" value={tab} onChange={setTab} items={[
                        ['wallet', 'Balance'], ...(referral?.enabled ? [['referral', 'Referral']] : []), ['history', 'History']
                    ]} />
                </div>
                {/* ══════════════════════════ WALLET TAB ══════════════════════════ */}
                <AnimatePresence mode="wait">
                {tab === 'wallet' && (
                    <motion.div key="wallet" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}>

                        {/* Expiry warning */}
                        {wallet?.coinExpiresAt && (
                            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                                className="flex items-center gap-3 px-4 py-3 bg-[#fff3e8] border border-[#ffd1b9] rounded-2xl mb-5 text-amber-700 text-sm font-medium">
                                <IoAlert size={16} className="text-amber-500 shrink-0" />
                                Coins expire on <strong>{fmtDate(wallet.coinExpiresAt)}</strong>. Stay active to reset expiry!
                            </motion.div>
                        )}

                        <Metrics items={[
                            ['Balance', fmt(wallet?.coinBalance), Wallet],
                            ['Earned', fmt(wallet?.totalCoinsEarned), TrendingUp],
                            ['Spent', fmt(wallet?.totalCoinsSpent), TrendingDown],
                        ]} />
                        <Panel className="ws-pad ws-row mb-5">
                            <div>
                                <h2 className="ws-title">Redeem Lakshay Coins</h2>
                                <p className="ws-muted mt-1">{wallet?.coinBalance ?
                                    'Estimated fee discount of ₹' + Math.floor(wallet.coinBalance / 100) * 10 :
                                    'Earn coins to unlock rewards.'}</p>
                            </div>
                            {!!redeemOptions.length && <button className="ws-btn ws-primary" disabled={!wallet?.coinBalance} onClick={() => setRedeemModal(true)}>
                                <Gift />Redeem coins
                            </button>}
                        </Panel>
                        <details className="ws-panel ws-pad">
                            <summary className="font-bold cursor-pointer">How coins work</summary>

                            {/* Header + Language Selector */}
                            <div className="ws-row mt-4 mb-4">
                                <div className="flex items-center gap-2">
                                    <div className="w-6 h-6 rounded-lg bg-indigo-50 flex items-center justify-center">
                                        <IoInformationCircle size={14} className="text-indigo-500" />
                                    </div>
                                    <p className="font-bold text-gray-900 text-sm">
                                        {instrLang === 'hi' ? 'लक्ष्य कॉइन गाइड' : 'Lakshay Coins Guide'}
                                    </p>
                                </div>
                                <select value={instrLang} onChange={e => setInstrLang(e.target.value)}
                                    className="text-xs font-bold border border-gray-200 rounded-xl px-3 py-1.5 bg-gray-50 text-gray-700 focus:outline-none focus:border-indigo-400 cursor-pointer">
                                    <option value="en">English</option>
                                    <option value="hi">हिन्दी</option>
                                </select>
                            </div>

                            {instrLang === 'en' ? (
                                <div className="space-y-4 text-sm text-gray-700">
                                    <p className="text-xs text-gray-500 leading-relaxed border-l-2 border-indigo-300 pl-3">
                                        Lakshay Coins is a reward system that recognizes your dedication and effort. Earn coins through daily activities and redeem them for real benefits.
                                    </p>

                                    <div className="space-y-3">
                                        <p className="text-xs font-black uppercase tracking-widest text-indigo-600">How to Earn Coins</p>

                                        {[
                                            { icon: IoPeople,      title: 'Referral (+500 coins)',       desc: 'Invite a friend to join Apna Lakshya using your unique referral code. When they are admitted and verified by the admin, you will automatically receive 500 Lakshay Coins as a thank-you reward.' },
                                            { icon: IoDocumentText, title: 'Daily Quiz (+10 coins)',      desc: 'A new quiz is available every day on your dashboard. Attempt it and submit your answers to earn 10 coins. You can only earn from each quiz once, so make it a daily habit.' },
                                            { icon: IoFlame,        title: '7-Day Streak (+50 coins)',   desc: 'Log in and stay active every day for 7 consecutive days to earn a 50-coin streak bonus. Missing even one day resets your streak, so stay consistent!' },
                                            { icon: IoBarChart,     title: 'Mock Test (+20 coins)',       desc: 'Complete a full mock test on the platform. After submitting, 20 coins are credited to your wallet. Practice regularly to earn more and improve your score.' },
                                            { icon: IoHardwareChip, title: 'AI Tool Use (+5 coins)',      desc: 'Every time you use an AI-powered tool — such as Study Planner, Note Summarizer, Test Analyzer, or Current Affairs Quiz — you earn 5 coins. These tools are available in the AI Study Suite section.' },
                                        ].map(({ icon: Icon, title, desc }) => (
                                            <div key={title} className="flex gap-3 p-3 bg-gray-50 border border-gray-100 rounded-xl">
                                                <div className="w-8 h-8 rounded-xl bg-indigo-50 flex items-center justify-center shrink-0 mt-0.5">
                                                    <Icon size={15} className="text-indigo-500" />
                                                </div>
                                                <div>
                                                    <p className="font-bold text-gray-900 text-sm mb-0.5">{title}</p>
                                                    <p className="text-xs text-gray-500 leading-relaxed">{desc}</p>
                                                </div>
                                            </div>
                                        ))}
                                    </div>

                                    <div className="space-y-3">
                                        <p className="text-xs font-black uppercase tracking-widest text-emerald-600">How to Use / Redeem Coins</p>
                                        {[
                                            { icon: IoWallet,       title: 'Fee Discount',               desc: 'Redeem your coins to get a discount on your monthly seat fee. Every 100 coins = ₹10 off. You can apply the discount when paying your next fee cycle. The admin will verify and apply it.' },
                                            { icon: IoBarChart,     title: 'Mock Test Credits',           desc: 'Out of mock test attempts? Use your coins to unlock additional attempts. Every 200 coins give you 1 extra mock test credit, so you can keep practising.' },
                                            { icon: IoHandLeft,     title: 'Doubt / Ask AI Credits',     desc: 'Need to ask the AI more questions? Redeem 50 coins for 1 extra doubt credit and keep getting answers without interruption.' },
                                        ].map(({ icon: Icon, title, desc }) => (
                                            <div key={title} className="flex gap-3 p-3 bg-emerald-50 border border-emerald-100 rounded-xl">
                                                <div className="w-8 h-8 rounded-xl bg-emerald-100 flex items-center justify-center shrink-0 mt-0.5">
                                                    <Icon size={15} className="text-emerald-600" />
                                                </div>
                                                <div>
                                                    <p className="font-bold text-gray-900 text-sm mb-0.5">{title}</p>
                                                    <p className="text-xs text-gray-500 leading-relaxed">{desc}</p>
                                                </div>
                                            </div>
                                        ))}
                                    </div>

                                    <div className="px-3 py-2.5 bg-[#fff3e8] border border-[#ffd1b9] rounded-xl flex items-start gap-2">
                                        <IoAlert size={14} className="text-amber-500 shrink-0 mt-0.5" />
                                        <p className="text-xs text-amber-700 leading-relaxed">
                                            <strong>Note:</strong> Coins have an expiry period set by the admin. Stay active to keep your coins valid. Expired coins cannot be recovered.
                                        </p>
                                    </div>
                                </div>
                            ) : (
                                <div className="space-y-4 text-sm text-gray-700">
                                    <p className="text-xs text-gray-500 leading-relaxed border-l-2 border-indigo-300 pl-3">
                                        लक्ष्य कॉइन एक रिवॉर्ड सिस्टम है जो आपकी मेहनत और नियमितता को पहचानता है। रोज़ाना की गतिविधियों से कॉइन कमाएं और असली फायदे के लिए रिडीम करें।
                                    </p>

                                    <div className="space-y-3">
                                        <p className="text-xs font-black uppercase tracking-widest text-indigo-600">कॉइन कैसे कमाएं</p>

                                        {[
                                            { icon: IoPeople,       title: 'रेफरल (+500 कॉइन)',            desc: 'अपने दोस्त को अपने यूनीक रेफरल कोड से Apna Lakshya में जुड़ने के लिए आमंत्रित करें। जब उनका एडमिशन हो जाए और एडमिन द्वारा वेरीफाई हो जाए, तो आपको 500 कॉइन मिलेंगे।' },
                                            { icon: IoDocumentText, title: 'डेली क्विज़ (+10 कॉइन)',       desc: 'हर दिन आपके डैशबोर्ड पर एक नया क्विज़ उपलब्ध होता है। क्विज़ दें और सबमिट करें — 10 कॉइन मिलेंगे। हर क्विज़ से सिर्फ एक बार कॉइन मिलते हैं, इसलिए इसे रोज़ाना की आदत बनाएं।' },
                                            { icon: IoFlame,        title: '7 दिन स्ट्रीक (+50 कॉइन)',   desc: 'लगातार 7 दिन लॉग इन करके एक्टिव रहें और 50 कॉइन का स्ट्रीक बोनस पाएं। एक भी दिन छूटने पर स्ट्रीक रीसेट हो जाती है, इसलिए रोज़ आएं!' },
                                            { icon: IoBarChart,     title: 'मॉक टेस्ट (+20 कॉइन)',        desc: 'पूरा मॉक टेस्ट दें और सबमिट करें। टेस्ट जमा होते ही 20 कॉइन आपके वॉलेट में आ जाएंगे। नियमित अभ्यास करें और ज़्यादा कॉइन कमाएं।' },
                                            { icon: IoHardwareChip, title: 'AI टूल उपयोग (+5 कॉइन)',     desc: 'हर बार जब आप कोई AI टूल — जैसे Study Planner, Note Summarizer, Test Analyzer, या Current Affairs Quiz — उपयोग करते हैं, तो 5 कॉइन मिलते हैं। ये टूल AI Study Suite में उपलब्ध हैं।' },
                                        ].map(({ icon: Icon, title, desc }) => (
                                            <div key={title} className="flex gap-3 p-3 bg-gray-50 border border-gray-100 rounded-xl">
                                                <div className="w-8 h-8 rounded-xl bg-indigo-50 flex items-center justify-center shrink-0 mt-0.5">
                                                    <Icon size={15} className="text-indigo-500" />
                                                </div>
                                                <div>
                                                    <p className="font-bold text-gray-900 text-sm mb-0.5">{title}</p>
                                                    <p className="text-xs text-gray-500 leading-relaxed">{desc}</p>
                                                </div>
                                            </div>
                                        ))}
                                    </div>

                                    <div className="space-y-3">
                                        <p className="text-xs font-black uppercase tracking-widest text-emerald-600">कॉइन कैसे रिडीम करें</p>
                                        {[
                                            { icon: IoWallet,       title: 'फीस डिस्काउंट',              desc: 'कॉइन रिडीम करके अपनी मासिक सीट फीस पर छूट पाएं। हर 100 कॉइन = ₹10 की छूट। अगली फीस के समय डिस्काउंट अप्लाई कर सकते हैं। एडमिन इसे वेरीफाई करके लागू करेगा।' },
                                            { icon: IoBarChart,     title: 'मॉक टेस्ट क्रेडिट',          desc: 'मॉक टेस्ट के प्रयास खत्म हो गए? कॉइन से और अटेम्प्ट अनलॉक करें। 200 कॉइन = 1 एक्स्ट्रा मॉक टेस्ट क्रेडिट।' },
                                            { icon: IoHandLeft,     title: 'डाउट / AI क्रेडिट',          desc: 'AI से और सवाल पूछना है? 50 कॉइन रिडीम करें और 1 एक्स्ट्रा डाउट क्रेडिट पाएं — बिना रुकावट के सीखते रहें।' },
                                        ].map(({ icon: Icon, title, desc }) => (
                                            <div key={title} className="flex gap-3 p-3 bg-emerald-50 border border-emerald-100 rounded-xl">
                                                <div className="w-8 h-8 rounded-xl bg-emerald-100 flex items-center justify-center shrink-0 mt-0.5">
                                                    <Icon size={15} className="text-emerald-600" />
                                                </div>
                                                <div>
                                                    <p className="font-bold text-gray-900 text-sm mb-0.5">{title}</p>
                                                    <p className="text-xs text-gray-500 leading-relaxed">{desc}</p>
                                                </div>
                                            </div>
                                        ))}
                                    </div>

                                    <div className="px-3 py-2.5 bg-[#fff3e8] border border-[#ffd1b9] rounded-xl flex items-start gap-2">
                                        <IoAlert size={14} className="text-amber-500 shrink-0 mt-0.5" />
                                        <p className="text-xs text-amber-700 leading-relaxed">
                                            <strong>ध्यान दें:</strong> कॉइन की एक्सपायरी डेट एडमिन द्वारा तय की जाती है। एक्टिव रहें ताकि आपके कॉइन वैलिड रहें। एक्सपायर हुए कॉइन वापस नहीं मिलेंगे।
                                        </p>
                                    </div>
                                </div>
                            )}
                        </details>

                    </motion.div>
                )}

                {/* ══════════════════════════ REFERRAL TAB ══════════════════════════ */}
                {tab === 'referral' && (
                    <motion.div key="referral" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}>
                        {!referral?.enabled ? (
                            <div className="bg-white border border-gray-200 rounded-2xl p-10 text-center shadow-sm">
                                <div className="w-16 h-16 rounded-3xl bg-gray-100 flex items-center justify-center mx-auto mb-4">
                                    <IoPeople size={28} className="text-gray-400" />
                                </div>
                                <h3 className="font-bold text-gray-700 mb-1">Referral Program Not Active</h3>
                                <p className="text-gray-400 text-sm">The admin has not enabled the referral program yet. Check back later!</p>
                            </div>
                        ) : (
                            <>
                                <Metrics items={[
                                    ['Referred', referral.stats?.totalReferrals || 0, Users],
                                    ['Rewarded', referral.stats?.rewarded || 0, Gift],
                                    ['Coins earned', fmt(referral.stats?.totalCoinsEarned), Wallet],
                                ]} />
                                <Panel title="Your referral code" className="mb-5">
                                    <div className="ws-row ws-pad">
                                        <div><b className="text-2xl tracking-wide">{referral.referralCode}</b>
                                            <p className="ws-muted">Earn {referral.settings?.coinsPerReferral || 500} coins for each student who joins with your code.</p>
                                        </div>
                                        <div className="ws-actions">
                                            <button className="ws-btn" onClick={copyCode}><Copy />{copied ? 'Copied!' : 'Copy code'}</button>
                                            <button className="ws-btn ws-primary" onClick={shareWhatsApp}>Share</button>
                                        </div>
                                    </div>
                                </Panel>


                                {/* Referral list */}
                                {refList.length > 0 && (
                                    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.22 }}
                                        className="rounded-2xl overflow-hidden" style={{ background: "#FFFFFF", border: "1.5px solid #d9dae0", boxShadow: "0 4px 20px rgba(35,43,57,0.07)" }}>
                                        <div className="px-5 py-4 flex items-center gap-2" style={{ background: "#f8f8f9", borderBottom: "1.5px solid #d9dae0" }}>
                                            <div className="w-6 h-6 rounded-lg bg-emerald-50 flex items-center justify-center">
                                                <IoPeople size={13} className="text-emerald-500" />
                                            </div>
                                            <p className="font-bold text-gray-900 text-sm">Referred Students</p>
                                        </div>
                                        <div className="p-4 space-y-2">
                                            {visibleRefs.map((r) => {
                                                const sc = statusColor[r.status] || statusColor.pending;
                                                return (
                                                    <div key={r._id} className="flex items-center justify-between px-4 py-3 bg-gray-50 border border-gray-100 rounded-xl">
                                                        <div>
                                                            <p className="font-bold text-gray-900 text-sm">{r.referee?.name || 'New Student'}</p>
                                                            <p className="text-xs text-gray-400">{fmtDate(r.createdAt)}</p>
                                                        </div>
                                                        <div className="flex items-center gap-3">
                                                            {r.coinsAwarded > 0 && (
                                                                <span className="flex items-center gap-1 text-sm font-black text-emerald-600">
                                                                    <IoWallet size={12} className="text-emerald-500" />
                                                                    +{r.coinsAwarded}
                                                                </span>
                                                            )}
                                                            <span className="px-2.5 py-1 rounded-full text-[11px] font-bold"
                                                                style={{ background: sc.bg, color: sc.text }}>
                                                                {sc.label}
                                                            </span>
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                        {refList.length > 5 && (
                                            <div className="px-5 pb-4 flex justify-center">
                                                <button onClick={() => setShowAllReferrals(s => !s)}
                                                    className="flex items-center gap-1.5 text-indigo-600 text-sm font-bold hover:text-indigo-800 transition-colors">
                                                    {showAllReferrals ? <><IoChevronUp size={14}/> Show less</> : <><IoChevronDown size={14}/> Show all {refList.length}</>}
                                                </button>
                                            </div>
                                        )}
                                    </motion.div>
                                )}
                            </>
                        )}
                    </motion.div>
                )}

                {/* ══════════════════════════ HISTORY TAB ══════════════════════════ */}
                {tab === 'history' && (
                    <motion.div key="history" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}>
                        <Panel title="Transactions" actions={<button className="ws-btn" onClick={() => fetchTransactions(txnPage)} disabled={txnLoading}><RefreshCw /> Refresh</button>}>
                            {txnLoading ? <StudentLoading inline variant="list" /> : !transactions.length ? <Empty title="No transactions yet" /> :
                                <div className="ws-list">{transactions.map(t => <div className="ws-line" key={t._id}>
                                    <div><b>{activityLabel[t.activity] || t.activity}</b><p className="ws-caption">{fmtDate(t.createdAt)}</p></div>
                                    <div className="text-right"><Badge tone={t.coins > 0 ? 'good' : 'warn'}>{t.coins > 0 ? '+' : ''}{t.coins}</Badge>
                                        <p className="ws-caption mt-1">Balance {fmt(t.balanceAfter)}</p></div>
                                </div>)}</div>}
                            {txnTotal > 20 && <div className="ws-pages"><span>Page {txnPage} of {Math.ceil(txnTotal / 20)}</span>
                                <button className="ws-btn" disabled={txnPage <= 1} onClick={() => changeTxnPage(txnPage - 1)}>Previous</button>
                                <button className="ws-btn" disabled={txnPage * 20 >= txnTotal} onClick={() => changeTxnPage(txnPage + 1)}>Next</button>
                            </div>}
                        </Panel>
                    </motion.div>
                )}
                </AnimatePresence>
            </div>

            {/* ══════════════════════════ REDEEM MODAL ══════════════════════════ */}
            <AnimatePresence>
            {redeemModal && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                    className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
                    onClick={() => setRedeemModal(false)}>
                    <motion.div initial={{ opacity: 0, y: 40, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 40, scale: 0.96 }}
                        onClick={e => e.stopPropagation()}
                        className="bg-white rounded-3xl p-6 w-full max-w-md shadow-2xl">
                        <div className="flex items-center justify-between mb-5">
                            <div>
                                <h3 className="text-lg font-black text-gray-900">Redeem Coins</h3>
                                <div className="flex items-center gap-1 text-sm text-gray-400 mt-0.5">
                                    Balance: <IoWallet size={13} className="text-indigo-500 mx-0.5" />
                                    <strong className="text-indigo-600">{fmt(wallet?.coinBalance)}</strong>
                                </div>
                            </div>
                            <button onClick={() => setRedeemModal(false)}
                                className="p-2 hover:bg-gray-100 rounded-xl transition-colors text-gray-400">
                                <IoClose size={20} />
                            </button>
                        </div>

                        {/* Category */}
                        <p className="text-xs font-bold uppercase tracking-widest text-gray-400 mb-2">Redeem for</p>
                        <div className="grid grid-cols-2 gap-2 mb-5">
                            {redeemOptions.map(({ key, label, rate }) => (
                                <button key={key} onClick={() => setRedeemType(key)}
                                    className={`px-3 py-3 rounded-2xl text-left border-2 transition-all ${redeemType === key
                                        ? 'border-indigo-500 bg-indigo-50' : 'border-gray-200 bg-gray-50 hover:border-indigo-200'}`}>
                                    <p className="text-sm font-bold text-gray-800">{label}</p>
                                    <p className="text-[11px] text-gray-400 mt-0.5">{rate} coins / unit</p>
                                </button>
                            ))}
                        </div>

                        {/* Coins input */}
                        {redeemType && (
                            <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }}>
                                <p className="text-xs font-bold uppercase tracking-widest text-gray-400 mb-2">Coins to use</p>
                                <input type="number" min="1" max={wallet?.coinBalance}
                                    value={redeemCoins}
                                    onChange={e => setRedeemCoins(e.target.value)}
                                    placeholder={`Max: ${wallet?.coinBalance}`}
                                    className="w-full px-4 py-3 border-2 border-gray-200 rounded-2xl text-sm font-bold text-gray-900 focus:border-indigo-400 focus:outline-none mb-2" />
                                {redeemType === 'feeDiscount' && redeemCoins > 0 && (
                                    <p className="text-sm text-emerald-600 font-bold mb-4">
                                        ≈ ₹{Math.floor(Number(redeemCoins) / 100) * 10} discount on your fee
                                    </p>
                                )}
                            </motion.div>
                        )}

                        <motion.button whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}
                            onClick={handleRedeem}
                            disabled={redeemLoading || !redeemType || !redeemCoins}
                            className="w-full py-3.5 text-white rounded-2xl font-black text-sm shadow-lg disabled:opacity-50 disabled:cursor-not-allowed" style={{ background: "#e74607" }}>
                            {redeemLoading ? 'Processing...' : 'Confirm Redemption'}
                        </motion.button>
                    </motion.div>
                </motion.div>
            )}
            </AnimatePresence>
        </div>
    );
};

export default WalletPage;
