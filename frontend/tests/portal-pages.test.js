import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { sectionFor, studentPath, studentPages } from '../src/components/portal/studentPages.js';

test('all student routes have a heading and a loading layout', () => {
    const app = readFileSync(new URL('../src/App.jsx', import.meta.url), 'utf8');
    const routes = [...app.matchAll(/path="(\/student(?:\/[^"]+)?)"/g)].map(match => studentPath(match[1]));
    assert.deepEqual(routes.sort(), Object.keys(studentPages).sort());
    for (const [title, , layout] of Object.values(studentPages)) {
        assert.ok(title);
        assert.match(layout, /^(dashboard|split|stats|shelf|list|chat|form|map)$/);
    }
});

test('the sidebar keeps the parent section selected on detail pages', () => {
    assert.equal(sectionFor(studentPath('/student/')), 'overview');
    assert.equal(sectionFor(studentPath('/student/find-seat/')), 'seat');
    assert.equal(sectionFor(studentPath('/student/view-seats')), 'seat');
    assert.equal(sectionFor(studentPath('/student/ai/study-planner')), 'learning');
    assert.equal(sectionFor(studentPath('/student/attendance')), 'attendance');
    assert.equal(sectionFor(studentPath('/student/planner')), '');
});
