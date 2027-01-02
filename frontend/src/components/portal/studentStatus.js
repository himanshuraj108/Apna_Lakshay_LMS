import { membership } from './studentIdentity.js';

// Prefer the current seat response over an old assignment saved at login.
export function studentStatus(user, data) {
    if (user?.isActive === false || data?.isActive === false) {
        return (data?.inactivationStatus ?? user?.inactivationStatus) === 'awaited' ? 'review' : 'inactive';
    }
    const current = data && Object.hasOwn(data, 'seat') ? data : user;
    if (current?.seat || current?.tempAssignments?.length || current?.todayWalkin?.seatId ||
        current?.todayWalkin?.number || (current?.seat === undefined && current?.seatNumber)) {
        return 'assigned';
    }
    const { isWaiting, isWalkin } = membership(user, data);
    if (isWaiting || data?.isWaiting) return 'waiting';
    if (isWalkin || data?.isWalkin || user?.walkinSlot) return 'flexible';
    return 'pending';
}

export function shiftDescription(shift) {
    const hours = shift?.startTime && shift?.endTime ? shift.startTime + ' – ' + shift.endTime : '';
    return [shift?.label || shift?.name, hours].filter(Boolean).join(' · ');
}
