import { seatStatus, shiftStatus } from '../../components/portal/seatAvailability.js';

export function deskAvailability(seat, shifts, selectedShift) {
    const status = seatStatus(seat, shifts);
    if (!selectedShift || status === 'Occupied') return status;
    return shiftStatus(seat, selectedShift) === 'Available' ? 'Available' : 'Occupied';
}

export function roomTotals(room, statusFor) {
    const totals = { Available: 0, Partial: 0, Occupied: 0, total: 0 };
    for (const seat of room.seats || []) {
        if (!seat || typeof seat !== 'object') continue;
        totals[statusFor(seat)]++;
        totals.total++;
    }
    return totals;
}
