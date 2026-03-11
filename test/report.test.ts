import test from 'node:test';
import assert from 'node:assert/strict';
import { buildWeeklySummary, generateEpicNarrative, generateIssueLine } from '../lib/report.js';
import type { JiraIssueDetail } from '../lib/jira.js';

function mockIssue(overrides: Partial<JiraIssueDetail>): JiraIssueDetail {
    return {
        id: '1',
        key: 'TP-1',
        summary: 'Implement summary generator',
        status: 'In Progress',
        assignee: 'Sandeep',
        updated: new Date('2026-03-05T10:00:00Z').toISOString(),
        created: new Date('2026-03-01T10:00:00Z').toISOString(),
        comments: [],
        statusChanges: [],
        pullRequests: [],
        ...overrides
    };
}

test('generateEpicNarrative reports all done state', () => {
    const start = new Date('2026-03-01T00:00:00Z');
    const end = new Date('2026-03-07T23:59:59Z');
    const narrative = generateEpicNarrative(
        [
            mockIssue({ status: 'Done' }),
            mockIssue({ status: 'Closed', key: 'TP-2' })
        ],
        start,
        end
    );
    assert.match(narrative, /All 2 tracked tasks reached 'Done' or 'Closed' status/);
});

test('generateIssueLine includes remaining work marker', () => {
    const start = new Date('2026-03-01T00:00:00Z');
    const end = new Date('2026-03-07T23:59:59Z');
    const line = generateIssueLine(
        mockIssue({
            comments: [
                {
                    author: 'Reviewer',
                    body: 'Remaining: add pagination and retry support',
                    created: '2026-03-03T10:00:00Z'
                }
            ]
        }),
        start,
        end
    );
    assert.match(line, /Remaining:/);
});

test('buildWeeklySummary returns null for inactive issues', () => {
    const start = new Date('2026-03-01T00:00:00Z');
    const end = new Date('2026-03-07T23:59:59Z');
    const summary = buildWeeklySummary(
        [
            mockIssue({
                comments: [],
                statusChanges: []
            })
        ],
        start,
        end
    );
    assert.equal(summary, null);
});

test('buildWeeklySummary groups active issue into epic section', () => {
    const start = new Date('2026-03-01T00:00:00Z');
    const end = new Date('2026-03-07T23:59:59Z');
    const summary = buildWeeklySummary(
        [
            mockIssue({
                epicKey: 'EPIC-1',
                epicName: 'Automation',
                statusChanges: [
                    {
                        from: 'To Do',
                        to: 'In Progress',
                        created: '2026-03-04T11:00:00Z'
                    }
                ]
            })
        ],
        start,
        end
    );
    assert.ok(summary);
    assert.match(summary!, /Epic: Automation \(EPIC-1\)/);
});
