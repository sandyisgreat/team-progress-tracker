import { fetchWeeklyJiraUpdates } from './lib/jira.js';
import type { JiraIssueDetail } from './lib/jira.js';
import { updateSlackCanvas } from './lib/slack.js';
import dotenv from 'dotenv';

dotenv.config();

async function generateWeeklySummary(startDate?: Date, endDate?: Date) {
    // If no dates provided, default to the last 7 full days
    const end = endDate || new Date();
    const start = startDate || new Date(end.getTime() - 7 * 24 * 60 * 60 * 1000);

    // Set start to beginning of day and end to end of day for consistency
    if (!startDate) start.setHours(0, 0, 0, 0);
    if (!endDate) end.setHours(23, 59, 59, 999);

    console.log(`Fetching Jira updates from ${start.toDateString()} to ${end.toDateString()}...`);

    const allIssues = await fetchWeeklyJiraUpdates(start, end);

    // Strict filtering: Only include issues with status changes or comments in the target week
    const activeIssues = allIssues.filter(issue => {
        const hasStatusChange = issue.statusChanges.some(change => {
            const changeDate = new Date(change.created);
            return changeDate >= start && changeDate <= end;
        });
        const hasComment = issue.comments.some(comment => {
            const commentDate = new Date(comment.created);
            return commentDate >= start && commentDate <= end;
        });
        return hasStatusChange || hasComment;
    });

    if (activeIssues.length === 0) {
        console.log('No active Jira updates found for this period.');
        return;
    }

    // Group issues by Epic
    const epics: Record<string, { name: string; issues: JiraIssueDetail[] }> = {};
    const noEpicIssues: JiraIssueDetail[] = [];

    activeIssues.forEach(issue => {
        if (issue.epicKey) {
            if (!epics[issue.epicKey]) {
                epics[issue.epicKey] = { name: issue.epicName || 'Unnamed Epic', issues: [] };
            }
            epics[issue.epicKey]!.issues.push(issue);
        } else {
            noEpicIssues.push(issue);
        }
    });

    let summary = `## 📅 Weekly Report - ${start.toLocaleDateString('en-GB')} to ${end.toLocaleDateString('en-GB')}\n`;
    summary += `--- \n\n`;

    // Process Epics
    for (const [epicKey, data] of Object.entries(epics)) {
        summary += `### **🚀 Epic: ${data.name} (${epicKey})**\n`;

        // Generate Narrative Epic Summary
        const epicNarrative = generateEpicNarrative(data.issues, start, end);
        summary += `> ${epicNarrative}\n\n`;

        // Group by Assignee
        const byAssignee: Record<string, JiraIssueDetail[]> = {};
        data.issues.forEach(issue => {
            if (!byAssignee[issue.assignee]) byAssignee[issue.assignee] = [];
            byAssignee[issue.assignee]!.push(issue);
        });

        for (const [assignee, assigneeIssues] of Object.entries(byAssignee)) {
            summary += `**👤 ${assignee}**\n`;
            assigneeIssues.forEach(issue => {
                summary += generateIssueLine(issue, start, end);
            });
            summary += `\n`;
        }
        summary += `--- \n\n`;
    }

    // Process issues without Epics
    if (noEpicIssues.length > 0) {
        summary += `### 📋 Other Tasks & Maintenance\n`;

        const byAssignee: Record<string, JiraIssueDetail[]> = {};
        noEpicIssues.forEach(issue => {
            if (!byAssignee[issue.assignee]) byAssignee[issue.assignee] = [];
            byAssignee[issue.assignee]!.push(issue);
        });

        for (const [assignee, assigneeIssues] of Object.entries(byAssignee)) {
            summary += `**👤 ${assignee}**\n`;
            assigneeIssues.forEach(issue => {
                summary += generateIssueLine(issue, start, end);
            });
            summary += `\n`;
        }
    }

    summary += `--- \n`;
    summary += `_Report generated automatically by Team Progress Tracker._`;

    console.log('Generated Summary:\n', summary);

    // Only update Slack if not a manual historical run (or if explicitly requested)
    if (!startDate) {
        const success = await updateSlackCanvas(summary);
        if (success) {
            console.log('Successfully updated Slack Canvas!');
        } else {
            console.error('Failed to update Slack Canvas.');
        }
    }
}

function generateEpicNarrative(issues: JiraIssueDetail[], start: Date, end: Date): string {
    const issueStats = issues.map(issue => {
        // Determine effective status at the end of the week
        let effectiveStatus = issue.status;
        const relevantChanges = issue.statusChanges.filter(c => {
            const d = new Date(c.created);
            return d >= start && d <= end;
        });
        if (relevantChanges.length > 0 && relevantChanges[0]) {
            effectiveStatus = relevantChanges[0].to;
        }

        const { loggedDays, calendarDays } = calculateActiveDays(issue);

        // Transitions in the target week
        const transitions = issue.statusChanges.filter(c => {
            const d = new Date(c.created);
            return d >= start && d <= end;
        });

        return {
            key: issue.key,
            status: effectiveStatus.toLowerCase(),
            loggedDays: parseFloat(loggedDays),
            calendarDays,
            transitions
        };
    });

    const completed = issueStats.filter(s => ['done', 'completed', 'closed'].includes(s.status)).length;
    const total = issueStats.length;
    const activeTasks = issueStats.filter(s => !['done', 'completed', 'closed'].includes(s.status));
    const movedToQA = issueStats.filter(s => s.transitions.some(t => t.to.toLowerCase().includes('qa') || t.to.toLowerCase().includes('review'))).length;
    const movedToDone = issueStats.filter(s => s.transitions.some(t => ['done', 'completed', 'closed'].includes(t.to.toLowerCase()))).length;

    let narrative = '';
    if (completed === total && total > 0) {
        narrative = `Successfully concluded all active workstreams for this epic during this period. All ${total} tracked tasks reached 'Done' or 'Closed' status. `;
    } else {
        if (movedToDone > 0) {
            narrative += `${movedToDone} tasks were finalized this week. `;
        }
        if (movedToQA > 0) {
            narrative += `${movedToQA} tasks transitioned to QA/Review for validation. `;
        }

        if (activeTasks.length > 0) {
            narrative += `The team is currently focusing on ${activeTasks.length} active items. `;
        }
    }

    if (!narrative) {
        narrative = `Active development is ongoing. Team is focused on moving current tasks towards the review phase.`;
    }

    return narrative.trim();
}

function calculateActiveDays(issue: JiraIssueDetail): { loggedDays: string; calendarDays: number } {
    // 1. Logged Days (from worklogs/timetracking)
    const loggedSeconds = issue.timeTracking?.timeSpentSeconds || 0;
    const loggedDays = (loggedSeconds / (8 * 3600)).toFixed(1);

    // 2. Calendar Days Active
    const activeStatuses = ['in progress', 'development', 'testing', 'qa', 'in review', 'review'];

    // Find the first time it moved into an active status
    const firstActiveChange = [...issue.statusChanges]
        .reverse()
        .find(c => activeStatuses.some(s => c.to.toLowerCase().includes(s)));

    let startDate: Date;
    if (firstActiveChange) {
        startDate = new Date(firstActiveChange.created);
    } else if (activeStatuses.some(s => issue.status.toLowerCase().includes(s))) {
        // Fallback: If currently active but no status change found, use creation date
        startDate = new Date(issue.created);
    } else {
        // If not currently active and never was (according to changelog), return 0
        return { loggedDays, calendarDays: 0 };
    }

    const now = new Date();
    const diffMs = now.getTime() - startDate.getTime();
    const calendarDays = Math.max(1, Math.ceil(diffMs / (24 * 3600 * 1000)));

    return { loggedDays, calendarDays };
}

function generateIssueLine(issue: JiraIssueDetail, start: Date, end: Date): string {
    let updateText = `**${issue.status}**`;

    // Find the most significant status change in the target week
    const relevantChanges = issue.statusChanges.filter(c => {
        const d = new Date(c.created);
        return d >= start && d <= end;
    });

    if (relevantChanges.length > 0) {
        const latest = relevantChanges[0];
        if (latest) {
            updateText = `**${latest.to}**`;
        }
    }

    // Check for relevant comments in the target week
    const relevantComments = issue.comments.filter(c => {
        const d = new Date(c.created);
        return d >= start && d <= end;
    });

    let remainingWork = '';
    if (relevantComments.length > 0 && relevantComments[0]) {
        const latestComment = relevantComments[0].body;

        // Heuristic for extracting "remaining" tasks
        const remainingKeywords = ['remaining', 'pending', 'todo', 'left', 'still need', 'to do'];
        const lines = latestComment.split('\n');
        const remainingLine = lines.find(line =>
            remainingKeywords.some(kw => line.toLowerCase().includes(kw))
        );

        if (remainingLine) {
            remainingWork = remainingLine.trim();
        }

        if (latestComment.length < 150 && !remainingWork) {
            updateText += ` - ${latestComment}`;
        }
    }

    const { loggedDays, calendarDays } = calculateActiveDays(issue);

    // Use the status displayed in the report (updateText) to determine if it's "Done"
    // We strip the markdown bolding for the check
    const displayStatus = updateText.replace(/\*\*/g, '').toLowerCase();
    const isDone = ['done', 'completed', 'closed'].includes(displayStatus);

    // Only show Active days if it's not Done AND calendarDays > 0
    let timeMetrics = `(Logged: ${loggedDays}d)`;
    if (!isDone && calendarDays > 0) {
        timeMetrics = `(Logged: ${loggedDays}d, Active: ${calendarDays}d)`;
    }

    const jiraUrl = process.env.JIRA_SITE_URL;
    const issueLink = jiraUrl ? `[${issue.key}](${jiraUrl}/browse/${issue.key})` : `**${issue.key}**`;
    let line = `* ${issueLink} - ${issue.summary} - ${updateText} ${timeMetrics}\n`;

    if (isDone) {
        line = `* ~~${issueLink} - ${issue.summary} - ${updateText} ${timeMetrics}~~\n`;
    }

    if (remainingWork) {
        line += `  > ⏳ **Remaining:** ${remainingWork}\n`;
    }

    if (issue.pullRequests.length > 0) {
        const prDetails = issue.pullRequests.map(pr => `[PR: ${pr.status}]`).join(' ');
        line += `  _Dev Status: ${prDetails}_\n`;
    }

    return line;
}

// Support command line arguments for historical runs
const args = process.argv.slice(2);
if (args.length >= 2 && args[0] && args[1]) {
    const start = new Date(args[0]);
    const end = new Date(args[1]);
    generateWeeklySummary(start, end).catch(console.error);
} else {
    generateWeeklySummary().catch(err => {
        console.error('Error in weekly summary generation:', err);
    });
}
