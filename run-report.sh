# Navigate to the project directory
cd "$(dirname "$0")"
PROJECT_DIR=$(pwd)

# Load environment variables safely
if [ -f .env ]; then
    while IFS='=' read -r key value || [ -n "$key" ]; do
        [[ $key =~ ^#.*$ ]] && continue
        [[ -z $key ]] && continue
        # Remove surrounding quotes and carriage returns
        value=$(echo "$value" | sed -e 's/^"//' -e 's/"$//' -e 's/\r//g')
        export "$key"="$value"
    done < .env
fi

# Default schedule if not set (Wednesday at 10:00 AM)
REPORT_SCHEDULE=${REPORT_SCHEDULE:-"0 10 * * 3"}


if [ "$1" == "setup" ]; then
    echo "⚙️  Setting up crontab with schedule: $REPORT_SCHEDULE"
    (crontab -l 2>/dev/null | grep -v "run-report.sh"; echo "$REPORT_SCHEDULE $PROJECT_DIR/run-report.sh >> $PROJECT_DIR/cron.log 2>&1") | crontab -
    echo "✅ Crontab updated!"
    exit 0
fi

echo "🚀 Starting Team Progress Tracker..."
NODE_OPTIONS="--loader ts-node/esm --no-warnings" npx ts-node index.ts


if [ $? -eq 0 ]; then
    echo "✅ Report generated and posted successfully!"
else
    echo "❌ Error: Failed to generate report."
    exit 1
fi
