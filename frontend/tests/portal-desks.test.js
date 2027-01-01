import test from 'node:test';
import assert from 'node:assert/strict';
import { formatDesks } from '../src/components/portal/desks.js';

const desks = (data, waiting = false, walkin = false, flex = null) =>
    formatDesks(data, waiting, walkin, flex, time => time);

test('split assignments stay paired with their desk and appear in start-time order', () => {
    const seat = { roomId: 'B', number: '28', seatNumbers: ['28', '30'], shifts: [
        { seatNumber: '28', name: 'Evening', startTime: '17:00', endTime: '21:00' },
        { seatNumber: '30', name: 'Morning', startTime: '06:00', endTime: '10:00' },
    ] };
    assert.deepEqual(desks({ seat }).map(d => [d.label, d.details]), [
        ['Seat B-30', 'Morning • 06:00 – 10:00'],
        ['Seat B-28', 'Evening • 17:00 – 21:00'],
    ]);
});

test('a temporary seat included twice by the dashboard appears only once', () => {
    const shift = { name: 'Morning', startTime: '06:00', endTime: '10:00' };
    const rows = desks({
        seat: { roomId: 'A', number: 17, shifts: [shift], isTemporary: true },
        tempAssignments: [{ room: 'A', seatNumber: 17, shiftName: shift.name, ...shift }],
    });
    assert.equal(rows.length, 1);
    assert.equal(rows[0].label, 'Temporary seat A-17');
    assert.equal(rows[0].details, 'Morning • 06:00 – 10:00');
});

test('the portal handles missing seats, waitlists, and walk-ins', () => {
    assert.equal(desks(null)[0].label, 'No seat assigned');
    assert.equal(desks({}, true)[0].label, 'Waiting list');
    assert.equal(desks({}, false, true, { label: 'Day pass' })[0].details, 'Day pass');
    assert.equal(desks({ todayWalkin: { number: 9, room: 'C' } }, false, true)[0].label, 'Seat C-9');
});
