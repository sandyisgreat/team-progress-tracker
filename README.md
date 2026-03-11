# Team Progress Tracker 🚀

An automated Node.js application that generates professional, executive-ready Jira progress reports and posts them directly to a Slack Canvas.

## Key Features
*   **Epic-Grouped Reports**: Automatically organizes tasks under their respective Epics.
*   **Assignee-Grouped Layout**: Groups work by individual contributor for better visibility.
*   **Smart Narratives**: Generates weekly status summaries, highlighting transitions and active work.
*   **Time Tracking**: Displays logged effort and active duration for in-progress tasks.
*   **Visual Progress**: Uses strikethroughs for completed tasks to focus on remaining work.
*   **Automated Scheduling**: Fully integrated with Bitbucket Pipelines for weekly Monday morning updates.

## Setup & Configuration
1.  **Environment Variables**: Copy `.env.template` to `.env` and fill in your Jira and Slack credentials.
2.  **Execution Options**:
    *   **Option A: Jenkins (Recommended)**: If you have permissions, use the `Jenkinsfile` to create a Pipeline job.
    *   **Option B: Local Cron Job**: 
        1. Set your desired time in `.env` using `REPORT_SCHEDULE` (cron format).
        2. Run `./sync-schedule.sh` to sync it with your system.
    *   **Option C: Manual Run**: Simply run the helper script whenever you need a report:
        ```bash
        ./run-report.sh
        ```
3.  **Slack Canvas**: Ensure your Slack Bot has `canvases:write` permissions and is added to the channel.

## Local Execution
```bash
npm install
npm run dev
```

---
_Streamlining team updates, one report at a time._
