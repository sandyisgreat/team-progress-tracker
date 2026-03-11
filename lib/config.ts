import dotenv from 'dotenv';

dotenv.config();

function required(name: string): string {
    const value = process.env[name]?.trim();
    if (!value) {
        throw new Error(`Missing required environment variable: ${name}`);
    }
    return value;
}

function optionalNumber(name: string, defaultValue: number): number {
    const raw = process.env[name]?.trim();
    if (!raw) return defaultValue;
    const parsed = Number(raw);
    if (!Number.isFinite(parsed) || parsed < 1) {
        throw new Error(`Invalid numeric environment variable: ${name}=${raw}`);
    }
    return parsed;
}

export const appConfig = {
    jiraSiteUrl: required('JIRA_SITE_URL'),
    jiraApiToken: required('JIRA_API_TOKEN'),
    jiraBoardId: required('JIRA_BOARD_ID'),
    slackBotToken: required('SLACK_BOT_TOKEN'),
    slackCanvasIds: required('SLACK_CANVAS_ID').split(',').map(id => id.trim()).filter(Boolean),
    jiraPageSize: optionalNumber('JIRA_PAGE_SIZE', 50),
    jiraRequestConcurrency: optionalNumber('JIRA_REQUEST_CONCURRENCY', 5),
    apiRetryAttempts: optionalNumber('API_RETRY_ATTEMPTS', 3),
    apiRetryBaseDelayMs: optionalNumber('API_RETRY_BASE_DELAY_MS', 800)
};

if (appConfig.slackCanvasIds.length === 0) {
    throw new Error('SLACK_CANVAS_ID must include at least one canvas ID');
}
