import axios from 'axios';
import { appConfig } from './config.js';
import { withRetry } from './http.js';

export async function updateSlackCanvas(markdownContent: string): Promise<boolean> {
    let allSuccess = true;

    for (const canvasId of appConfig.slackCanvasIds) {
        try {
            console.log(`Updating Slack Canvas: ${canvasId}...`);

            await withRetry(
                () => axios.post(
                    'https://slack.com/api/canvases.edit',
                    {
                        canvas_id: canvasId,
                        changes: [
                            {
                                operation: 'rename',
                                title_content: {
                                    type: 'markdown',
                                    markdown: 'Team Progress Tracker'
                                }
                            }
                        ]
                    },
                    {
                        headers: {
                            'Authorization': `Bearer ${appConfig.slackBotToken}`,
                            'Content-Type': 'application/json; charset=utf-8'
                        }
                    }
                ),
                appConfig.apiRetryAttempts,
                appConfig.apiRetryBaseDelayMs,
                `Slack rename for canvas ${canvasId}`
            );

            const response = await withRetry(
                () => axios.post(
                    'https://slack.com/api/canvases.edit',
                    {
                        canvas_id: canvasId,
                        changes: [
                            {
                                operation: 'insert_at_start',
                                document_content: {
                                    type: 'markdown',
                                    markdown: markdownContent
                                }
                            }
                        ]
                    },
                    {
                        headers: {
                            'Authorization': `Bearer ${appConfig.slackBotToken}`,
                            'Content-Type': 'application/json; charset=utf-8'
                        }
                    }
                ),
                appConfig.apiRetryAttempts,
                appConfig.apiRetryBaseDelayMs,
                `Slack content update for canvas ${canvasId}`
            );

            if (response.data.ok) {
                console.log(`Successfully updated Slack Canvas: ${canvasId}`);
            } else {
                console.error(`Error updating Slack Canvas ${canvasId}:`, response.data.error);
                allSuccess = false;
            }
        } catch (error) {
            console.error(`Error calling Slack API for Canvas ${canvasId}:`, error);
            allSuccess = false;
        }
    }

    return allSuccess;
}

