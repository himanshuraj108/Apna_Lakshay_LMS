// A seat can be occupied for only part of the day. Use the same rules for
// the floor totals, desk labels and individual shifts in the detail view.
function overlaps(a, b) {
    if (!a?.startTime || !a.endTime || !b?.startTime || !b.endTime) return false;
    const mins = time => {
        const [h, m] = time.split(':').map(Number);
        return h * 60 + m;
    };
    return mins(a.startTime) < mins(b.endTime) && mins(b.startTime) < mins(a.endTime);
}

// Seat-only requests use the desk flag. A combined request checks
// active bookings that overlap the selected shift.
export function requestSeatOccupied(seat, shift) {
    if (!shift) return !!seat.isOccupied;
    return (seat.assignments || []).some(a => a.status === 'active' && overlaps(shift, a.shift));
}

export function shiftStatus(seat, shift) {
    const bookings = (seat.assignments || []).filter(a => a.status === 'active');
    // Older public floor plans may expose occupancy without a shift breakdown.
    if (seat.isOccupied && seat.status !== 'partial' && !bookings.length && !seat.activeShifts?.length && !seat.isFullyBlocked) {
        return 'Unavailable';
    }
    const full = shift.id === 'full' || shift.legacyName === 'full_day' || /full/i.test(shift.name);
    const match = id => id != null && (id === shift.id || id === shift.legacyName);
    if (seat.activeShifts?.some(match) ||
        bookings.some(a => match(a.shift?._id ?? a.shift) || match(a.legacyShift)) ||
        (seat.isFullyBlocked && full)) return 'Occupied';
    if (seat.isFullyBlocked || seat.status === 'occupied' ||
        (full && (bookings.length || seat.activeShifts?.length)) ||
        bookings.some(a => overlaps(shift, a.shift))) return 'Unavailable';
    return 'Available';
}

export function seatStatus(seat, shifts) {
    if (seat.status === 'occupied' || seat.isFullyBlocked) return 'Occupied';
    const hasBooking = seat.status === 'partial' || seat.activeShifts?.length ||
        seat.assignments?.some(a => a.status === 'active');
    if (!hasBooking) return seat.isOccupied ? 'Occupied' : 'Available';
    return shifts.length && shifts.every(shift => shiftStatus(seat, shift) !== 'Available') ? 'Occupied' : 'Partial';
}

export function shiftPrice(seat, id) {
    const price = seat.shiftPrices?.[id] ?? seat.basePrices?.[id];
    return price == null ? 'Ask at desk' : '₹' + price;
}
