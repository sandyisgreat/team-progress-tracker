---
description: how to run and maintain the team progress tracker
---

# Team Progress Tracker Workflow

This workflow automates the weekly collection of Jira updates and Teams meeting notes, posting a summary to Slack.

## Prerequisites

1.  **Environment Variables**: Ensure you have a `.env` file based on `.env.template` with valid credentials.
2.  **GitHub Secrets**: If using the GitHub Action, add all variables in `.env.template` as repository secrets.

## Manual Execution

To run the update manually:

// turbo
1. Install dependencies:
```bash
npm install
```

// turbo
2. Run the script:
```bash
npx ts-node index.ts
```

## Docker Execution

1. Build the image:
```bash
docker build -t team-progress-tracker .
```

2. Run the container:
```bash
docker run --env-file .env team-progress-tracker
```

## Maintenance

- **Slack Canvas**: The app updates an existing Canvas. Ensure the `SLACK_CANVAS_ID` is correct and the Bot Token has `canvases:write` permissions.

- **Jira JQL**: The query is defined in `lib/jira.ts`. It fetches issues from the board specified by `JIRA_BOARD_ID`.
- **Teams Notes**: The app reads from `data/teams-notes.txt`. You should set up a Power Automate flow to append meeting summaries to this file.
- **Slack Formatting**: Modify `index.ts` to change the layout of the Slack message.

## Troubleshooting

- **Auth Errors**: Check that your API tokens haven't expired.
- **No Data**: Ensure there were updates in Jira or meetings in Teams in the last 7 days.
