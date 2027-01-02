import { Clock, LockKeyhole, Phone } from 'lucide-react';
import Brand from '../portal/Brand';
import { Details } from '../portal/StudentDialog';

export default function InactiveScreen({ user, onLogout }) {
    const awaiting = user?.inactivationStatus === 'awaited';
    const Icon = awaiting ? Clock : LockKeyhole;
    return <main className="al-ui sd-lock">
        <section aria-labelledby="membership-title">
            <Brand />
            <div className="sd-lock-intro">
                <Icon aria-hidden="true" />
                <h1 id="membership-title">{awaiting ? 'Inactivation awaiting approval' : 'Account inactive'}</h1>
                <p>{awaiting
                    ? 'A sub-admin requested inactivation. Your desk has been released while the super admin reviews the request.'
                    : 'Your membership is paused. Contact the library to restore your desk, attendance and study tools.'}</p>
            </div>
            <Details rows={[
                ['Name', user?.name || 'Scholar'],
                ['Student ID', user?.studentId || user?.enrollmentNumber || user?._id?.toString().slice(-6).toUpperCase() || 'N/A'],
                ['Contact', user?.mobile || user?.phoneNumber || user?.email || 'N/A'],
                ['Status', awaiting ? 'Pending review' : 'Inactive'],
            ]} />
            <p className="mt-4">Your attendance history, test credits and receipts are saved.</p>
            <a className="al-button" href="https://www.apnalakshay.com/contact" target="_blank" rel="noopener noreferrer">
                <Phone />Contact administration
            </a>
            <button className="sd-signout" onClick={onLogout}>Log out</button>
        </section>
    </main>;
}
