import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { config, getIMAPAccounts } from './config';
import logger from './utils/logger';
import { ImapService } from './services/imap/ImapService';
import { ElasticsearchService } from './services/elasticsearch/ElasticsearchService';
import { CategorizationService } from './services/ai/CategorizationService';
import { WebhookService } from './services/webhooks/WebhookService';
import { RAGService } from './services/rag/RAGService';
import { Email } from './types';

// Import routes
import emailRoutes from './routes/emails';
import accountRoutes from './routes/accounts';
import adminRoutes from './routes/admin';

export class App {
  private app: express.Application;
  private imapService: ImapService;
  private elasticsearchService: ElasticsearchService;
  private categorizationService: CategorizationService;
  private webhookService: WebhookService;
  private ragService: RAGService;

  constructor() {
    this.app = express();
    this.setupMiddleware();
    this.setupRoutes();
    
    // Initialize services
    const accounts = getIMAPAccounts();
    this.imapService = new ImapService(accounts);
    this.elasticsearchService = new ElasticsearchService();
    this.categorizationService = new CategorizationService();
    this.webhookService = new WebhookService();
    this.ragService = new RAGService();
  }

  private setupMiddleware(): void {
    this.app.use(helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'", "'unsafe-inline'", "https://unpkg.com", "https://cdnjs.cloudflare.com"],
          styleSrc: ["'self'", "'unsafe-inline'", "https://cdn.jsdelivr.net", "https://cdnjs.cloudflare.com"],
          fontSrc: ["'self'", "https:", "data:"],
          imgSrc: ["'self'", "data:", "https:"],
          connectSrc: ["'self'"],
        },
      },
    }));
    this.app.use(cors());
    this.app.use(express.json({ limit: '10mb' }));
    this.app.use(express.urlencoded({ extended: true }));

    // Request logging
    this.app.use((req, res, next) => {
      logger.info(`${req.method} ${req.path}`, {
        ip: req.ip,
        userAgent: req.get('User-Agent'),
      });
      next();
    });
  }

  private setupRoutes(): void {
    // Health check
    this.app.get('/health', (req, res) => {
      res.json({
        status: 'healthy',
        timestamp: new Date().toISOString(),
        services: {
          elasticsearch: 'unknown',
          qdrant: 'unknown',
          imap: 'unknown',
        },
      });
    });

    // Set up route services
    (emailRoutes as any).setServices(this.elasticsearchService, this.ragService);
    (accountRoutes as any).setServices(this.imapService, this.elasticsearchService);
    (adminRoutes as any).setServices(this.imapService, this.webhookService, this.elasticsearchService);

    // API routes
    this.app.use('/api/emails', emailRoutes);
    this.app.use('/api/accounts', accountRoutes);
    this.app.use('/api/admin', adminRoutes);

    // Serve static files for frontend
    this.app.use(express.static('public'));

    // Catch-all route for frontend
    this.app.get('*', (req, res) => {
      res.sendFile('index.html', { root: 'public' });
    });

    // Error handling middleware
    this.app.use((err: Error, req: express.Request, res: express.Response, next: express.NextFunction) => {
      logger.error('Unhandled error:', err);
      res.status(500).json({
        error: 'Internal server error',
        message: config.nodeEnv === 'development' ? err.message : 'Something went wrong',
      });
    });
  }

  async initialize(): Promise<void> {
    try {
      logger.info('Initializing ReachInbox application...');

      // Initialize Elasticsearch (with error handling)
      try {
        await this.elasticsearchService.initialize();
        logger.info('Elasticsearch initialized');
      } catch (error) {
        logger.warn('Elasticsearch not available, running in limited mode:', error);
      }

      // Initialize Qdrant (with error handling)
      try {
        await this.ragService.initialize();
        logger.info('Qdrant initialized');
      } catch (error) {
        logger.warn('Qdrant not available, RAG features limited:', error);
      }

      // Set up email processing pipeline
      this.setupEmailPipeline();

      // Start IMAP service (with error handling)
      try {
        await this.imapService.start();
        logger.info('IMAP service started');
      } catch (error) {
        logger.warn('IMAP service not available, email sync disabled:', error);
      }

      logger.info('Application initialized successfully');
    } catch (error) {
      logger.error('Failed to initialize application:', error);
      // Don't throw error - allow app to run in limited mode
      logger.warn('Application running in limited mode');
    }
  }

  private setupEmailPipeline(): void {
    this.imapService.on('email', async (email: Email) => {
      try {
        logger.info(`Processing new email: ${email.id} from ${email.from}`);

        // Index email in Elasticsearch
        await this.elasticsearchService.indexEmail(email);
        logger.info(`Indexed email: ${email.id}`);

        // Categorize email
        const category = await this.categorizationService.categorizeEmail(email);
        email.aiCategory = category;
        
        // Update category in Elasticsearch
        await this.elasticsearchService.updateEmailCategory(email.id, category);
        logger.info(`Categorized email: ${email.id} as ${category}`);

        // Send webhook notifications for interested emails
        if (category === 'Interested') {
          await this.webhookService.sendInterestedEmailNotification(email);
          logger.info(`Sent webhook notification for interested email: ${email.id}`);
        }

        // Send categorization update webhook
        await this.webhookService.sendCategorizationUpdate(email);

      } catch (error) {
        logger.error(`Error processing email ${email.id}:`, error);
      }
    });
  }

  async start(): Promise<void> {
    try {
      await this.initialize();
      
      this.app.listen(config.port, () => {
        logger.info(`ReachInbox server running on port ${config.port}`);
        logger.info(`Environment: ${config.nodeEnv}`);
        logger.info(`Elasticsearch: ${config.elasticsearch.url}`);
        logger.info(`Qdrant: ${config.qdrant.url}`);
      });
    } catch (error) {
      logger.error('Failed to start application:', error);
      process.exit(1);
    }
  }

  async stop(): Promise<void> {
    logger.info('Shutting down application...');
    
    try {
      await this.imapService.stop();
      logger.info('IMAP service stopped');
    } catch (error) {
      logger.error('Error stopping IMAP service:', error);
    }

    logger.info('Application shutdown complete');
  }

  getApp(): express.Application {
    return this.app;
  }

  // Getters for services (used by routes)
  getImapService(): ImapService {
    return this.imapService;
  }

  getElasticsearchService(): ElasticsearchService {
    return this.elasticsearchService;
  }

  getCategorizationService(): CategorizationService {
    return this.categorizationService;
  }

  getWebhookService(): WebhookService {
    return this.webhookService;
  }

  getRAGService(): RAGService {
    return this.ragService;
  }
}
