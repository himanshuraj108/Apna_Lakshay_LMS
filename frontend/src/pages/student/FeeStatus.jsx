import PaperPreview from '../../components/portal/PaperPreview';
import { StudentDialog, Notice, Busy } from '../../components/portal/StudentDialog';
import { Metrics, Panel, Results, Select, Badge, Empty, shortDate } from '../../components/portal/WorkspaceUI';
import { Wallet, CheckCircle, Receipt, Download } from 'lucide-react';
import { PageHeading } from '../../components/portal/StudentWorkspace';
import { StudentLoading } from '../../components/portal/StudentLoading';
import { useState, useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import api from '../../utils/api';
import PaymentReceipt from '../../components/admin/PaymentReceipt';

/* ─── Background ────────────────────────────────────────────────────── */

const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const monthNamesFull = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const FeeStatus = () => {
    const [fees, setFees] = useState([]);
    const [profile, setProfile] = useState(null);
    const [onlinePaymentEnabled, setOnlinePaymentEnabled] = useState(true);
    const [loading, setLoading] = useState(true);
    const [status, setStatus] = useState('all');
    const [toast, setToast] = useState(null);
    const [searchParams, setSearchParams] = useSearchParams();
    const autoPayAttempted = useRef(false);

    // new receipt modal state
    const [startingPayment, setStartingPayment] = useState(null);
    const [showReceiptModal, setShowReceiptModal] = useState(false);
    const [selectedFee, setSelectedFee] = useState(null);

    useEffect(() => { fetchFees(); }, []);

    const fetchFees = async () => {
        try {
            const [feeRes, profRes] = await Promise.all([
                api.get('/student/fees'),
                api.get('/auth/me')
            ]);
            setFees(feeRes.data.fees);
            setOnlinePaymentEnabled(feeRes.data.onlinePaymentEnabled !== false);
            setProfile(profRes.data.user);
        } catch (error) { console.error('Error fetching data:', error); }
        finally { setLoading(false); }
    };

    const showToast = (msg, type = 'success') => {
        setToast({ msg, type });
        setTimeout(() => setToast(null), 3000);
    };

    const handleDownloadReceipt = async (fee) => {
        setSelectedFee(fee);
        setShowReceiptModal(true);
    };

    const handlePayment = async (fee) => {
        if (startingPayment) return;
        setStartingPayment(fee._id);
        try {
            const razorpayKey = import.meta.env.VITE_RAZORPAY_KEY_ID;
            if (!razorpayKey) {
                showToast('Online payment gateway is temporarily unavailable. Please pay at the library desk.', 'error');
                return;
            }

            // 1. Create order on backend
            const { data } = await api.post(`/student/fees/${fee._id}/create-order`);
            
            // 2. Setup Razorpay options
            const options = {
                key: razorpayKey,
                amount: data.amount,
                currency: data.currency,
                name: 'Library Management System',
                description: `Fee Payment - ${monthNamesFull[fee.month - 1]} ${fee.year}`,
                order_id: data.orderId,
                handler: async function (response) {
                    try {
                        const verifyRes = await api.post(`/student/fees/${fee._id}/verify-payment`, {
                            razorpay_payment_id: response.razorpay_payment_id,
                            razorpay_order_id: response.razorpay_order_id,
                            razorpay_signature: response.razorpay_signature
                        });
                        if(verifyRes.data.success){
                            showToast('Payment successful!');
                            fetchFees(); // refresh data
                        }
                    } catch (err) {
                        showToast(err.response?.data?.message || 'Payment verification failed', 'error');
                    }
                },
                prefill: {
                    name: profile?.name,
                    email: profile?.email,
                    contact: profile?.mobile
                },
                theme: {
                    color: '#6366f1' // indigo
                }
            };

            const rzp1 = new window.Razorpay(options);
            rzp1.on('payment.failed', function (response){
                showToast(response.error.description || 'Payment Failed', 'error');
            });
            rzp1.open();
            
        } catch (error) {
            showToast(error.response?.data?.message || 'Server failed to create order', 'error');
        } finally { setStartingPayment(null); }
    };

    // Auto-Pay Logic via Query Params
    useEffect(() => {
        if (!loading && fees.length > 0 && profile && !autoPayAttempted.current) {
            const shouldAutoPay = searchParams.get('pay') === 'now';
            if (shouldAutoPay) {
                autoPayAttempted.current = true;
                const pendingFee = fees.find(f => f.status === 'pending' || f.status === 'overdue' || f.status === 'partial');
                if (pendingFee) {
                    setSearchParams({}); // Clean up URL immediately
                    handlePayment(pendingFee);
                }
            }
        }
    }, [loading, fees, profile, searchParams, setSearchParams]);

    const totalPaid    = fees.filter(f => f.status === 'paid').reduce((s, f) => s + f.amount, 0)
                        + fees.filter(f => f.status === 'partial').reduce((s, f) => s + (f.partialPaid || 0), 0);
    const totalPending = fees.filter(f => f.status === 'pending' || f.status === 'overdue').reduce((s, f) => s + f.amount, 0)
                        + fees.filter(f => f.status === 'partial').reduce((s, f) => s + (f.outstanding || 0), 0);
    const paidCount    = fees.filter(f => f.status === 'paid').length;
    const pendingCount = fees.filter(f => f.status === 'pending' || f.status === 'overdue' || f.status === 'partial').length;

    return (
        <div>

            {toast && <Notice error={toast.type === 'error'} onClose={() => setToast(null)}>{toast.msg}</Notice>}

            <div className="al-page al-reading">

                {/* ── Header ─────────────────────────────────────────── */}
                <PageHeading />

                {loading ? <StudentLoading inline /> : <>
                    <Metrics items={[
                        ['Balance due', '₹' + totalPending.toLocaleString('en-IN'), Wallet, pendingCount + ' open'],
                        ['Total paid', '₹' + totalPaid.toLocaleString('en-IN'), CheckCircle, paidCount + ' settled'],
                        ['Records', fees.length, Receipt, 'All months'],
                    ]} />
                    <Panel title="Payment history" actions={
                        <Select label="Payment status" value={status} onChange={setStatus}>
                            <option value="all">All statuses</option>
                            <option value="paid">Paid</option><option value="partial">Partial</option>
                            <option value="pending">Pending</option><option value="overdue">Overdue</option>
                        </Select>
                    }>
                        <Results rows={fees.filter(f => status === 'all' || status === f.status)} key={status}>{rows => !rows.length ?
                            <Empty icon={Receipt} title={fees.length ? 'No matching fees' : 'No fees recorded'}>Your payment history and receipts will appear here.</Empty> :
                            <table className="ws-table adapt">
                                <thead><tr><th>Billing period</th><th>Status</th><th>Due date</th><th>Amount</th><th>Actions</th></tr></thead>
                                <tbody>{rows.map(fee => (
                                    <tr key={fee._id}>
                                        <td><strong>{monthNames[fee.month - 1]} {fee.year}</strong>
                                            {fee.seatChangeDetails?.fromSeat && <span className="ws-caption">Desk {fee.seatChangeDetails.fromSeat} → {fee.seatChangeDetails.toSeat}</span>}
                                            {fee.paidDate && <span className="ws-caption">Paid {shortDate(fee.paidDate)}</span>}</td>
                                        <td><Badge tone={{ paid: 'good', partial: 'info', overdue: 'bad', pending: 'warn' }[fee.status]}>
                                            <span className="capitalize">{fee.status}</span></Badge></td>
                                        <td data-label="Due date">{shortDate(fee.dueDate)}</td>
                                        <td data-label="Amount"><b>₹{fee.amount}</b>
                                            {fee.status === 'partial' && <span className="ws-caption">₹{fee.partialPaid || 0} paid · ₹{fee.outstanding} due</span>}
                                        </td>
                                        <td className="ws-full"><div className="ws-actions justify-end">
                                            {['paid', 'partial'].includes(fee.status) && <button className="ws-btn" onClick={() => handleDownloadReceipt(fee)}>
                                                <Download /> Receipt</button>}
                                            {fee.status !== 'paid' && onlinePaymentEnabled && <button className="ws-btn ws-primary"
                                                disabled={!!startingPayment} onClick={() => handlePayment(fee)}>
                                                {startingPayment === fee._id ? <Busy>Opening payment…</Busy> :
                                                    'Pay ₹' + (fee.status === 'partial' ? fee.outstanding : fee.amount)}</button>}
                                            {fee.status === 'pending' && !onlinePaymentEnabled && <span className="ws-caption">Pay at office</span>}
                                        </div></td>
                                    </tr>
                                ))}</tbody>
                            </table>
                        }</Results>
                    </Panel>
                    <details className="ws-panel ws-pad mt-5">
                        <summary className="cursor-pointer font-bold">How to pay at the library</summary>
                        <p className="ws-muted mt-3">Pay in cash at the library office between 9 AM and 6 PM. Once the administrator records your payment, you’ll receive a notification and a receipt by email.</p>
                        <p className="ws-muted mt-2">Pay before the due date to avoid late fees or membership suspension.</p>
                    </details>
                </>}
            </div>

            {showReceiptModal && <StudentDialog title="Payment receipt" icon={Receipt}
                description="Apna Lakshay Library" onClose={() => setShowReceiptModal(false)}>
                {selectedFee && profile && <PaperPreview>
                    <PaymentReceipt student={profile} fee={selectedFee} slNo={fees.length - fees.indexOf(selectedFee)} />
                </PaperPreview>}
            </StudentDialog>}
        </div>
    );
};

export default FeeStatus;
