import * as fs from 'fs';
import * as path from 'path';
import * as YAML from 'yaml';
import { EmailTemplate, TemplateFile } from './types';

/**
 * Loads email templates from JSON or YAML files.
 * Supports both single-template and batch-template file formats.
 */
export class TemplateLoader {
  /**
   * Load templates from a file path. Detects format by extension.
   * Supported: .json, .yaml, .yml
   */
  load(filePath: string): EmailTemplate[] {
    const absolutePath = path.resolve(filePath);

    if (!fs.existsSync(absolutePath)) {
      throw new LoaderError(`File not found: ${absolutePath}`);
    }

    const content = fs.readFileSync(absolutePath, 'utf-8');
    const ext = path.extname(absolutePath).toLowerCase();

    let parsed: unknown;
    try {
      if (ext === '.json') {
        parsed = JSON.parse(content);
      } else if (ext === '.yaml' || ext === '.yml') {
        parsed = YAML.parse(content);
      } else {
        throw new LoaderError(
          `Unsupported file extension "${ext}". Use .json, .yaml, or .yml`
        );
      }
    } catch (err) {
      if (err instanceof LoaderError) throw err;
      throw new LoaderError(
        `Failed to parse ${ext} file: ${(err as Error).message}`
      );
    }

    return this.extractTemplates(parsed);
  }

  /**
   * Load templates from a raw JSON or YAML string.
   */
  loadFromString(content: string, format: 'json' | 'yaml'): EmailTemplate[] {
    let parsed: unknown;
    try {
      parsed = format === 'json' ? JSON.parse(content) : YAML.parse(content);
    } catch (err) {
      throw new LoaderError(
        `Failed to parse ${format} string: ${(err as Error).message}`
      );
    }

    return this.extractTemplates(parsed);
  }

  /**
   * Normalize parsed data into an array of EmailTemplate objects.
   * Accepts either { version, templates: [...] } or a bare array.
   */
  private extractTemplates(data: unknown): EmailTemplate[] {
    if (!data || typeof data !== 'object') {
      throw new LoaderError('Template file must contain an object or array');
    }

    // Batch format: { version: "...", templates: [...] }
    if ('templates' in (data as Record<string, unknown>)) {
      const file = data as TemplateFile;
      if (!Array.isArray(file.templates)) {
        throw new LoaderError('"templates" field must be an array');
      }
      return file.templates.map((t, i) => this.normalizeTemplate(t, i));
    }

    // Bare array of templates
    if (Array.isArray(data)) {
      return data.map((t, i) => this.normalizeTemplate(t, i));
    }

    // Single template object
    return [this.normalizeTemplate(data as EmailTemplate, 0)];
  }

  /**
   * Ensure a raw template object has the minimum expected shape.
   * Assigns defaults for optional nested objects.
   */
  private normalizeTemplate(raw: unknown, index: number): EmailTemplate {
    if (!raw || typeof raw !== 'object') {
      throw new LoaderError(
        `Template at index ${index} is not a valid object`
      );
    }

    const template = raw as Partial<EmailTemplate>;

    return {
      id: template.id || '',
      name: template.name || '',
      category: template.category!,
      subject: template.subject || '',
      header: template.header || {},
      body: template.body || { content: '' },
      footer: template.footer || { companyName: '' },
      variables: template.variables || [],
      metadata: template.metadata,
    };
  }
}

/** Custom error class for template loading failures. */
export class LoaderError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'LoaderError';
  }
}
