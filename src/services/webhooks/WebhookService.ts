import axios from 'axios';
import logger from '../../utils/logger';
import { config, isWebhookConfigured } from '../../config';
import { Email, EmailCategory, WebhookPayload } from '../../types';

export class WebhookService {
  async sendInterestedEmailNotification(email: Email): Promise<void> {
    if (!isWebhookConfigured()) {
      logger.warn('Webhooks not configured, skipping notification');
      return;
    }

    const payload = this.createWebhookPayload(email);
    
    // Send to Slack if configured
    if (config.webhooks.slack) {
      await this.sendSlackNotification(payload);
    }

    // Send to generic webhook if configured
    if (config.webhooks.site) {
      await this.sendGenericWebhook(payload);
    }
  }

  private createWebhookPayload(email: Email): WebhookPayload {
    return {
      emailId: email.id,
      accountId: email.accountId,
      subject: email.subject,
      from: email.from,
      category: email.aiCategory || 'Interested',
      timestamp: new Date(),
      body: email.body.substring(0, 500) + (email.body.length > 500 ? '...' : ''), // Truncate for webhook
    };
  }

  private async sendSlackNotification(payload: WebhookPayload): Promise<void> {
    try {
      const slackMessage = {
        text: `🎯 New Interested Email Received!`,
        blocks: [
          {
            type: 'header',
            text: {
              type: 'plain_text',
              text: '🎯 New Interested Email Received!',
            },
          },
          {
            type: 'section',
            fields: [
              {
                type: 'mrkdwn',
                text: `*From:* ${payload.from}`,
              },
              {
                type: 'mrkdwn',
                text: `*Subject:* ${payload.subject}`,
              },
              {
                type: 'mrkdwn',
                text: `*Account:* ${payload.accountId}`,
              },
              {
                type: 'mrkdwn',
                text: `*Time:* ${payload.timestamp.toISOString()}`,
              },
            ],
          },
          {
            type: 'section',
            text: {
              type: 'mrkdwn',
              text: `*Preview:*\n${payload.body}`,
            },
          },
          {
            type: 'actions',
            elements: [
              {
                type: 'button',
                text: {
                  type: 'plain_text',
                  text: 'View Email',
                },
                url: `http://localhost:3000/emails/${payload.emailId}`,
                style: 'primary',
              },
            ],
          },
        ],
      };

      await axios.post(config.webhooks.slack!, slackMessage, {
        headers: {
          'Content-Type': 'application/json',
        },
        timeout: 10000,
      });

      logger.info(`Slack notification sent for email ${payload.emailId}`);
    } catch (error) {
      logger.error(`Failed to send Slack notification for email ${payload.emailId}:`, error);
      // Don't throw - webhook failures shouldn't break the main flow
    }
  }

  private async sendGenericWebhook(payload: WebhookPayload): Promise<void> {
    try {
      const webhookData = {
        event: 'email.interested',
        data: payload,
        metadata: {
          source: 'reachinbox',
          version: '1.0.0',
          timestamp: new Date().toISOString(),
        },
      };

      await axios.post(config.webhooks.site!, webhookData, {
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': 'ReachInbox/1.0.0',
        },
        timeout: 10000,
      });

      logger.info(`Generic webhook sent for email ${payload.emailId}`);
    } catch (error) {
      logger.error(`Failed to send generic webhook for email ${payload.emailId}:`, error);
      // Don't throw - webhook failures shouldn't break the main flow
    }
  }

  async sendTestWebhook(): Promise<{ slack: boolean; generic: boolean }> {
    const testEmail: Email = {
      id: 'test-email-id',
      accountId: 'test-account',
      folder: 'INBOX',
      subject: 'Test Email - Interested Response',
      body: 'This is a test email to verify webhook functionality. The recipient has shown interest in our product.',
      from: 'test@example.com',
      to: ['sales@company.com'],
      date: new Date(),
      aiCategory: 'Interested',
      indexedAt: new Date(),
      messageId: 'test-message-id',
      isRead: false,
      isFlagged: false,
    };

    const results = { slack: false, generic: false };

    try {
      await this.sendInterestedEmailNotification(testEmail);
      
      if (config.webhooks.slack) {
        results.slack = true;
      }
      if (config.webhooks.site) {
        results.generic = true;
      }
    } catch (error) {
      logger.error('Test webhook failed:', error);
    }

    return results;
  }

  async sendCategorizationUpdate(email: Email, oldCategory?: EmailCategory): Promise<void> {
    if (!isWebhookConfigured()) {
      return;
    }

    const payload = {
      event: 'email.categorized',
      data: {
        emailId: email.id,
        accountId: email.accountId,
        subject: email.subject,
        from: email.from,
        newCategory: email.aiCategory,
        oldCategory,
        timestamp: new Date(),
      },
      metadata: {
        source: 'reachinbox',
        version: '1.0.0',
      },
    };

    // Send to generic webhook only (Slack notifications are only for Interested emails)
    if (config.webhooks.site) {
      try {
        await axios.post(config.webhooks.site, payload, {
          headers: {
            'Content-Type': 'application/json',
            'User-Agent': 'ReachInbox/1.0.0',
          },
          timeout: 10000,
        });

        logger.info(`Categorization update webhook sent for email ${email.id}`);
      } catch (error) {
        logger.error(`Failed to send categorization webhook for email ${email.id}:`, error);
      }
    }
  }
}
