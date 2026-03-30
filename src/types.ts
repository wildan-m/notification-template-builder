/** Supported template categories, each with distinct validation rules. */
export enum TemplateCategory {
  TRANSACTIONAL = 'TRANSACTIONAL',
  MARKETING = 'MARKETING',
  ALERT = 'ALERT',
}

/** Current lifecycle status of a template. */
export enum TemplateStatus {
  DRAFT = 'DRAFT',
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
}

/** A variable placeholder extracted from template content. */
export interface TemplateVariable {
  name: string;
  required: boolean;
  defaultValue?: string;
}

/** Header section of an email template. */
export interface TemplateHeader {
  preheader?: string;
  logoUrl?: string;
}

/** Body section of an email template. */
export interface TemplateBody {
  greeting?: string;
  content: string;
  callToAction?: {
    text: string;
    url: string;
  };
}

/** Footer section of an email template. */
export interface TemplateFooter {
  companyName: string;
  address?: string;
  unsubscribeUrl?: string;
  unsubscribeText?: string;
}

/** Complete email notification template definition. */
export interface EmailTemplate {
  id: string;
  name: string;
  category: TemplateCategory;
  subject: string;
  header: TemplateHeader;
  body: TemplateBody;
  footer: TemplateFooter;
  variables: TemplateVariable[];
  metadata?: Record<string, string>;
}

/** Result of validating a single template. */
export interface ValidationResult {
  templateId: string;
  valid: boolean;
  errors: ValidationError[];
  warnings: string[];
}

/** A specific validation error with a field path. */
export interface ValidationError {
  field: string;
  message: string;
  code: string;
}

/** Result of submitting a template to the API. */
export interface SubmissionResult {
  templateId: string;
  success: boolean;
  status: TemplateStatus;
  apiResponse?: string;
  retryCount: number;
}

/** Configuration for API submission behavior. */
export interface SubmissionConfig {
  apiUrl: string;
  apiKey: string;
  maxRetries: number;
  retryDelayMs: number;
  batchSize: number;
}

/** Character limits enforced per template section. */
export interface CharacterLimits {
  subject: number;
  preheader: number;
  greeting: number;
  content: number;
  callToActionText: number;
  footerCompanyName: number;
}

/** Schema for the templates YAML/JSON input file. */
export interface TemplateFile {
  version: string;
  templates: EmailTemplate[];
}
