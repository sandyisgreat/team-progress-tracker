pipeline {
    agent any
    
    tools {
        // This name must match the one configured in Manage Jenkins > Global Tool Configuration
        nodejs 'NodeJS 14.14.0'


    }

    triggers {
        // Runs at 10:00 AM PST (18:00 UTC) every Wednesday
        cron('H 18 * * 3')

    }

    environment {
        // Map Jenkins Credentials to Environment Variables
        JIRA_SITE_URL    = credentials('JIRA_SITE_URL')
        JIRA_USER_EMAIL  = credentials('JIRA_USER_EMAIL')
        JIRA_API_TOKEN   = credentials('JIRA_API_TOKEN')
        JIRA_BOARD_ID    = credentials('JIRA_BOARD_ID')
        SLACK_BOT_TOKEN  = credentials('JIRA_SLACK_BOT_TOKEN')
        SLACK_CANVAS_ID  = credentials('JIRA_SLACK_CANVAS_ID')
    }

    stages {
        stage('Install Dependencies') {
            steps {
                sh 'npm install'
            }
        }
        stage('Run Progress Tracker') {
            steps {
                sh 'NODE_OPTIONS="--loader ts-node/esm --no-warnings" npx ts-node index.ts'
            }
        }

    }

    post {
        failure {
            echo 'Team Progress Tracker failed to run.'
        }
        success {
            echo 'Team Progress Tracker updated successfully!'
        }
    }
}
