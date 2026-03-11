# Team Progress Tracker 🚀

An automated Node.js application that generates professional, executive-ready Jira progress reports and posts them directly to a Slack Canvas.

## Key Features
*   **Epic-Grouped Reports**: Automatically organizes tasks under their respective Epics.
*   **Assignee-Grouped Layout**: Groups work by individual contributor for better visibility.
*   **Smart Narratives**: Generates weekly status summaries, highlighting transitions and active work.
*   **Time Tracking**: Displays logged effort and active duration for in-progress tasks.
*   **Visual Progress**: Uses strikethroughs for completed tasks to focus on remaining work.
*   **Reliable API Handling**: Supports retries, paginated Jira reads, and bounded concurrency for board-scale usage.
*   **Automated Scheduling**: Supports Jenkins and local cron automation.

## Setup & Configuration
1.  **Environment Variables**: Copy `.env.template` to `.env` and fill in Jira/Slack credentials.
2.  **Execution Options**:
    *   **Option A: Jenkins (Recommended)**: If you have permissions, use the `Jenkinsfile` to create a Pipeline job.
    *   **Option B: Local Cron Job**: 
        1. Set your desired time in `.env` using `REPORT_SCHEDULE` (cron format).
        2. Run `./sync-schedule.sh` to sync it with your system.
    *   **Option C: Manual Run**: Simply run the helper script whenever you need a report:
        ```bash
        ./run-report.sh
        ```
3.  **Slack Canvas**: Ensure the bot has `canvases:write` permission and access to the target canvas IDs.

## CLI Usage
```bash
# Scheduled/default mode (last 7 days + updates Slack)
npm run dev

# Historical range preview only (no Slack updates)
npm run dev -- --start 2026-03-01 --end 2026-03-07 --dry-run

# Historical range with Slack update
npm run dev -- --start 2026-03-01 --end 2026-03-07
```

## Local Execution
```bash
npm install
npm run dev
```

## Quality Checks
```bash
npm run typecheck
npm test
```

---
_Streamlining team updates, one report at a time._
