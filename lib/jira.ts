import axios from 'axios';
import { appConfig } from './config.js';
import { mapWithConcurrency, withRetry } from './http.js';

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
    const headers = {
        'Authorization': `Bearer ${appConfig.jiraApiToken}`,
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
        const allBoardIssues: any[] = [];
        let startAt = 0;

        while (true) {
            const response = await withRetry(
                () => axios.get(`${appConfig.jiraSiteUrl}/rest/agile/1.0/board/${appConfig.jiraBoardId}/issue`, {
                    params: {
                        jql,
                        fields: 'summary,status,updated,created,comment,parent,epic,assignee,timetracking',
                        expand: 'changelog',
                        startAt,
                        maxResults: appConfig.jiraPageSize
                    },
                    headers
                }),
                appConfig.apiRetryAttempts,
                appConfig.apiRetryBaseDelayMs,
                `Jira board search page startAt=${startAt}`
            );

            const pageIssues = response.data.issues || [];
            allBoardIssues.push(...pageIssues);

            const total = response.data.total || allBoardIssues.length;
            startAt += pageIssues.length;
            if (startAt >= total || pageIssues.length === 0) {
                break;
            }
        }

        console.log(`Fetched ${allBoardIssues.length} Jira issues from board search.`);

        const issues: JiraIssueDetail[] = await mapWithConcurrency(
            allBoardIssues,
            appConfig.jiraRequestConcurrency,
            async (issue: any) => {
            const issueId = issue.id;
            const issueKey = issue.key;
            const assignee = issue.fields.assignee?.displayName || 'Unassigned';

            let pullRequests: JiraPR[] = [];
            try {
                const devStatusResponse = await withRetry(
                    () => axios.get(
                        `${appConfig.jiraSiteUrl}/rest/dev-status/latest/issue/detail?issueId=${issueId}&applicationType=bitbucket&dataType=pullrequest`,
                        { headers }
                    ),
                    appConfig.apiRetryAttempts,
                    appConfig.apiRetryBaseDelayMs,
                    `Jira dev-status lookup for ${issueKey}`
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
                console.warn(`Dev status lookup failed for ${issueKey}. Continuing without PR metadata.`);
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

            let epicKey = issue.fields.parent?.key || issue.fields.epic?.key;
            let epicName = issue.fields.parent?.fields?.summary || issue.fields.epic?.name;

            const baseIssue: JiraIssueDetail = {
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
                pullRequests
            };

            if (issue.fields.timetracking) {
                baseIssue.timeTracking = {
                    originalEstimateSeconds: issue.fields.timetracking.originalEstimateSeconds,
                    remainingEstimateSeconds: issue.fields.timetracking.remainingEstimateSeconds,
                    timeSpentSeconds: issue.fields.timetracking.timeSpentSeconds
                };
            }

            return baseIssue;
        });

        return issues;
    } catch (error: any) {
        console.error('Error fetching Jira updates:', error.response?.status || error.message);
        return [];
    }
}
