import { Router, Request, Response } from 'express';
import logger from '../utils/logger';
import { config } from '../config';

const router = Router();

// This will be set by the main app
let imapService: any;
let webhookService: any;
let elasticsearchService: any;

function setServices(imap: any, webhook: any, es: any) {
  imapService = imap;
  webhookService = webhook;
  elasticsearchService = es;
}

// POST /api/admin/reconnect-account - Force reconnect for a specific account
router.post('/reconnect-account', async (req: Request, res: Response) => {
  try {
    const { accountId } = req.body;
    
    if (!accountId) {
      res.status(400).json({ error: 'Account ID is required' });
      return;
    }

    await imapService.reconnectAccount(accountId);
    
    res.json({
      success: true,
      message: `Reconnection initiated for account ${accountId}`,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    logger.error(`Error reconnecting account ${req.body.accountId}:`, error);
    res.status(500).json({ error: 'Failed to reconnect account' });
  }
});

// POST /api/admin/test-webhook - Test webhook functionality
router.post('/test-webhook', async (req: Request, res: Response) => {
  try {
    const results = await webhookService.sendTestWebhook();
    
    res.json({
      success: true,
      results,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    logger.error('Error testing webhook:', error);
    res.status(500).json({ error: 'Failed to test webhook' });
  }
});

// GET /api/admin/health - Detailed health check
router.get('/health', async (req: Request, res: Response) => {
  try {
    const health = {
      status: 'healthy',
      timestamp: new Date().toISOString(),
      services: {
        elasticsearch: 'unknown',
        qdrant: 'unknown',
        imap: 'unknown',
        webhooks: 'unknown',
      },
      config: {
        llmConfigured: !!config.llm.apiKey || !!config.gemini.apiKey,
        webhooksConfigured: !!config.webhooks.slack || !!config.webhooks.site,
        accountsConfigured: 0,
      },
    };

    // Check Elasticsearch
    try {
      await elasticsearchService.getStats();
      health.services.elasticsearch = 'healthy';
    } catch (error) {
      health.services.elasticsearch = 'unhealthy';
      health.status = 'degraded';
    }

    // Check IMAP accounts
    try {
      const accounts = imapService.getAllAccounts();
      health.config.accountsConfigured = accounts.length;
      
      const connectedAccounts = accounts.filter((acc: any) => acc.status === 'connected');
      health.services.imap = connectedAccounts.length > 0 ? 'healthy' : 'unhealthy';
      
      if (connectedAccounts.length === 0 && accounts.length > 0) {
        health.status = 'degraded';
      }
    } catch (error) {
      health.services.imap = 'unhealthy';
      health.status = 'degraded';
    }

    // Check webhooks
    if (config.webhooks.slack || config.webhooks.site) {
      health.services.webhooks = 'configured';
    } else {
      health.services.webhooks = 'not_configured';
    }

    const statusCode = health.status === 'healthy' ? 200 : 503;
    res.status(statusCode).json(health);
  } catch (error) {
    logger.error('Error checking health:', error);
    res.status(500).json({
      status: 'unhealthy',
      error: 'Health check failed',
      timestamp: new Date().toISOString(),
    });
  }
});

// GET /api/admin/config - Get configuration status (without sensitive data)
router.get('/config', async (req: Request, res: Response) => {
  try {
    const configStatus = {
      elasticsearch: {
        url: config.elasticsearch.url,
        configured: true,
      },
      qdrant: {
        url: config.qdrant.url,
        configured: true,
      },
      llm: {
        configured: !!config.llm.apiKey || !!config.gemini.apiKey,
        provider: config.llm.apiKey ? 'openai' : config.gemini.apiKey ? 'gemini' : 'none',
        model: config.llm.model || config.gemini.model || 'none',
      },
      webhooks: {
        slack: !!config.webhooks.slack,
        generic: !!config.webhooks.site,
      },
      accounts: {
        count: imapService.getAllAccounts().length,
        statuses: imapService.getAllAccounts().map((acc: any) => ({
          id: acc.id,
          email: acc.email,
          status: acc.status,
        })),
      },
    };

    res.json(configStatus);
  } catch (error) {
    logger.error('Error fetching config status:', error);
    res.status(500).json({ error: 'Failed to fetch configuration status' });
  }
});

// POST /api/admin/force-sync - Force sync for all accounts
router.post('/force-sync', async (req: Request, res: Response) => {
  try {
    const accounts = imapService.getAllAccounts();
    const results = [];

    for (const account of accounts) {
      try {
        await imapService.reconnectAccount(account.id);
        results.push({
          accountId: account.id,
          email: account.email,
          status: 'sync_initiated',
        });
      } catch (error) {
        results.push({
          accountId: account.id,
          email: account.email,
          status: 'sync_failed',
          error: (error as Error).message,
        });
      }
    }

    res.json({
      success: true,
      results,
      timestamp: new Date().toISOString(),
    });
    } catch (error) {
      logger.error('Error forcing sync:', error as Error);
      res.status(500).json({ error: 'Failed to force sync' });
    }
});

// Attach setServices to router for external access
(router as any).setServices = setServices;

export default router;
