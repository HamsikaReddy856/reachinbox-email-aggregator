# ReachInbox - AI-Powered Email Aggregator

A complete email management system with real-time IMAP synchronization, AI-powered categorization, and RAG-based reply suggestions.

## 🚀 Features Implemented

### ✅ Core Features (All Implemented)

1. **Real-Time Email Synchronization**
   - Persistent IMAP IDLE connections with automatic reconnection
   - Initial sync of last 30 days of emails
   - Real-time processing of new emails
   - Support for multiple IMAP accounts

2. **Searchable Storage with Elasticsearch**
   - Full-text search across subject and body
   - Advanced filtering by account, folder, category, and date
   - Paginated results with comprehensive metadata

3. **AI-Based Email Categorization**
   - LLM-powered classification (OpenAI/Gemini compatible)
   - Categories: Interested, Meeting Booked, Not Interested, Spam, Out of Office
   - Fallback rule-based categorization when LLM unavailable
   - Exponential backoff for API failures

4. **Slack & Webhook Integration**
   - Slack notifications for "Interested" emails
   - Generic webhook support (webhook.site compatible)
   - Rich message formatting with actionable buttons

5. **React Frontend Interface**
   - Modern, responsive UI with Tailwind CSS
   - Real-time email list with search and filtering
   - Email detail modal with full content view
   - Category badges and visual indicators

6. **AI-Powered Suggested Replies (RAG)**
   - Vector database (Qdrant) for context storage
   - RAG-based reply generation using retrieved context
   - Fallback responses when LLM unavailable
   - Confidence scoring and context attribution

## 🛠 Technology Stack

- **Backend**: Node.js, TypeScript, Express.js
- **Database**: Elasticsearch (search), Qdrant (vector store)
- **Email**: IMAP with IDLE support
- **AI**: OpenAI/Gemini compatible APIs
- **Frontend**: React (single-page app)
- **Infrastructure**: Docker Compose
- **Monitoring**: Winston logging

## 📋 Prerequisites

- Node.js 18+ and npm
- Docker and Docker Compose
- IMAP email accounts (Gmail, Outlook, etc.)
- OpenAI API key or Gemini API key (optional)
- Slack webhook URL (optional)
- Webhook.site URL for testing (optional)

## 🚀 Quick Start

### 1. Clone and Setup

```bash
git clone <repository-url>
cd reachinbox-email-aggregator
npm install
```

### 2. Environment Configuration

Copy the example environment file and configure your settings:

```bash
cp env.example .env
```

Edit `.env` with your configuration:

```env
# Server Configuration
PORT=3000
NODE_ENV=development

# Elasticsearch Configuration
ELASTICSEARCH_URL=http://localhost:9200

# Qdrant Vector Database
QDRANT_URL=http://localhost:6333

# IMAP Account 1 (Required)
IMAP_ACCOUNT_1_EMAIL=your-email@example.com
IMAP_ACCOUNT_1_USER=your-email@example.com
IMAP_ACCOUNT_1_PASS=your-app-password
IMAP_ACCOUNT_1_HOST=imap.gmail.com
IMAP_ACCOUNT_1_PORT=993
IMAP_ACCOUNT_1_TLS=true

# IMAP Account 2 (Optional)
IMAP_ACCOUNT_2_EMAIL=your-second-email@example.com
IMAP_ACCOUNT_2_USER=your-second-email@example.com
IMAP_ACCOUNT_2_PASS=your-second-app-password
IMAP_ACCOUNT_2_HOST=imap.gmail.com
IMAP_ACCOUNT_2_PORT=993
IMAP_ACCOUNT_2_TLS=true

# LLM Configuration (Optional - enables AI features)
LLM_API_KEY=your_openai_api_key_here
LLM_BASE_URL=https://api.openai.com/v1
LLM_MODEL=gpt-3.5-turbo
LLM_EMBEDDING_MODEL=text-embedding-ada-002

# Webhook Configuration (Optional)
SLACK_WEBHOOK_URL=https://hooks.slack.com/services/YOUR/SLACK/WEBHOOK
WEBHOOK_SITE_URL=https://webhook.site/your-unique-url
```

### 3. Start Infrastructure Services

```bash
# Start Elasticsearch and Qdrant
docker-compose up -d

# Wait for services to be ready (about 30 seconds)
docker-compose logs -f
```

### 4. Build and Start Application

```bash
# Build TypeScript
npm run build

# Start the application
npm start

# Or run in development mode
npm run dev
```

### 5. Access the Application

- **Frontend**: http://localhost:3000
- **API Health**: http://localhost:3000/health
- **Elasticsearch**: http://localhost:9200
- **Kibana**: http://localhost:5601
- **Qdrant**: http://localhost:6333

## 📚 API Documentation

### Core Endpoints

#### Health & Status
- `GET /health` - Basic health check
- `GET /api/admin/health` - Detailed service status
- `GET /api/admin/config` - Configuration status

#### Accounts
- `GET /api/accounts` - List all IMAP accounts
- `GET /api/accounts/:id` - Get account details
- `GET /api/accounts/:id/status` - Get connection status
- `GET /api/accounts/:id/emails` - Get emails for account

#### Emails
- `GET /api/emails` - Paginated email list
- `GET /api/emails/search` - Full-text search
- `GET /api/emails/:id` - Get specific email
- `PUT /api/emails/:id/category` - Update category
- `DELETE /api/emails/:id` - Delete email
- `GET /api/emails/stats/overview` - Email statistics

#### AI Features
- `POST /api/emails/:id/suggest-reply` - Generate RAG reply

#### Admin
- `POST /api/admin/reconnect-account` - Force reconnect
- `POST /api/admin/test-webhook` - Test webhooks
- `POST /api/admin/force-sync` - Force sync all accounts

### Example API Calls

```bash
# Search for interested emails
curl "http://localhost:3000/api/emails/search?q=interested&category=Interested"

# Get account status
curl "http://localhost:3000/api/accounts/account_1/status"

# Generate reply suggestion
curl -X POST "http://localhost:3000/api/emails/email-id/suggest-reply"

# Test webhook
curl -X POST "http://localhost:3000/api/admin/test-webhook"
```

## 🧪 Testing with Postman

Import the provided Postman collection:

```bash
# Import the collection
postman/ReachInbox-API.postman_collection.json
```

The collection includes:
- Pre-configured environment variables
- All API endpoints with examples
- Test scenarios for each feature
- Webhook testing examples

## 🔧 Configuration Guide

### IMAP Account Setup

#### Gmail Setup
1. Enable 2-factor authentication
2. Generate an App Password
3. Use these settings:
   ```
   Host: imap.gmail.com
   Port: 993
   TLS: true
   ```

#### Outlook Setup
1. Enable IMAP access
2. Use these settings:
   ```
   Host: outlook.office365.com
   Port: 993
   TLS: true
   ```

### LLM Configuration

#### OpenAI Setup
```env
LLM_API_KEY=sk-your-openai-key
LLM_BASE_URL=https://api.openai.com/v1
LLM_MODEL=gpt-3.5-turbo
LLM_EMBEDDING_MODEL=text-embedding-ada-002
```

#### Gemini Setup
```env
GEMINI_API_KEY=your-gemini-key
GEMINI_MODEL=gemini-pro
```

### Webhook Setup

#### Slack Webhook
1. Create a Slack app
2. Add Incoming Webhooks
3. Create webhook URL
4. Set `SLACK_WEBHOOK_URL`

#### Generic Webhook (webhook.site)
1. Go to https://webhook.site
2. Copy your unique URL
3. Set `WEBHOOK_SITE_URL`

## 📊 Monitoring & Logs

### Application Logs
```bash
# View application logs
tail -f logs/combined.log

# View error logs
tail -f logs/error.log
```

### Docker Services
```bash
# View all service logs
docker-compose logs -f

# View specific service logs
docker-compose logs -f elasticsearch
docker-compose logs -f qdrant
```

### Health Monitoring
```bash
# Check service health
curl http://localhost:3000/api/admin/health

# Check Elasticsearch
curl http://localhost:9200/_cluster/health

# Check Qdrant
curl http://localhost:6333/health
```

## 🚨 Troubleshooting

### Common Issues

#### IMAP Connection Issues
```bash
# Check account status
curl http://localhost:3000/api/accounts

# Force reconnect
curl -X POST http://localhost:3000/api/admin/reconnect-account \
  -H "Content-Type: application/json" \
  -d '{"accountId": "account_1"}'
```

#### Elasticsearch Issues
```bash
# Check if Elasticsearch is running
docker-compose ps elasticsearch

# Restart Elasticsearch
docker-compose restart elasticsearch

# Check Elasticsearch health
curl http://localhost:9200/_cluster/health
```

#### AI Features Not Working
1. Verify API keys in `.env`
2. Check API quota and limits
3. Review logs for API errors
4. Test with fallback categorization

#### Webhook Issues
```bash
# Test webhook functionality
curl -X POST http://localhost:3000/api/admin/test-webhook

# Check webhook.site for received requests
# Visit your webhook.site URL
```

### Performance Optimization

#### Elasticsearch Tuning
```yaml
# In docker-compose.yml, adjust memory settings
environment:
  - "ES_JAVA_OPTS=-Xms1g -Xmx1g"  # Increase for better performance
```

#### IMAP Optimization
- Use dedicated app passwords
- Limit concurrent connections
- Monitor connection stability

## 🔒 Security Considerations

- Store sensitive credentials in `.env` file
- Use app passwords instead of main passwords
- Enable TLS for all IMAP connections
- Regularly rotate API keys
- Monitor webhook endpoints for abuse

## 📈 Scaling Considerations

- Use connection pooling for IMAP
- Implement Redis for session management
- Add load balancing for multiple instances
- Use managed Elasticsearch for production
- Implement proper backup strategies

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## 📄 License

MIT License - see LICENSE file for details

## 🆘 Support

For issues and questions:
1. Check the troubleshooting section
2. Review application logs
3. Test with Postman collection
4. Create an issue with detailed information

## 🎯 Demo Scenarios

### Scenario 1: Real-time Email Sync
1. Start the application
2. Send a test email to your configured account
3. Watch the logs for real-time processing
4. Check the frontend for new email appearance

### Scenario 2: AI Categorization
1. Send emails with different intents:
   - "I'm interested in your product" → Should be "Interested"
   - "Let's schedule a meeting" → Should be "Meeting Booked"
   - "Not interested, please remove" → Should be "Not Interested"
2. Verify categorization in the frontend

### Scenario 3: Webhook Notifications
1. Configure Slack webhook
2. Send an email that gets categorized as "Interested"
3. Check Slack for notification
4. Check webhook.site for generic webhook

### Scenario 4: RAG Reply Suggestions
1. Click "Suggest Reply" on an email
2. Verify AI-generated response
3. Check context attribution
4. Test with different email types

---

**Note**: This implementation prioritizes functionality over performance optimization. For production use, consider implementing caching, connection pooling, and additional error handling.
