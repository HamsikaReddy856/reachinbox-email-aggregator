import dotenv from 'dotenv';
import { IMAPAccount, LLMConfig } from '../types';

dotenv.config();

export const config = {
  port: parseInt(process.env.PORT || '3000', 10),
  nodeEnv: process.env.NODE_ENV || 'development',
  
  elasticsearch: {
    url: process.env.ELASTICSEARCH_URL || 'http://localhost:9200',
    username: process.env.ELASTICSEARCH_USERNAME,
    password: process.env.ELASTICSEARCH_PASSWORD,
  },
  
  qdrant: {
    url: process.env.QDRANT_URL || 'http://localhost:6333',
    apiKey: process.env.QDRANT_API_KEY,
  },
  
  webhooks: {
    slack: process.env.SLACK_WEBHOOK_URL,
    site: process.env.WEBHOOK_SITE_URL,
  },
  
  logging: {
    level: process.env.LOG_LEVEL || 'info',
  },
  
  llm: {
    apiKey: process.env.LLM_API_KEY,
    baseUrl: process.env.LLM_BASE_URL || 'https://api.openai.com/v1',
    model: process.env.LLM_MODEL || 'gpt-3.5-turbo',
    embeddingModel: process.env.LLM_EMBEDDING_MODEL || 'text-embedding-ada-002',
  } as LLMConfig,
  
  gemini: {
    apiKey: process.env.GEMINI_API_KEY,
    model: process.env.GEMINI_MODEL || 'gemini-pro',
  },
};

export function getIMAPAccounts(): IMAPAccount[] {
  const accounts: IMAPAccount[] = [];
  
  // Parse IMAP Account 1
  if (process.env.IMAP_ACCOUNT_1_EMAIL) {
    accounts.push({
      id: 'account_1',
      email: process.env.IMAP_ACCOUNT_1_EMAIL,
      user: process.env.IMAP_ACCOUNT_1_USER || process.env.IMAP_ACCOUNT_1_EMAIL,
      password: process.env.IMAP_ACCOUNT_1_PASS || '',
      host: process.env.IMAP_ACCOUNT_1_HOST || 'imap.gmail.com',
      port: parseInt(process.env.IMAP_ACCOUNT_1_PORT || '993', 10),
      tls: process.env.IMAP_ACCOUNT_1_TLS === 'true',
      status: 'disconnected',
      folders: [],
    });
  }
  
  // Parse IMAP Account 2
  if (process.env.IMAP_ACCOUNT_2_EMAIL) {
    accounts.push({
      id: 'account_2',
      email: process.env.IMAP_ACCOUNT_2_EMAIL,
      user: process.env.IMAP_ACCOUNT_2_USER || process.env.IMAP_ACCOUNT_2_EMAIL,
      password: process.env.IMAP_ACCOUNT_2_PASS || '',
      host: process.env.IMAP_ACCOUNT_2_HOST || 'imap.gmail.com',
      port: parseInt(process.env.IMAP_ACCOUNT_2_PORT || '993', 10),
      tls: process.env.IMAP_ACCOUNT_2_TLS === 'true',
      status: 'disconnected',
      folders: [],
    });
  }
  
  return accounts;
}

export function isLLMConfigured(): boolean {
  return !!(config.llm.apiKey || config.gemini.apiKey);
}

export function isWebhookConfigured(): boolean {
  return !!(config.webhooks.slack || config.webhooks.site);
}
