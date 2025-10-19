#!/bin/bash

# Kill any existing Next.js development servers
echo "Cleaning up existing development servers..."
pkill -f "next dev" 2>/dev/null || true

# Wait a moment for cleanup
sleep 2

# Set additional environment variables for optimal development
export NODE_OPTIONS="--max-old-space-size=4096 --max-semi-space-size=128"
export CHOKIDAR_USEPOLLING=true
export WATCHPACK_POLLING=true
export CHOKIDAR_INTERVAL=1000
export NEXT_TELEMETRY_DISABLED=1

# Clear any cached modules that might be causing issues
echo "Clearing Next.js cache..."
rm -rf .next 2>/dev/null || true

echo "Starting development server with optimized settings..."
echo "Server will be available at http://localhost:3000"
echo "Press Ctrl+C to stop the server"

# Start the development server
npm run dev