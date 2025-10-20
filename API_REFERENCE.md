# ReachInbox API Reference

## Base URL
```
http://localhost:3000
```

## Authentication
Currently, the API does not require authentication. In production, implement proper authentication mechanisms.

## Response Format
All API responses follow a consistent format:

### Success Response
```json
{
  "data": { ... },
  "message": "Success",
  "timestamp": "2024-01-01T00:00:00.000Z"
}
```

### Error Response
```json
{
  "error": "Error message",
  "code": "ERROR_CODE",
  "timestamp": "2024-01-01T00:00:00.000Z"
}
```

## Endpoints

### Health & Status

#### GET /health
Basic health check endpoint.

**Response:**
```json
{
  "status": "healthy",
  "timestamp": "2024-01-01T00:00:00.000Z",
  "services": {
    "elasticsearch": "unknown",
    "qdrant": "unknown",
    "imap": "unknown"
  }
}
```

#### GET /api/admin/health
Detailed health check with service status.

**Response:**
```json
{
  "status": "healthy",
  "timestamp": "2024-01-01T00:00:00.000Z",
  "services": {
    "elasticsearch": "healthy",
    "qdrant": "healthy",
    "imap": "healthy",
    "webhooks": "configured"
  },
  "config": {
    "llmConfigured": true,
    "webhooksConfigured": true,
    "accountsConfigured": 2
  }
}
```

#### GET /api/admin/config
Get configuration status without sensitive data.

**Response:**
```json
{
  "elasticsearch": {
    "url": "http://localhost:9200",
    "configured": true
  },
  "qdrant": {
    "url": "http://localhost:6333",
    "configured": true
  },
  "llm": {
    "configured": true,
    "provider": "openai",
    "model": "gpt-3.5-turbo"
  },
  "webhooks": {
    "slack": true,
    "generic": true
  },
  "accounts": {
    "count": 2,
    "statuses": [
      {
        "id": "account_1",
        "email": "user@example.com",
        "status": "connected"
      }
    ]
  }
}
```

### Accounts

#### GET /api/accounts
List all configured IMAP accounts.

**Response:**
```json
[
  {
    "id": "account_1",
    "email": "user@example.com",
    "host": "imap.gmail.com",
    "port": 993,
    "tls": true,
    "status": "connected",
    "lastSync": "2024-01-01T00:00:00.000Z",
    "folders": ["INBOX", "Sent", "Drafts"]
  }
]
```

#### GET /api/accounts/:id
Get details for a specific account.

**Parameters:**
- `id` (string): Account ID

**Response:**
```json
{
  "id": "account_1",
  "email": "user@example.com",
  "host": "imap.gmail.com",
  "port": 993,
  "tls": true,
  "status": "connected",
  "lastSync": "2024-01-01T00:00:00.000Z",
  "folders": ["INBOX", "Sent", "Drafts"]
}
```

#### GET /api/accounts/:id/status
Get connection status for a specific account.

**Parameters:**
- `id` (string): Account ID

**Response:**
```json
{
  "accountId": "account_1",
  "status": "connected",
  "timestamp": "2024-01-01T00:00:00.000Z"
}
```

#### GET /api/accounts/:id/emails
Get emails for a specific account.

**Parameters:**
- `id` (string): Account ID
- `limit` (number, optional): Maximum number of emails to return (default: 50)

**Response:**
```json
[
  {
    "id": "email-id",
    "accountId": "account_1",
    "folder": "INBOX",
    "subject": "Email Subject",
    "body": "Email body content...",
    "from": "sender@example.com",
    "to": ["recipient@example.com"],
    "date": "2024-01-01T00:00:00.000Z",
    "aiCategory": "Interested",
    "indexedAt": "2024-01-01T00:00:00.000Z"
  }
]
```

### Emails

#### GET /api/emails
Get paginated list of emails.

**Query Parameters:**
- `page` (number, optional): Page number (default: 1)
- `size` (number, optional): Page size (default: 20)
- `account` (string, optional): Filter by account ID
- `folder` (string, optional): Filter by folder
- `category` (string, optional): Filter by category
- `dateFrom` (string, optional): Filter emails from date (ISO format)
- `dateTo` (string, optional): Filter emails to date (ISO format)

**Response:**
```json
{
  "emails": [
    {
      "id": "email-id",
      "accountId": "account_1",
      "folder": "INBOX",
      "subject": "Email Subject",
      "body": "Email body content...",
      "from": "sender@example.com",
      "to": ["recipient@example.com"],
      "date": "2024-01-01T00:00:00.000Z",
      "aiCategory": "Interested",
      "indexedAt": "2024-01-01T00:00:00.000Z"
    }
  ],
  "total": 100,
  "page": 1,
  "size": 20,
  "totalPages": 5
}
```

#### GET /api/emails/search
Search emails with full-text search.

**Query Parameters:**
- `q` (string, required): Search query
- `page` (number, optional): Page number (default: 1)
- `size` (number, optional): Page size (default: 20)
- `account` (string, optional): Filter by account ID
- `folder` (string, optional): Filter by folder
- `category` (string, optional): Filter by category
- `dateFrom` (string, optional): Filter emails from date (ISO format)
- `dateTo` (string, optional): Filter emails to date (ISO format)

**Response:**
```json
{
  "emails": [
    {
      "id": "email-id",
      "accountId": "account_1",
      "folder": "INBOX",
      "subject": "Email Subject",
      "body": "Email body content...",
      "from": "sender@example.com",
      "to": ["recipient@example.com"],
      "date": "2024-01-01T00:00:00.000Z",
      "aiCategory": "Interested",
      "indexedAt": "2024-01-01T00:00:00.000Z"
    }
  ],
  "total": 10,
  "page": 1,
  "size": 20,
  "totalPages": 1
}
```

#### GET /api/emails/:id
Get specific email by ID.

**Parameters:**
- `id` (string): Email ID

**Response:**
```json
{
  "id": "email-id",
  "accountId": "account_1",
  "folder": "INBOX",
  "subject": "Email Subject",
  "body": "Email body content...",
  "from": "sender@example.com",
  "to": ["recipient@example.com"],
  "cc": ["cc@example.com"],
  "bcc": ["bcc@example.com"],
  "date": "2024-01-01T00:00:00.000Z",
  "aiCategory": "Interested",
  "indexedAt": "2024-01-01T00:00:00.000Z",
  "messageId": "message-id",
  "inReplyTo": "reply-to-id",
  "references": ["ref1", "ref2"],
  "attachments": [
    {
      "filename": "document.pdf",
      "contentType": "application/pdf",
      "size": 1024,
      "contentId": "content-id"
    }
  ],
  "isRead": false,
  "isFlagged": false
}
```

#### PUT /api/emails/:id/category
Update email category.

**Parameters:**
- `id` (string): Email ID

**Request Body:**
```json
{
  "category": "Interested"
}
```

**Valid Categories:**
- `Interested`
- `Meeting Booked`
- `Not Interested`
- `Spam`
- `Out of Office`

**Response:**
```json
{
  "success": true,
  "category": "Interested",
  "email": {
    "id": "email-id",
    "aiCategory": "Interested",
    ...
  }
}
```

#### DELETE /api/emails/:id
Delete email by ID.

**Parameters:**
- `id` (string): Email ID

**Response:**
```json
{
  "success": true
}
```

#### GET /api/emails/stats/overview
Get email statistics and aggregations.

**Response:**
```json
{
  "total": 1000,
  "byAccount": [
    {
      "key": "account_1",
      "doc_count": 500
    }
  ],
  "byCategory": [
    {
      "key": "Interested",
      "doc_count": 100
    }
  ],
  "byFolder": [
    {
      "key": "INBOX",
      "doc_count": 800
    }
  ],
  "dateRange": [
    {
      "key_as_string": "2024-01-01T00:00:00.000Z",
      "key": 1704067200000,
      "doc_count": 50
    }
  ]
}
```

### AI Features

#### POST /api/emails/:id/suggest-reply
Generate AI-powered reply suggestion using RAG.

**Parameters:**
- `id` (string): Email ID

**Request Body:**
```json
{}
```

**Response:**
```json
{
  "reply": "Thank you for your interest in our product. I'd be happy to schedule a demo to show you how it can help streamline your workflow. Are you available for a 30-minute call this week?",
  "confidence": 0.85,
  "contextUsed": ["Product Overview", "Demo Process"],
  "model": "gpt-3.5-turbo"
}
```

### Admin

#### POST /api/admin/reconnect-account
Force reconnect for a specific IMAP account.

**Request Body:**
```json
{
  "accountId": "account_1"
}
```

**Response:**
```json
{
  "success": true,
  "message": "Reconnection initiated for account account_1",
  "timestamp": "2024-01-01T00:00:00.000Z"
}
```

#### POST /api/admin/test-webhook
Test webhook functionality.

**Request Body:**
```json
{}
```

**Response:**
```json
{
  "success": true,
  "results": {
    "slack": true,
    "generic": true
  },
  "timestamp": "2024-01-01T00:00:00.000Z"
}
```

#### POST /api/admin/force-sync
Force sync for all configured accounts.

**Request Body:**
```json
{}
```

**Response:**
```json
{
  "success": true,
  "results": [
    {
      "accountId": "account_1",
      "email": "user@example.com",
      "status": "sync_initiated"
    }
  ],
  "timestamp": "2024-01-01T00:00:00.000Z"
}
```

## Error Codes

### HTTP Status Codes
- `200` - Success
- `400` - Bad Request
- `404` - Not Found
- `500` - Internal Server Error
- `503` - Service Unavailable

### Common Error Responses

#### 400 Bad Request
```json
{
  "error": "Category is required",
  "code": "VALIDATION_ERROR",
  "timestamp": "2024-01-01T00:00:00.000Z"
}
```

#### 404 Not Found
```json
{
  "error": "Email not found",
  "code": "NOT_FOUND",
  "timestamp": "2024-01-01T00:00:00.000Z"
}
```

#### 500 Internal Server Error
```json
{
  "error": "Failed to fetch emails",
  "code": "INTERNAL_ERROR",
  "timestamp": "2024-01-01T00:00:00.000Z"
}
```

## Rate Limiting
Currently, no rate limiting is implemented. In production, implement appropriate rate limiting based on your requirements.

## Pagination
Most list endpoints support pagination with the following parameters:
- `page`: Page number (1-based)
- `size`: Number of items per page

The response includes pagination metadata:
- `total`: Total number of items
- `page`: Current page number
- `size`: Page size
- `totalPages`: Total number of pages

## Filtering
Search and list endpoints support various filters:
- `account`: Filter by account ID
- `folder`: Filter by email folder
- `category`: Filter by AI category
- `dateFrom`/`dateTo`: Filter by date range

## Search
The search endpoint supports full-text search across:
- Email subject
- Email body
- Sender address

Search is case-insensitive and supports fuzzy matching.

## Webhooks
The system supports two types of webhooks:
1. **Slack Webhook**: Sends notifications for "Interested" emails
2. **Generic Webhook**: Sends all categorization updates

Webhook payloads include:
- Event type
- Email data
- Timestamp
- Metadata

## Examples

### Search for Interested Emails
```bash
curl "http://localhost:3000/api/emails/search?q=demo&category=Interested&page=1&size=10"
```

### Get Account Status
```bash
curl "http://localhost:3000/api/accounts/account_1/status"
```

### Generate Reply Suggestion
```bash
curl -X POST "http://localhost:3000/api/emails/email-id/suggest-reply" \
  -H "Content-Type: application/json" \
  -d '{}'
```

### Test Webhook
```bash
curl -X POST "http://localhost:3000/api/admin/test-webhook" \
  -H "Content-Type: application/json" \
  -d '{}'
```

### Update Email Category
```bash
curl -X PUT "http://localhost:3000/api/emails/email-id/category" \
  -H "Content-Type: application/json" \
  -d '{"category": "Interested"}'
```

---

For more information, see the [README.md](README.md) and [Postman collection](postman/ReachInbox-API.postman_collection.json).
