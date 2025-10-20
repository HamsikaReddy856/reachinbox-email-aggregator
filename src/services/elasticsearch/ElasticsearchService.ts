import { Client } from '@elastic/elasticsearch';
import logger from '../../utils/logger';
import { config } from '../../config';
import { Email, SearchFilters, SearchResult } from '../../types';

export class ElasticsearchService {
  private client: Client;
  private indexName = 'emails';

  constructor() {
    this.client = new Client({
      node: config.elasticsearch.url,
      auth: config.elasticsearch.username && config.elasticsearch.password ? {
        username: config.elasticsearch.username,
        password: config.elasticsearch.password,
      } : undefined,
    });
  }

  async initialize(): Promise<void> {
    try {
      // Check if Elasticsearch is available
      await this.client.ping();
      logger.info('Connected to Elasticsearch');

      // Create index if it doesn't exist
      await this.createIndex();
      
      // Set up index mappings
      await this.setupMappings();
      
    } catch (error) {
      logger.error('Failed to initialize Elasticsearch:', error);
      throw error;
    }
  }

  private async createIndex(): Promise<void> {
    const exists = await this.client.indices.exists({
      index: this.indexName,
    });

    if (!exists) {
      await this.client.indices.create({
        index: this.indexName,
        body: {
          settings: {
            number_of_shards: 1,
            number_of_replicas: 0,
            analysis: {
              analyzer: {
                email_analyzer: {
                  type: 'custom',
                  tokenizer: 'standard',
                  filter: ['lowercase', 'stop', 'snowball'],
                },
              },
            },
          },
        },
      });
      logger.info(`Created Elasticsearch index: ${this.indexName}`);
    }
  }

  private async setupMappings(): Promise<void> {
    await this.client.indices.putMapping({
      index: this.indexName,
      body: {
        properties: {
          id: { type: 'keyword' },
          accountId: { type: 'keyword' },
          folder: { type: 'keyword' },
          subject: { 
            type: 'text',
            analyzer: 'email_analyzer',
            fields: {
              keyword: { type: 'keyword' }
            }
          },
          body: { 
            type: 'text',
            analyzer: 'email_analyzer'
          },
          from: { 
            type: 'text',
            fields: {
              keyword: { type: 'keyword' }
            }
          },
          to: { type: 'keyword' },
          cc: { type: 'keyword' },
          bcc: { type: 'keyword' },
          date: { type: 'date' },
          aiCategory: { type: 'keyword' },
          indexedAt: { type: 'date' },
          messageId: { type: 'keyword' },
          inReplyTo: { type: 'keyword' },
          references: { type: 'keyword' },
          attachments: {
            type: 'nested',
            properties: {
              filename: { type: 'keyword' },
              contentType: { type: 'keyword' },
              size: { type: 'long' },
              contentId: { type: 'keyword' },
            },
          },
          isRead: { type: 'boolean' },
          isFlagged: { type: 'boolean' },
        },
      },
    });
    logger.info(`Updated mappings for index: ${this.indexName}`);
  }

  async indexEmail(email: Email): Promise<void> {
    try {
      await this.client.index({
        index: this.indexName,
        id: email.id,
        body: {
          ...email,
          date: email.date.toISOString(),
          indexedAt: email.indexedAt.toISOString(),
        },
      });
      logger.debug(`Indexed email: ${email.id}`);
    } catch (error) {
      logger.error(`Failed to index email ${email.id}:`, error);
      throw error;
    }
  }

  async updateEmailCategory(emailId: string, category: string): Promise<void> {
    try {
      await this.client.update({
        index: this.indexName,
        id: emailId,
        body: {
          doc: {
            aiCategory: category,
            indexedAt: new Date().toISOString(),
          },
        },
      });
      logger.debug(`Updated email category: ${emailId} -> ${category}`);
    } catch (error) {
      logger.error(`Failed to update email category ${emailId}:`, error);
      throw error;
    }
  }

  async searchEmails(filters: SearchFilters): Promise<SearchResult> {
    try {
      const {
        q,
        account,
        folder,
        category,
        page = 1,
        size = 20,
        dateFrom,
        dateTo,
      } = filters;

      const query: any = {
        bool: {
          must: [],
          filter: [],
        },
      };

      // Full-text search
      if (q) {
        query.bool.must.push({
          multi_match: {
            query: q,
            fields: ['subject^2', 'body', 'from'],
            type: 'best_fields',
            fuzziness: 'AUTO',
          },
        });
      }

      // Filters
      if (account) {
        query.bool.filter.push({
          term: { accountId: account },
        });
      }

      if (folder) {
        query.bool.filter.push({
          term: { folder: folder },
        });
      }

      if (category) {
        query.bool.filter.push({
          term: { aiCategory: category },
        });
      }

      if (dateFrom || dateTo) {
        const dateRange: any = {};
        if (dateFrom) dateRange.gte = dateFrom.toISOString();
        if (dateTo) dateRange.lte = dateTo.toISOString();
        
        query.bool.filter.push({
          range: { date: dateRange },
        });
      }

      // If no search query, match all
      if (query.bool.must.length === 0) {
        query.bool.must.push({ match_all: {} });
      }

      const response = await this.client.search({
        index: this.indexName,
        body: {
          query,
          sort: [
            { date: { order: 'desc' } },
            { indexedAt: { order: 'desc' } },
          ],
          from: (page - 1) * size,
          size,
          _source: true,
        },
      });

      const emails = (response as any).body.hits.hits.map((hit: any) => ({
        ...hit._source,
        date: new Date(hit._source.date),
        indexedAt: new Date(hit._source.indexedAt),
      }));

      const total = (response as any).body.hits.total.value;
      const totalPages = Math.ceil(total / size);

      return {
        emails,
        total,
        page,
        size,
        totalPages,
      };
    } catch (error) {
      logger.error('Search failed:', error);
      throw error;
    }
  }

  async getEmailById(emailId: string): Promise<Email | null> {
    try {
      const response = await this.client.get({
        index: this.indexName,
        id: emailId,
      });

      if ((response as any).body.found) {
        const email = (response as any).body._source;
        return {
          ...email,
          date: new Date(email.date),
          indexedAt: new Date(email.indexedAt),
        };
      }

      return null;
    } catch (error) {
      if ((error as any).meta?.statusCode === 404) {
        return null;
      }
      logger.error(`Failed to get email ${emailId}:`, error as Error);
      throw error;
    }
  }

  async getEmailsByAccount(accountId: string, limit = 50): Promise<Email[]> {
    try {
      const response = await this.client.search({
        index: this.indexName,
        body: {
          query: {
            term: { accountId },
          },
          sort: [
            { date: { order: 'desc' } },
          ],
          size: limit,
        },
      });

      return (response as any).body.hits.hits.map((hit: any) => ({
        ...hit._source,
        date: new Date(hit._source.date),
        indexedAt: new Date(hit._source.indexedAt),
      }));
    } catch (error) {
      logger.error(`Failed to get emails for account ${accountId}:`, error as Error);
      throw error;
    }
  }

  async getStats(): Promise<any> {
    try {
      const response = await this.client.search({
        index: this.indexName,
        body: {
          size: 0,
          aggs: {
            total_emails: {
              value_count: {
                field: 'id',
              },
            },
            by_account: {
              terms: {
                field: 'accountId',
                size: 10,
              },
            },
            by_category: {
              terms: {
                field: 'aiCategory',
                size: 10,
              },
            },
            by_folder: {
              terms: {
                field: 'folder',
                size: 10,
              },
            },
            date_range: {
              date_histogram: {
                field: 'date',
                calendar_interval: 'day',
                min_doc_count: 1,
              },
            },
          },
        },
      });

      return {
        total: (response as any).body.aggregations.total_emails.value,
        byAccount: (response as any).body.aggregations.by_account.buckets,
        byCategory: (response as any).body.aggregations.by_category.buckets,
        byFolder: (response as any).body.aggregations.by_folder.buckets,
        dateRange: (response as any).body.aggregations.date_range.buckets,
      };
    } catch (error) {
      logger.error('Failed to get stats:', error as Error);
      throw error;
    }
  }

  async deleteEmail(emailId: string): Promise<void> {
    try {
      await this.client.delete({
        index: this.indexName,
        id: emailId,
      });
      logger.info(`Deleted email: ${emailId}`);
    } catch (error) {
      if ((error as any).meta?.statusCode === 404) {
        logger.warn(`Email ${emailId} not found for deletion`);
        return;
      }
      logger.error(`Failed to delete email ${emailId}:`, error as Error);
      throw error;
    }
  }

  async bulkIndexEmails(emails: Email[]): Promise<void> {
    try {
      const body = emails.flatMap(email => [
        { index: { _index: this.indexName, _id: email.id } },
        {
          ...email,
          date: email.date.toISOString(),
          indexedAt: email.indexedAt.toISOString(),
        },
      ]);

      const response = await this.client.bulk({ body });
      
      if ((response as any).body.errors) {
        logger.error('Bulk indexing had errors:', (response as any).body.items);
      } else {
        logger.info(`Bulk indexed ${emails.length} emails`);
      }
    } catch (error) {
      logger.error('Bulk indexing failed:', error);
      throw error;
    }
  }
}
