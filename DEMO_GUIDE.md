# ReachInbox Demo Guide

## 🎯 5-Minute Demo Script

### Prerequisites
- Application running on http://localhost:3000
- Docker services (Elasticsearch, Qdrant) running
- At least one IMAP account configured
- Slack webhook configured (optional)
- Webhook.site URL ready (optional)

### Demo Flow

#### 1. Setup & Health Check (30 seconds)
**What to show:**
- Docker services running: `docker-compose ps`
- Application health: http://localhost:3000/health
- Service status: http://localhost:3000/api/admin/health

**What to say:**
> "ReachInbox is a complete email management system with real-time IMAP sync, AI categorization, and RAG-powered reply suggestions. Let me show you the health status and then demonstrate the key features."

#### 2. Real-time Email Sync (1 minute)
**What to show:**
- IMAP connection logs in terminal
- Send a test email to your configured account
- Watch real-time processing in logs
- Email appears in frontend immediately

**What to say:**
> "The system uses IMAP IDLE for real-time email synchronization - no polling. When a new email arrives, it's processed immediately. Notice how the email appears in the frontend as soon as it's received."

**Demo steps:**
1. Show logs: `tail -f logs/combined.log`
2. Send test email from another account
3. Point out real-time processing
4. Show email in frontend

#### 3. Search & Filtering (1 minute)
**What to show:**
- Frontend search functionality
- Filter by category, account, folder
- API search results
- Pagination

**What to say:**
> "The system provides powerful search capabilities with Elasticsearch. You can search across email content and filter by various criteria. Let me demonstrate the search functionality."

**Demo steps:**
1. Use frontend search bar
2. Filter by "Interested" category
3. Show API search: http://localhost:3000/api/emails/search?q=interested
4. Demonstrate pagination

#### 4. AI Categorization (1 minute)
**What to show:**
- Different email categories
- Category badges in UI
- Explain categorization logic
- Show fallback behavior

**What to say:**
> "Emails are automatically categorized using AI. We have five categories: Interested, Meeting Booked, Not Interested, Spam, and Out of Office. The system uses LLM APIs when available, with intelligent fallbacks."

**Demo steps:**
1. Show categorized emails in frontend
2. Explain each category type
3. Show category badges
4. Mention fallback when LLM unavailable

#### 5. Webhook Integration (1 minute)
**What to show:**
- Slack notification for "Interested" email
- Webhook.site receiving requests
- Test webhook functionality

**What to say:**
> "When an email is categorized as 'Interested', the system automatically sends notifications via Slack and generic webhooks. This enables real-time alerts for sales opportunities."

**Demo steps:**
1. Show Slack channel with notification
2. Visit webhook.site to show received requests
3. Test webhook: http://localhost:3000/api/admin/test-webhook
4. Explain webhook payload structure

#### 6. RAG Reply Suggestions (1.5 minutes)
**What to show:**
- Click "Suggest Reply" on an email
- Show context retrieval from vector database
- Display AI-generated reply
- Explain confidence scoring

**What to say:**
> "The system uses RAG (Retrieval-Augmented Generation) to provide intelligent reply suggestions. It retrieves relevant context from a vector database and generates contextual responses."

**Demo steps:**
1. Click "Suggest Reply" button
2. Show loading state
3. Display generated reply
4. Explain context used and confidence score
5. Show fallback behavior

### Key Talking Points

#### Technical Highlights
- **No Polling**: Uses IMAP IDLE for real-time sync
- **Scalable**: Elasticsearch for search, Qdrant for vectors
- **AI-Powered**: LLM integration with fallbacks
- **Production-Ready**: Docker, logging, error handling

#### Business Value
- **Real-time Alerts**: Immediate notifications for interested prospects
- **Intelligent Categorization**: Automatically prioritize emails
- **Contextual Replies**: AI-generated responses with relevant context
- **Comprehensive Search**: Find any email instantly

### Demo Tips

#### Before the Demo
1. Test all features beforehand
2. Have test emails ready
3. Ensure webhooks are configured
4. Check all services are running

#### During the Demo
1. Keep it under 5 minutes
2. Focus on key features
3. Show real-time behavior
4. Explain business value

#### Troubleshooting
- If services aren't ready: `docker-compose restart`
- If emails don't sync: Check IMAP credentials
- If AI features don't work: Show fallback behavior
- If webhooks fail: Use test webhook endpoint

### Post-Demo Q&A

#### Common Questions
**Q: How does the IMAP IDLE work?**
A: It maintains persistent connections and receives real-time notifications when new emails arrive, eliminating the need for polling.

**Q: What happens if the LLM API is down?**
A: The system falls back to rule-based categorization and provides generic reply suggestions.

**Q: Can it handle multiple email accounts?**
A: Yes, it supports multiple IMAP accounts with independent processing and categorization.

**Q: How accurate is the AI categorization?**
A: The LLM-based categorization is highly accurate, with intelligent fallbacks for edge cases.

**Q: Is the system production-ready?**
A: Yes, it includes proper error handling, logging, monitoring, and can be deployed with Docker.

### Demo Checklist

- [ ] Docker services running
- [ ] Application accessible at http://localhost:3000
- [ ] IMAP accounts configured and connected
- [ ] Test emails ready to send
- [ ] Slack webhook configured (optional)
- [ ] Webhook.site URL ready (optional)
- [ ] Postman collection available for API testing
- [ ] All features tested and working

### Demo Environment URLs

- **Frontend**: http://localhost:3000
- **API Health**: http://localhost:3000/health
- **Admin Health**: http://localhost:3000/api/admin/health
- **Email Search**: http://localhost:3000/api/emails/search?q=interested
- **Elasticsearch**: http://localhost:9200
- **Kibana**: http://localhost:5601
- **Qdrant**: http://localhost:6333

---

**Remember**: The demo should showcase the system's capabilities while staying within the 5-minute time limit. Focus on the most impressive features: real-time sync, AI categorization, and RAG-powered replies.
