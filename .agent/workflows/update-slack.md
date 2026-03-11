---
description: how to run and maintain the team progress tracker
---

# Team Progress Tracker Workflow

This workflow automates weekly Jira update collection and posts a summary to Slack Canvas.

## Prerequisites

1.  **Environment Variables**: Ensure you have a `.env` file based on `.env.template` with valid credentials.
2.  **Secrets**: If using CI, add all variables in `.env.template` as secure secrets.

## Manual Execution

To run the update manually:

1. Install dependencies:
```bash
npm install
```

2. Run the script:
```bash
npx ts-node index.ts
```

3. Optional dry-run for a date window:
```bash
node --loader ts-node/esm index.ts --start 2026-03-01 --end 2026-03-07 --dry-run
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
- **Slack Formatting**: Modify `index.ts` to change the layout of the Slack message.

## Troubleshooting

- **Auth Errors**: Check that your API tokens haven't expired.
- **No Data**: Ensure there were updates in Jira or meetings in Teams in the last 7 days.
