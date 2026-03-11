import axios from 'axios';
import dotenv from 'dotenv';

dotenv.config();

const SLACK_BOT_TOKEN = process.env.SLACK_BOT_TOKEN;
const SLACK_CANVAS_ID = process.env.SLACK_CANVAS_ID;

export async function updateSlackCanvas(markdownContent: string): Promise<boolean> {
    if (!SLACK_BOT_TOKEN || !SLACK_CANVAS_ID) {
        console.error('Slack Bot Token or Canvas ID missing');
        return false;
    }

    const canvasIds = SLACK_CANVAS_ID.split(',').map(id => id.trim());
    let allSuccess = true;

    for (const canvasId of canvasIds) {
        try {
            console.log(`Updating Slack Canvas: ${canvasId}...`);

            // 1. Rename the Canvas (Sets the big title at the top)
            await axios.post(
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
                        'Authorization': `Bearer ${SLACK_BOT_TOKEN}`,
                        'Content-Type': 'application/json; charset=utf-8'
                    }
                }
            );

            // 2. Insert the Weekly Report at the start of the content area
            const response = await axios.post(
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
                        'Authorization': `Bearer ${SLACK_BOT_TOKEN}`,
                        'Content-Type': 'application/json; charset=utf-8'
                    }
                }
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

