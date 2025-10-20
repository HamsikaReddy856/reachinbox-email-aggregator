import Imap from 'imap';
import { simpleParser, ParsedMail } from 'mailparser';
import { EventEmitter } from 'events';
import { v4 as uuidv4 } from 'uuid';
import logger from '../../utils/logger';
import { Email, IMAPAccount } from '../../types';

export class ImapService extends EventEmitter {
  private connections: Map<string, Imap> = new Map();
  private accounts: Map<string, IMAPAccount> = new Map();
  private idleTimeouts: Map<string, NodeJS.Timeout> = new Map();
  private reconnectIntervals: Map<string, NodeJS.Timeout> = new Map();
  private isShuttingDown = false;

  constructor(accounts: IMAPAccount[]) {
    super();
    accounts.forEach(account => {
      this.accounts.set(account.id, account);
    });
  }

  async start(): Promise<void> {
    logger.info('Starting IMAP service...');
    
    for (const [accountId, account] of this.accounts) {
      await this.connectAccount(accountId);
    }
  }

  async stop(): Promise<void> {
    logger.info('Stopping IMAP service...');
    this.isShuttingDown = true;

    // Clear all timeouts
    this.idleTimeouts.forEach(timeout => clearTimeout(timeout));
    this.reconnectIntervals.forEach(interval => clearInterval(interval));
    this.idleTimeouts.clear();
    this.reconnectIntervals.clear();

    // Close all connections
    for (const [accountId, connection] of this.connections) {
      try {
        connection.end();
        logger.info(`Closed IMAP connection for account ${accountId}`);
      } catch (error) {
        logger.error(`Error closing IMAP connection for account ${accountId}:`, error);
      }
    }
    this.connections.clear();
  }

  private async connectAccount(accountId: string): Promise<void> {
    const account = this.accounts.get(accountId);
    if (!account) {
      logger.error(`Account ${accountId} not found`);
      return;
    }

    try {
      logger.info(`Connecting to IMAP for account ${account.email}...`);
      
      const imap = new Imap({
        user: account.user,
        password: account.password,
        host: account.host,
        port: account.port,
        tls: account.tls,
        tlsOptions: { rejectUnauthorized: false },
        keepalive: {
          interval: 10000,
          idleInterval: 300000,
          forceNoop: true
        }
      });

      imap.once('ready', () => {
        logger.info(`IMAP connection ready for account ${account.email}`);
        account.status = 'connected';
        this.connections.set(accountId, imap);
        this.setupImapHandlers(accountId, imap);
        this.initialSync(accountId, imap);
      });

      imap.once('error', (err: Error) => {
        logger.error(`IMAP error for account ${account.email}:`, err);
        account.status = 'error';
        this.scheduleReconnect(accountId);
      });

      imap.once('end', () => {
        logger.info(`IMAP connection ended for account ${account.email}`);
        account.status = 'disconnected';
        this.connections.delete(accountId);
        if (!this.isShuttingDown) {
          this.scheduleReconnect(accountId);
        }
      });

      imap.connect();
    } catch (error) {
      logger.error(`Failed to connect IMAP for account ${account.email}:`, error);
      account.status = 'error';
      this.scheduleReconnect(accountId);
    }
  }

  private setupImapHandlers(accountId: string, imap: Imap): void {
    imap.on('mail', (numNewMsgs: number) => {
      logger.info(`New mail detected for account ${accountId}: ${numNewMsgs} messages`);
      this.fetchNewEmails(accountId, imap, numNewMsgs);
    });

    imap.on('expunge', (seqno: number) => {
      logger.info(`Message ${seqno} expunged for account ${accountId}`);
    });

    imap.on('update', (seqno: number, info: any) => {
      logger.info(`Message ${seqno} updated for account ${accountId}:`, info);
    });
  }

  private async initialSync(accountId: string, imap: Imap): Promise<void> {
    try {
      const account = this.accounts.get(accountId)!;
      
      // Get folders
      await this.getFolders(accountId, imap);
      
      // Fetch emails from last 30 days
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
      
      for (const folder of account.folders) {
        await this.fetchEmailsFromFolder(accountId, imap, folder, thirtyDaysAgo);
      }
      
      // Start IDLE for real-time updates
      this.startIdle(accountId, imap);
      
    } catch (error) {
      logger.error(`Initial sync failed for account ${accountId}:`, error);
    }
  }

  private async getFolders(accountId: string, imap: Imap): Promise<void> {
    return new Promise((resolve, reject) => {
      imap.getBoxes((err, boxes) => {
        if (err) {
          logger.error(`Failed to get folders for account ${accountId}:`, err);
          reject(err);
          return;
        }

        const folders: string[] = [];
        const extractFolders = (boxList: any, prefix = '') => {
          for (const [name, box] of Object.entries(boxList)) {
            const fullName = prefix + name;
            folders.push(fullName);
            if ((box as any).children) {
              extractFolders((box as any).children, fullName + (box as any).delimiter);
            }
          }
        };

        extractFolders(boxes);
        
        const account = this.accounts.get(accountId)!;
        account.folders = folders.filter(f => f !== 'INBOX' || f === 'INBOX');
        
        logger.info(`Found ${folders.length} folders for account ${accountId}:`, folders);
        resolve();
      });
    });
  }

  private async fetchEmailsFromFolder(
    accountId: string, 
    imap: Imap, 
    folder: string, 
    since?: Date
  ): Promise<void> {
    return new Promise((resolve, reject) => {
      imap.openBox(folder, true, (err, box) => {
        if (err) {
          logger.error(`Failed to open folder ${folder} for account ${accountId}:`, err);
          reject(err);
          return;
        }

        const searchCriteria = since ? ['SINCE', since] : ['ALL'];
        
        imap.search(searchCriteria, (err, results) => {
          if (err) {
            logger.error(`Search failed for folder ${folder} in account ${accountId}:`, err);
            reject(err);
            return;
          }

          if (results.length === 0) {
            logger.info(`No emails found in folder ${folder} for account ${accountId}`);
            resolve();
            return;
          }

          logger.info(`Found ${results.length} emails in folder ${folder} for account ${accountId}`);
          
          const fetch = imap.fetch(results, {
            bodies: '',
            struct: true,
            markSeen: false
          });

          fetch.on('message', (msg, seqno) => {
            this.processEmailMessage(accountId, folder, msg, seqno);
          });

          fetch.once('error', (err) => {
            logger.error(`Fetch error for folder ${folder} in account ${accountId}:`, err);
            reject(err);
          });

          fetch.once('end', () => {
            logger.info(`Finished fetching emails from folder ${folder} for account ${accountId}`);
            resolve();
          });
        });
      });
    });
  }

  private async fetchNewEmails(accountId: string, imap: Imap, numNewMsgs: number): Promise<void> {
    try {
      // Get the latest messages
      const searchCriteria = ['UNSEEN'];
      
      imap.search(searchCriteria, (err, results) => {
        if (err) {
          logger.error(`Search failed for new emails in account ${accountId}:`, err);
          return;
        }

        if (results.length === 0) {
          return;
        }

        // Get the most recent messages (limit to numNewMsgs)
        const recentResults = results.slice(-numNewMsgs);
        
        const fetch = imap.fetch(recentResults, {
          bodies: '',
          struct: true,
          markSeen: false
        });

        fetch.on('message', (msg, seqno) => {
          this.processEmailMessage(accountId, 'INBOX', msg, seqno);
        });

        fetch.once('error', (err) => {
          logger.error(`Fetch error for new emails in account ${accountId}:`, err);
        });
      });
    } catch (error) {
      logger.error(`Error fetching new emails for account ${accountId}:`, error);
    }
  }

  private processEmailMessage(accountId: string, folder: string, msg: any, seqno: number): void {
    let buffer = '';

    msg.on('body', (stream: NodeJS.ReadableStream) => {
      stream.on('data', (chunk: Buffer) => {
        buffer += chunk.toString('utf8');
      });

      stream.once('end', () => {
        simpleParser(buffer, (err, parsed) => {
          if (err) {
            logger.error(`Failed to parse email for account ${accountId}:`, err);
            return;
          }

          const email = this.convertToEmail(accountId, folder, parsed!);
          this.emit('email', email);
        });
      });
    });

    msg.once('attributes', (attrs: any) => {
      // Store attributes for later use if needed
    });

    msg.once('end', () => {
      // Message processing complete
    });
  }

  private convertToEmail(accountId: string, folder: string, parsed: ParsedMail): Email {
    return {
      id: uuidv4(),
      accountId,
      folder,
      subject: parsed.subject || '',
      body: this.extractTextBody(parsed),
      from: this.formatAddress(parsed.from),
      to: this.formatAddresses(parsed.to),
      cc: this.formatAddresses(parsed.cc),
      bcc: this.formatAddresses(parsed.bcc),
      date: parsed.date || new Date(),
      messageId: parsed.messageId || '',
      inReplyTo: parsed.inReplyTo,
      references: Array.isArray(parsed.references) ? parsed.references : (parsed.references ? [parsed.references] : undefined),
      attachments: parsed.attachments?.map(att => ({
        filename: att.filename || 'unknown',
        contentType: att.contentType || 'application/octet-stream',
        size: att.size || 0,
        contentId: att.cid,
      })),
      isRead: false,
      isFlagged: false,
      indexedAt: new Date(),
    };
  }

  private extractTextBody(parsed: ParsedMail): string {
    if (parsed.text) {
      return parsed.text;
    }
    if (parsed.html) {
      // Simple HTML stripping - in production, use a proper HTML parser
      return parsed.html.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
    }
    return '';
  }

  private formatAddress(addr: any): string {
    if (!addr) return '';
    if (typeof addr === 'string') return addr;
    if (addr.text) return addr.text;
    if (addr.address) return addr.address;
    return '';
  }

  private formatAddresses(addrs: any): string[] {
    if (!addrs) return [];
    if (Array.isArray(addrs)) {
      return addrs.map(addr => this.formatAddress(addr)).filter(Boolean);
    }
    return [this.formatAddress(addrs)].filter(Boolean);
  }

  private startIdle(accountId: string, imap: Imap): void {
    if (this.isShuttingDown) return;

    try {
      (imap as any).idle();
      logger.info(`Started IDLE for account ${accountId}`);
      
      // Set up IDLE timeout to refresh connection
      const timeout = setTimeout(() => {
        if (!this.isShuttingDown && this.connections.has(accountId)) {
          logger.info(`Refreshing IDLE for account ${accountId}`);
          (imap as any).idle();
          this.startIdle(accountId, imap);
        }
      }, 25 * 60 * 1000); // 25 minutes

      this.idleTimeouts.set(accountId, timeout);
    } catch (error) {
      logger.error(`Failed to start IDLE for account ${accountId}:`, error);
      this.scheduleReconnect(accountId);
    }
  }

  private scheduleReconnect(accountId: string): void {
    if (this.isShuttingDown) return;

    // Clear existing reconnect interval
    const existingInterval = this.reconnectIntervals.get(accountId);
    if (existingInterval) {
      clearInterval(existingInterval);
    }

    // Schedule reconnect with exponential backoff
    const reconnectInterval = setInterval(async () => {
      if (this.isShuttingDown) {
        clearInterval(reconnectInterval);
        return;
      }

      logger.info(`Attempting to reconnect account ${accountId}...`);
      await this.connectAccount(accountId);
      
      // If reconnected successfully, clear the interval
      const account = this.accounts.get(accountId);
      if (account?.status === 'connected') {
        clearInterval(reconnectInterval);
        this.reconnectIntervals.delete(accountId);
      }
    }, 30000); // 30 seconds

    this.reconnectIntervals.set(accountId, reconnectInterval);
  }

  getAccountStatus(accountId: string): string {
    const account = this.accounts.get(accountId);
    return account?.status || 'unknown';
  }

  getAllAccounts(): IMAPAccount[] {
    return Array.from(this.accounts.values());
  }

  async reconnectAccount(accountId: string): Promise<void> {
    const connection = this.connections.get(accountId);
    if (connection) {
      connection.end();
    }
    
    const timeout = this.idleTimeouts.get(accountId);
    if (timeout) {
      clearTimeout(timeout);
      this.idleTimeouts.delete(accountId);
    }

    await this.connectAccount(accountId);
  }
}
