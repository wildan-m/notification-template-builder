import { CharacterLimits, SubmissionConfig } from './types';

/** Regex to match {{variable}} placeholders in template content. */
export const VARIABLE_PATTERN = /\{\{([a-zA-Z_][a-zA-Z0-9_]*)\}\}/g;

/** Allowed characters in variable names. */
export const VARIABLE_NAME_PATTERN = /^[a-zA-Z_][a-zA-Z0-9_]*$/;

/** Reserved variable names that cannot be used in templates. */
export const RESERVED_VARIABLES = new Set([
  'unsubscribe_url',
  'tracking_pixel',
  'browser_link',
]);

/** Maximum character limits for each template section. */
export const CHARACTER_LIMITS: CharacterLimits = {
  subject: 150,
  preheader: 250,
  greeting: 100,
  content: 5000,
  callToActionText: 50,
  footerCompanyName: 100,
};

/** Default API submission configuration. */
export const DEFAULT_SUBMISSION_CONFIG: SubmissionConfig = {
  apiUrl: 'https://api.example.com/v1/templates',
  apiKey: '',
  maxRetries: 3,
  retryDelayMs: 1000,
  batchSize: 5,
};

/** ANSI color codes for terminal output. */
export const COLORS = {
  reset: '\x1b[0m',
  bold: '\x1b[1m',
  dim: '\x1b[2m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m',
  white: '\x1b[37m',
  bgRed: '\x1b[41m',
  bgGreen: '\x1b[42m',
  bgYellow: '\x1b[43m',
  bgBlue: '\x1b[44m',
} as const;
