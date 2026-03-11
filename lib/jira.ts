import axios from 'axios';
import dotenv from 'dotenv';

dotenv.config();

const JIRA_SITE_URL = process.env.JIRA_SITE_URL;
const JIRA_API_TOKEN = process.env.JIRA_API_TOKEN;
const JIRA_BOARD_ID = process.env.JIRA_BOARD_ID;

export interface JiraComment {
    author: string;
    body: string;
    created: string;
}

export interface JiraStatusChange {
    from: string;
    to: string;
    created: string;
}

export interface JiraPR {
    id: string;
    name: string;
    status: string;
    url: string;
}

export interface JiraIssueDetail {
    id: string;
    key: string;
    summary: string;
    status: string;
    assignee: string;
    updated: string;
    created: string;
    epicKey?: string;
    epicName?: string;
    comments: JiraComment[];
    statusChanges: JiraStatusChange[];
    pullRequests: JiraPR[];
    timeTracking?: {
        originalEstimateSeconds?: number;
        remainingEstimateSeconds?: number;
        timeSpentSeconds?: number;
    };
}

export async function fetchWeeklyJiraUpdates(startDate?: Date, endDate?: Date): Promise<JiraIssueDetail[]> {
    if (!JIRA_SITE_URL || !JIRA_API_TOKEN || !JIRA_BOARD_ID) {
        console.error('Jira credentials or Board ID missing');
        return [];
    }

    const headers = {
        'Authorization': `Bearer ${JIRA_API_TOKEN}`,
        'Accept': 'application/json'
    };

    let jql = `updated >= "-7d"`;
    let filterDate = new Date();
    filterDate.setDate(filterDate.getDate() - 7);

    if (startDate) {
        const startStr = startDate.toISOString().split('T')[0];
        if (endDate) {
            const endStr = endDate.toISOString().split('T')[0];
            jql = `updated >= "${startStr}" AND updated <= "${endStr}"`;
            filterDate = startDate;
        } else {
            jql = `updated >= "${startStr}"`;
            filterDate = startDate;
        }
    }

    jql += ` ORDER BY updated DESC`;

    try {
        // 1. Fetch issues from board
        const response = await axios.get(`${JIRA_SITE_URL}/rest/agile/1.0/board/${JIRA_BOARD_ID}/issue`, {
            params: {
                jql,
                fields: 'summary,status,updated,created,comment,parent,epic,assignee,timetracking',
                expand: 'changelog'
            },
            headers
        });

        const issues: JiraIssueDetail[] = await Promise.all(response.data.issues.map(async (issue: any) => {
            const issueId = issue.id;
            const issueKey = issue.key;
            const assignee = issue.fields.assignee?.displayName || 'Unassigned';

            // 2. Fetch Dev Status (PRs)
            let pullRequests: JiraPR[] = [];
            try {
                const devStatusResponse = await axios.get(
                    `${JIRA_SITE_URL}/rest/dev-status/latest/issue/detail?issueId=${issueId}&applicationType=bitbucket&dataType=pullrequest`,
                    { headers }
                );

                if (devStatusResponse.data.detail && devStatusResponse.data.detail.length > 0) {
                    pullRequests = devStatusResponse.data.detail[0].pullRequests.map((pr: any) => ({
                        id: pr.id,
                        name: pr.name,
                        status: pr.status,
                        url: pr.url
                    }));
                }
            } catch (devError) {
                // Silently fail dev status if not available
            }

            const comments = (issue.fields.comment?.comments || [])
                .filter((c: any) => new Date(c.created) >= filterDate)
                .map((c: any) => ({
                    author: c.author.displayName,
                    body: c.body,
                    created: c.created
                }));

            const statusChanges = (issue.changelog?.histories || [])
                .filter((h: any) => new Date(h.created) >= filterDate)
                .flatMap((h: any) =>
                    h.items
                        .filter((item: any) => item.field === 'status')
                        .map((item: any) => ({
                            from: item.fromString,
                            to: item.toString,
                            created: h.created
                        }))
                );

            // Extract Epic info
            let epicKey = issue.fields.parent?.key || issue.fields.epic?.key;
            let epicName = issue.fields.parent?.fields?.summary || issue.fields.epic?.name;

            return {
                id: issueId,
                key: issueKey,
                summary: issue.fields.summary,
                status: issue.fields.status.name,
                assignee,
                updated: issue.fields.updated,
                created: issue.fields.created,
                epicKey,
                epicName,
                comments,
                statusChanges,
                pullRequests,
                timeTracking: issue.fields.timetracking ? {
                    originalEstimateSeconds: issue.fields.timetracking.originalEstimateSeconds,
                    remainingEstimateSeconds: issue.fields.timetracking.remainingEstimateSeconds,
                    timeSpentSeconds: issue.fields.timetracking.timeSpentSeconds
                } : undefined
            };
        }));

        return issues;
    } catch (error: any) {
        console.error('Error fetching Jira updates:', error.response?.status || error.message);
        return [];
    }
}
