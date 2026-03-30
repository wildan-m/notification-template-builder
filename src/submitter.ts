import {
  EmailTemplate,
  SubmissionConfig,
  SubmissionResult,
  TemplateStatus,
} from './types';
import { DEFAULT_SUBMISSION_CONFIG } from './constants';

/**
 * Handles batch submission of validated templates to a remote API.
 * Includes retry logic with exponential backoff and batch chunking.
 */
export class TemplateSubmitter {
  private config: SubmissionConfig;

  constructor(config?: Partial<SubmissionConfig>) {
    this.config = { ...DEFAULT_SUBMISSION_CONFIG, ...config };
  }

  /**
   * Submit a single template. Retries on transient failures.
   */
  async submit(template: EmailTemplate): Promise<SubmissionResult> {
    let lastError: string | undefined;

    for (let attempt = 0; attempt <= this.config.maxRetries; attempt++) {
      try {
        const response = await this.sendRequest(template);
        return {
          templateId: template.id,
          success: true,
          status: response.status,
          apiResponse: response.message,
          retryCount: attempt,
        };
      } catch (err) {
        lastError = (err as Error).message;

        if (!this.isRetryable(err as Error)) {
          return {
            templateId: template.id,
            success: false,
            status: TemplateStatus.REJECTED,
            apiResponse: lastError,
            retryCount: attempt,
          };
        }

        if (attempt < this.config.maxRetries) {
          const delay = this.config.retryDelayMs * Math.pow(2, attempt);
          await this.sleep(delay);
        }
      }
    }

    return {
      templateId: template.id,
      success: false,
      status: TemplateStatus.REJECTED,
      apiResponse: `Max retries exceeded. Last error: ${lastError}`,
      retryCount: this.config.maxRetries,
    };
  }

  /**
   * Submit templates in batches, respecting the configured batch size.
   * Processes each batch sequentially; templates within a batch run in parallel.
   */
  async submitBatch(templates: EmailTemplate[]): Promise<SubmissionResult[]> {
    const results: SubmissionResult[] = [];

    for (let i = 0; i < templates.length; i += this.config.batchSize) {
      const batch = templates.slice(i, i + this.config.batchSize);
      const batchResults = await Promise.all(
        batch.map((t) => this.submit(t))
      );
      results.push(...batchResults);
    }

    return results;
  }

  /**
   * Mock API call that simulates submission behavior.
   * In production, replace with actual HTTP request (e.g., fetch or axios).
   */
  private async sendRequest(
    template: EmailTemplate
  ): Promise<{ status: TemplateStatus; message: string }> {
    // Simulate network latency
    await this.sleep(50 + Math.random() * 100);

    // Simulate various API responses for demonstration
    const rand = Math.random();

    if (rand < 0.05) {
      throw new TransientError('Connection timeout');
    }

    if (rand < 0.08) {
      throw new TransientError('Service temporarily unavailable (503)');
    }

    if (rand < 0.1) {
      throw new PermanentError(
        `Template "${template.name}" rejected: content policy violation`
      );
    }

    // Build the payload that would be sent
    const payload = this.buildPayload(template);

    return {
      status: TemplateStatus.PENDING,
      message: `Template submitted successfully (payload: ${JSON.stringify(payload).length} bytes)`,
    };
  }

  /**
   * Build the API payload from a template object.
   */
  private buildPayload(
    template: EmailTemplate
  ): Record<string, unknown> {
    return {
      template_id: template.id,
      name: template.name,
      category: template.category,
      components: {
        subject: template.subject,
        header: template.header,
        body: {
          text: template.body.content,
          greeting: template.body.greeting,
          cta: template.body.callToAction,
        },
        footer: {
          company: template.footer.companyName,
          address: template.footer.address,
          unsubscribe: template.footer.unsubscribeUrl
            ? {
                url: template.footer.unsubscribeUrl,
                text: template.footer.unsubscribeText,
              }
            : undefined,
        },
      },
      variables: template.variables.map((v) => ({
        name: v.name,
        required: v.required,
        default: v.defaultValue,
      })),
      metadata: template.metadata,
    };
  }

  /**
   * Determine whether an error is transient and worth retrying.
   */
  private isRetryable(err: Error): boolean {
    return err instanceof TransientError;
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}

/** An error that may succeed on retry (network issues, rate limits). */
class TransientError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'TransientError';
  }
}

/** An error that will not succeed on retry (validation, policy). */
class PermanentError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PermanentError';
  }
}
