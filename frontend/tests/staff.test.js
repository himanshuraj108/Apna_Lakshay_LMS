import test from 'node:test';
import assert from 'node:assert/strict';
import {
    activeHolidays, balance, canOpen, collections, currentModule, dayKey, modules, studentRoster,
} from '../src/pages/subadmin/staffData.js';

test('staff navigation resolves every workspace route and excludes super-admin pages', () => {
    for (const item of modules) {
        const url = new URL(item.path, 'https://example.com');
        assert.equal(currentModule(url.pathname, url.search).key, item.key);
        assert.equal(canOpen(item.key, [item.key]), true);
        if (item.key !== 'walkin') assert.equal(canOpen(item.key, []), false);
    }
    assert.equal(currentModule('/admin/settings'), undefined);
    assert.equal(currentModule('/admin/sub-admins'), undefined);
    assert.equal(currentModule('/sub-admin/').key, 'home');
    assert.equal(canOpen('home', []), true);
});

test('the ID lookup and student directory have independent permission checks', () => {
    const get = query => currentModule('/admin/students', query).key;
    assert.equal(canOpen(get('?tab=id-cards'), ['students']), false);
    assert.equal(canOpen(get('?tab=id-cards&shift=abc'), ['id_cards']), true);
    assert.equal(canOpen(get(''), ['id_cards']), false);
});

test('attendance dates and partial holiday expiry use local library time', () => {
    assert.equal(dayKey('2026-12-31T18:29:59Z'), '2026-12-31');
    assert.equal(dayKey('2026-12-31T18:30:00Z'), '2027-01-01');
    const dateIST = '2027-01-01';
    const events = [{ dateIST: '2026-12-31' }, { dateIST, isPartial: true, endTime: '9:00' }, { dateIST }, { dateIST: '2027-01-02' }];
    assert.deepEqual(activeHolidays(events, new Date('2027-01-01T03:29:59Z')), events.slice(1));
    assert.deepEqual(activeHolidays(events, new Date('2027-01-01T03:30:00Z')), events.slice(2));
});

test('paid, cancelled and partially settled invoices have the correct balance', () => {
    const invoice = { amount: 500, partialPaid: 200, status: 'partial' };
    assert.equal(balance(invoice), 300);
    assert.equal(balance({ ...invoice, outstanding: 125 }), 125);
    assert.equal(balance({ ...invoice, status: 'paid' }), 0);
    assert.equal(balance({ ...invoice, status: 'cancelled' }), 0);
});

test('split collections use payment dates and never count the invoice or last installment twice', () => {
    const fee = {
        status: 'paid', amount: 500, lastPaymentAmount: 200, paidDate: '2027-01-02',
        paymentHistory: [{ amount: 100, paidDate: '2026-12-02' }, { amount: 200, paidDate: '2026-12-31T20:00:00Z' },
            { amount: 200, paidDate: '2027-01-02' }],
    };
    assert.equal(collections(fee, '2027-01-02'), 200);
    assert.equal(collections(fee, '2027-01'), 400);
    assert.equal(collections({ ...fee, paymentHistory: [] }, '2027-01-02'), 200);
    assert.equal(collections({ ...fee, status: 'cancelled' }, '2027-01'), 0);
});

test('split seats and shifts stay searchable and inactive students are omitted', () => {
    const students = [{ _id: 'member', isActive: true }, { _id: 'former', isActive: false }];
    const seat = (number, name, status = 'active') => ({
        number, assignments: [{ status, student: { _id: 'member' }, shift: { name } }],
    });
    const rooms = [{ roomId: 'B', hasAc: true, seats: [seat('28', 'Morning'), seat('30', 'Evening'), seat('20', 'Day', 'expired')] }];
    const rows = studentRoster(students, [{ name: 'First floor', rooms }]);
    assert.equal(rows.length, 1);
    assert.equal(rows[0].desks, '28, 30');
    assert.equal(rows[0].roomId, 'B');
    assert.deepEqual(rows[0].shiftNames, ['Morning', 'Evening']);
    assert.equal(rows[0].hasAc, true);
});

test('the directory still lists assigned desks and temporary seats when floor data is missing', () => {
    const rows = studentRoster([
        { _id: 'a', seatNumbers: ['10', '25'], shifts: [{ name: 'AM' }, { name: 'PM' }] },
        { _id: 'b', seat: { number: '15', room: { roomId: 'C' } }, isTemporary: true },
    ], []);
    assert.equal(rows[0].desks, '10, 25');
    assert.deepEqual(rows[0].shiftNames, ['AM', 'PM']);
    assert.equal(rows[1].desks, '15');
    assert.equal(rows[1].roomId, 'C');
});
