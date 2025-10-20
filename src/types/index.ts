export interface Email {
  id: string;
  accountId: string;
  folder: string;
  subject: string;
  body: string;
  from: string;
  to: string[];
  cc?: string[];
  bcc?: string[];
  date: Date;
  aiCategory?: EmailCategory;
  indexedAt: Date;
  messageId: string;
  inReplyTo?: string;
  references?: string[];
  attachments?: EmailAttachment[];
  isRead: boolean;
  isFlagged: boolean;
}

export interface EmailAttachment {
  filename: string;
  contentType: string;
  size: number;
  contentId?: string;
}

export type EmailCategory = 
  | 'Interested' 
  | 'Meeting Booked' 
  | 'Not Interested' 
  | 'Spam' 
  | 'Out of Office';

export interface IMAPAccount {
  id: string;
  email: string;
  user: string;
  password: string;
  host: string;
  port: number;
  tls: boolean;
  status: 'connected' | 'disconnected' | 'error';
  lastSync?: Date;
  folders: string[];
}

export interface SearchFilters {
  q?: string;
  account?: string;
  folder?: string;
  category?: EmailCategory;
  page?: number;
  size?: number;
  dateFrom?: Date;
  dateTo?: Date;
}

export interface SearchResult {
  emails: Email[];
  total: number;
  page: number;
  size: number;
  totalPages: number;
}

export interface SuggestedReply {
  reply: string;
  confidence: number;
  contextUsed: string[];
  model: string;
}

export interface LLMConfig {
  apiKey: string;
  baseUrl: string;
  model: string;
  embeddingModel: string;
}

export interface WebhookPayload {
  emailId: string;
  accountId: string;
  subject: string;
  from: string;
  category: EmailCategory;
  timestamp: Date;
  body: string;
}

export interface VectorDocument {
  id: string;
  content: string;
  metadata: {
    source: string;
    type: string;
    title?: string;
  };
  embedding?: number[];
}

export interface RAGContext {
  chunks: VectorDocument[];
  query: string;
  email: Email;
}
