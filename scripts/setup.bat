@echo off
echo 🚀 Setting up ReachInbox Email Aggregator...

REM Check if Node.js is installed
node --version >nul 2>&1
if errorlevel 1 (
    echo ❌ Node.js is not installed. Please install Node.js 18+ and try again.
    pause
    exit /b 1
)

REM Check if Docker is installed
docker --version >nul 2>&1
if errorlevel 1 (
    echo ❌ Docker is not installed. Please install Docker and try again.
    pause
    exit /b 1
)

REM Check if Docker Compose is installed
docker-compose --version >nul 2>&1
if errorlevel 1 (
    echo ❌ Docker Compose is not installed. Please install Docker Compose and try again.
    pause
    exit /b 1
)

echo ✅ Prerequisites check passed

REM Install dependencies
echo 📦 Installing dependencies...
npm install

REM Create logs directory
echo 📁 Creating logs directory...
if not exist logs mkdir logs

REM Copy environment file if it doesn't exist
if not exist .env (
    echo 📝 Creating .env file from template...
    copy env.example .env
    echo ⚠️  Please edit .env file with your configuration before starting the application
)

REM Start Docker services
echo 🐳 Starting Docker services...
docker-compose up -d

REM Wait for services to be ready
echo ⏳ Waiting for services to be ready...
timeout /t 30 /nobreak >nul

REM Check if Elasticsearch is ready
echo 🔍 Checking Elasticsearch...
for /l %%i in (1,1,30) do (
    curl -s http://localhost:9200/_cluster/health >nul 2>&1
    if not errorlevel 1 (
        echo ✅ Elasticsearch is ready
        goto :qdrant_check
    )
    timeout /t 2 /nobreak >nul
)
echo ❌ Elasticsearch failed to start
pause
exit /b 1

:qdrant_check
REM Check if Qdrant is ready
echo 🔍 Checking Qdrant...
for /l %%i in (1,1,30) do (
    curl -s http://localhost:6333/health >nul 2>&1
    if not errorlevel 1 (
        echo ✅ Qdrant is ready
        goto :build
    )
    timeout /t 2 /nobreak >nul
)
echo ❌ Qdrant failed to start
pause
exit /b 1

:build
REM Build the application
echo 🔨 Building application...
npm run build

echo ✅ Setup complete!
echo.
echo 🎯 Next steps:
echo 1. Edit .env file with your IMAP credentials and API keys
echo 2. Start the application: npm start
echo 3. Access the frontend: http://localhost:3000
echo 4. Check health: http://localhost:3000/health
echo.
echo 📚 For more information, see README.md
pause
