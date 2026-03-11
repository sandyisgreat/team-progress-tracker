import { fetchWeeklyJiraUpdates } from './lib/jira.js';
import { updateSlackCanvas } from './lib/slack.js';
import { buildWeeklySummary } from './lib/report.js';
import './lib/config.js';

interface CliArgs {
    startDate: Date | undefined;
    endDate: Date | undefined;
    dryRun: boolean;
    noSlack: boolean;
}

function parseCliArgs(argv: string[]): CliArgs {
    let startDate: Date | undefined;
    let endDate: Date | undefined;
    let dryRun = false;
    let noSlack = false;

    for (let i = 0; i < argv.length; i += 1) {
        const arg = argv[i];
        if (!arg) continue;

        if (arg === '--dry-run') {
            dryRun = true;
            continue;
        }
        if (arg === '--no-slack') {
            noSlack = true;
            continue;
        }
        if (arg === '--start' && argv[i + 1]) {
            startDate = new Date(argv[i + 1]!);
            i += 1;
            continue;
        }
        if (arg === '--end' && argv[i + 1]) {
            endDate = new Date(argv[i + 1]!);
            i += 1;
            continue;
        }
    }

    if (startDate && Number.isNaN(startDate.getTime())) {
        throw new Error('Invalid --start date. Use ISO format, e.g. 2026-03-01');
    }
    if (endDate && Number.isNaN(endDate.getTime())) {
        throw new Error('Invalid --end date. Use ISO format, e.g. 2026-03-07');
    }
    if (startDate && !endDate) {
        throw new Error('When using --start you must also provide --end');
    }
    if (endDate && !startDate) {
        throw new Error('When using --end you must also provide --start');
    }

    return { startDate, endDate, dryRun, noSlack };
}

async function generateWeeklySummary(options: CliArgs) {
    const { startDate, endDate, dryRun, noSlack } = options;
    // If no dates provided, default to the last 7 full days
    const end = endDate || new Date();
    const start = startDate || new Date(end.getTime() - 7 * 24 * 60 * 60 * 1000);

    // Set start to beginning of day and end to end of day for consistency
    if (!startDate) start.setHours(0, 0, 0, 0);
    if (!endDate) end.setHours(23, 59, 59, 999);

    console.log(`Fetching Jira updates from ${start.toDateString()} to ${end.toDateString()}...`);

    const allIssues = await fetchWeeklyJiraUpdates(start, end);
    const summary = buildWeeklySummary(allIssues, start, end);
    if (!summary) {
        console.log('No active Jira updates found for this period.');
        return;
    }

    console.log('Generated Summary:\n', summary);

    if (dryRun || noSlack) {
        console.log('Skipping Slack update (--dry-run/--no-slack).');
        return;
    }

    // Only update Slack on default scheduled runs unless explicitly asked through CLI dates.
    if (!startDate || (!dryRun && !noSlack)) {
        const success = await updateSlackCanvas(summary);
        if (success) {
            console.log('Successfully updated Slack Canvas!');
        } else {
            console.error('Failed to update Slack Canvas.');
        }
    }
}

const args = process.argv.slice(2);
const options = parseCliArgs(args);
generateWeeklySummary(options).catch(err => {
        console.error('Error in weekly summary generation:', err);
    process.exitCode = 1;
});
