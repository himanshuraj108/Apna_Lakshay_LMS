import { useState } from 'react';
import { ArrowLeft, CalendarDays, Camera, Expand, Flame, Gift, Medal, RotateCw, Sparkles } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { BASE_URL, getDeterministicAvatar } from '../../../utils/api';
import { shortDate } from '../../../components/portal/WorkspaceUI';

const rewards = [
    [Flame, 'Daily streak', 'Check in each day to keep your streak going.'],
    [Sparkles, 'Earn XP', 'Earn 50 XP for check-in and up to 70 XP in the daily quiz.'],
    [Medal, 'Level up', 'Reach a new level every 1,000 XP.'],
    [Gift, 'Rewards', 'Reach streak milestones to unlock mock test credits.'],
];

export function ProfilePhoto({ profile }) {
    const [failed, setFailed] = useState('');
    const image = !profile.profileImage || profile.profileImage === '/uploads/avatars/avatar1.svg'
        ? getDeterministicAvatar(profile._id || profile.id, profile.gender) : profile.profileImage;
    const url = image.startsWith('http') ? image : BASE_URL + image;
    const initials = profile.name?.trim().split(/\s+/).map(word => word[0]).join('').slice(0, 2).toUpperCase();
    return url === failed ? <span>{initials || 'S'}</span> :
        <img alt="" src={url} onError={() => setFailed(url)} />;
}

export default function ProfileCard({ profile, member, qrValue, open }) {
    const [flipped, setFlipped] = useState(false);
    const joined = profile.admissionDate || profile.createdAt;
    return (
        <section id="profile-card" className={'pf-card' + (flipped ? ' is-flipped' : '')} aria-label="Profile card">
            <div className="pf-card-inner">
                <div className="pf-front" inert={flipped ? '' : undefined}>
                    <div className="pf-cover" />
                    <div className="pf-bio">
                        <button className="pf-portrait" onClick={() => open('photo')} aria-label="Change profile photo">
                            <ProfilePhoto profile={profile} />
                            <span className="pf-camera"><Camera size={17} /></span>
                        </button>
                        <div className="pf-name">
                            <div>
                                <h1>{profile.name}</h1>
                                <span className={'pf-state ' + (!profile.isActive ? 'inactive' :
                                    member.status === 'Active member' ? '' : 'special')}>{member.status}</span>
                            </div>
                            <p>
                                {member.number && <span>{member.number}</span>}
                                {joined && <span><CalendarDays size={15} />Member since {shortDate(joined)}</span>}
                            </p>
                        </div>
                        {member.hasEntry && (
                            <button className="pf-code" aria-label="Expand entry QR code" title="Tap to zoom QR"
                                onClick={() => open('qr')}>
                                <QRCodeSVG value={qrValue} level="H" size={68} />
                                <span>Entry QR <Expand size={14} /></span>
                            </button>
                        )}
                    </div>
                </div>
                <div className="pf-back" inert={!flipped ? '' : undefined}>
                    <h2>Study rewards</h2>
                    <div className="pf-rewards">
                        {rewards.map(([Icon, title, description]) => (
                            <div key={title}><Icon /><div><strong>{title}</strong><p>{description}</p></div></div>
                        ))}
                    </div>
                </div>
            </div>
            <button type="button" className="pf-flip" aria-pressed={flipped} onClick={() => setFlipped(value => !value)}>
                {flipped ? <><ArrowLeft />Show profile</> : <><RotateCw />Flip card</>}
            </button>
        </section>
    );
}
