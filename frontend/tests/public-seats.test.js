import test from 'node:test';
import assert from 'node:assert/strict';
import { deskAvailability, roomTotals } from '../src/pages/public/availability.js';
import { shiftStatus } from '../src/components/portal/seatAvailability.js';

const morning = { id: 'am', name: 'Morning', startTime: '06:00', endTime: '12:00' };
const afternoon = { id: 'pm', name: 'Afternoon', startTime: '12:00', endTime: '17:00' };
const full = { id: 'full', name: 'Full day', startTime: '06:00', endTime: '17:00' };
const shifts = [morning, afternoon, full];
const partial = {
    status: 'partial', isOccupied: true, activeShifts: ['am'],
    assignments: [{ status: 'active', shift: { _id: 'am', startTime: '06:00', endTime: '12:00' } }],
};
const room = { seats: [
    { status: 'vacant' }, partial, { status: 'occupied', isFullyBlocked: true }, null,
] };

test('the room counts agree with the visible desks for each shift', () => {
    const totals = shift => roomTotals(room, seat => deskAvailability(seat, shifts, shift));
    assert.deepEqual(totals(), { total: 3, Available: 1, Partial: 1, Occupied: 1 });
    assert.deepEqual(totals(morning), { total: 3, Available: 1, Partial: 0, Occupied: 2 });
    assert.deepEqual(totals(afternoon), { total: 3, Available: 2, Partial: 0, Occupied: 1 });
    assert.deepEqual(totals(full), totals(morning));
    assert.equal(roomTotals({}, () => 'Available').total, 0);
});

test('overlapping shifts and occupancy without shift details do not advertise a free desk', () => {
    const other = { id: 'midday', startTime: '11:00', endTime: '15:00' };
    assert.equal(deskAvailability(partial, [...shifts, other], other), 'Occupied');
    const legacy = { isOccupied: true };
    assert.equal(deskAvailability(legacy, shifts, morning), 'Occupied');
    assert.equal(shiftStatus(legacy, morning), 'Unavailable');
    assert.equal(deskAvailability(partial, [], undefined), 'Partial');
});
