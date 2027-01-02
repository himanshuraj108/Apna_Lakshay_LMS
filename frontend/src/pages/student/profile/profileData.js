import { membership } from '../../../components/portal/studentIdentity.js';

export function memberInfo(profile) {
    const temporary = Boolean(profile.isTemporary || profile.isTemporarySeat || profile.tempAssignments?.length);
    const { isWaiting, isWalkin } = membership(profile);
    const status = !profile.isActive ? 'Inactive' : temporary ? 'Temporary' :
        isWaiting ? 'Waitlisted' : isWalkin ? 'Walk-in' : 'Active member';

    const assignment = profile.tempAssignments?.[0];
    const seat = profile.seatNumber ?? profile.seat?.number ?? assignment?.seat?.number;
    const room = profile.roomId || profile.seat?.roomId || profile.seat?.room?.roomId || assignment?.seat?.room?.roomId;
    const shift = profile.shiftDetails || profile.shifts?.[0] || profile.seat?.shifts?.[0] || assignment?.shift ||
        profile.flexShift;
    const shiftName = (typeof profile.shift === 'string' ? profile.shift : profile.shift?.name) ||
        shift?.name || shift?.label;
    const hours = shift?.startTime && shift?.endTime ? shift.startTime + ' – ' + shift.endTime : '';
    const id = profile._id || profile.id;
    return {
        status,
        number: profile.studentId || (id ? 'AL-' + String(id).slice(-6).toUpperCase() : ''),
        hasEntry: Boolean(profile.isActive && (profile.seat || temporary)),
        seat: seat == null ? '' : [room, seat].filter(s => s !== undefined && s !== null && s !== '').join('-'),
        shift: shiftName || profile.currentShiftName || '',
        hours,
    };
}

const activityDate = new Intl.DateTimeFormat('sv-SE', {
    day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Asia/Kolkata',
});

export function activityDays(log, now = new Date()) {
    const counts = new Map();
    for (const entry of log || []) {
        if (!entry?.date) continue;
        const time = new Date(entry.date);
        if (Number.isNaN(time.getTime())) continue;
        const key = activityDate.format(time);
        counts.set(key, (counts.get(key) || 0) + (entry.count ?? 1));
    }
    return Array.from({ length: 30 }, (_, index) => {
        const day = new Date(now.getTime() - (29 - index) * 86400000);
        const date = activityDate.format(day);
        return { date, count: counts.get(date) || 0 };
    });
}

export function studyAvatars(gender) {
    const preference = gender?.toLowerCase();
    return Array.from({ length: 10 }, (_, index) => {
        const group = preference === 'female' || (preference === 'other' && index % 2 === 0) ? 'female' : 'male';
        return '/uploads/avatars/avatar_' + group + (index + 1) + '.svg';
    });
}
