# Use Node.js 18 as the base image
FROM node:18-slim

# Set the working directory
WORKDIR /app

# Copy package.json and package-lock.json
COPY package*.json ./

# Install dependencies
RUN npm install

# Copy the rest of the application code
COPY . .

# Build the TypeScript code (optional, but recommended for production)
# RUN npx tsc

# Command to run the application
# We use ts-node to run the script directly for simplicity in this setup
CMD ["npx", "ts-node", "index.ts"]
