import test from 'node:test';
import assert from 'node:assert/strict';
import { requestSeatOccupied, seatStatus, shiftPrice, shiftStatus } from '../src/components/portal/seatAvailability.js';

const morning = { id: 'am', startTime: '06:00', endTime: '12:00' };
const evening = { id: 'pm', startTime: '12:00', endTime: '21:00' };
const full = { id: 'full', startTime: '06:00', endTime: '21:00' };
const shifts = [morning, evening, full];
const desk = {
    isOccupied: true, status: 'partial', activeShifts: ['am'],
    assignments: [{ status: 'active', shift: { ...morning, _id: 'am' } }],
};

test('partial occupancy keeps adjacent shifts free and blocks overlapping ones', () => {
    assert.equal(seatStatus(desk, shifts), 'Partial');
    assert.deepEqual(shifts.map(s => shiftStatus(desk, s)), ['Occupied', 'Available', 'Unavailable']);
    assert.equal(shiftStatus(desk, { id: 'extra', startTime: '11:00', endTime: '13:00' }), 'Unavailable');
});

test('all shifts taken, full-day blocks, empty seats and missing shifts', () => {
    assert.equal(seatStatus({ ...desk, activeShifts: ['am', 'pm'] }, shifts), 'Occupied');
    assert.equal(seatStatus({ isFullyBlocked: true }, shifts), 'Occupied');
    assert.equal(seatStatus({ isOccupied: false }, shifts), 'Available');
    assert.equal(seatStatus(desk, []), 'Partial');
    assert.equal(seatStatus({ isOccupied: true }, []), 'Occupied');
});

test('prices preserve zero and distinguish it from an unpublished fee', () => {
    assert.equal(shiftPrice({ basePrices: { am: 500 }, shiftPrices: { am: 0 } }, 'am'), '₹0');
    assert.equal(shiftPrice({ basePrices: { pm: 350 } }, 'pm'), '₹350');
    assert.equal(shiftPrice({}, 'pm'), 'Ask at desk');
});

test('seat-only and combined requests respect their different availability rules', () => {
    assert.equal(requestSeatOccupied(desk), true);
    assert.equal(requestSeatOccupied(desk, morning), true);
    assert.equal(requestSeatOccupied(desk, full), true);
    assert.equal(requestSeatOccupied(desk, evening), false);
    assert.equal(requestSeatOccupied({ assignments: [{ status: 'expired', shift: morning }] }, morning), false);
    assert.equal(requestSeatOccupied({}, morning), false);
});
