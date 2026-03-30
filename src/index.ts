#!/usr/bin/env node

import { TemplateLoader } from './loader';
import { TemplateValidator } from './validator';
import { TemplateSubmitter } from './submitter';
import { TemplateRenderer } from './renderer';
import { COLORS } from './constants';

const { reset, bold, red, green, yellow, dim, cyan } = COLORS;

interface CLIOptions {
  command: string;
  filePath?: string;
  templateId?: string;
  apiUrl?: string;
  apiKey?: string;
  dryRun: boolean;
}

function printUsage(): void {
  console.log(`
${bold}notification-template-builder${reset} - Email Notification Template CLI

${bold}Usage:${reset}
  ntb <command> [options]

${bold}Commands:${reset}
  validate <file>       Validate templates in a JSON/YAML file
  preview <file>        Preview templates with rendered output
  submit <file>         Validate and submit templates to the API
  info <file> [id]      Show detailed info for a specific template

${bold}Options:${reset}
  --dry-run             Validate without submitting (for submit command)
  --api-url <url>       Override the API endpoint URL
  --api-key <key>       API authentication key
  --help, -h            Show this help message

${bold}Examples:${reset}
  ntb validate templates.yaml
  ntb preview templates.json
  ntb submit templates.yaml --api-key sk_live_xxx
  ntb submit templates.yaml --dry-run
  ntb info templates.yaml order_confirmation
`);
}

function parseArgs(argv: string[]): CLIOptions {
  const args = argv.slice(2);
  const options: CLIOptions = {
    command: '',
    dryRun: false,
  };

  let i = 0;
  while (i < args.length) {
    const arg = args[i];

    if (arg === '--help' || arg === '-h') {
      printUsage();
      process.exit(0);
    } else if (arg === '--dry-run') {
      options.dryRun = true;
    } else if (arg === '--api-url' && i + 1 < args.length) {
      options.apiUrl = args[++i];
    } else if (arg === '--api-key' && i + 1 < args.length) {
      options.apiKey = args[++i];
    } else if (!options.command) {
      options.command = arg;
    } else if (!options.filePath) {
      options.filePath = arg;
    } else if (!options.templateId) {
      options.templateId = arg;
    }

    i++;
  }

  return options;
}

async function runValidate(filePath: string): Promise<boolean> {
  const loader = new TemplateLoader();
  const validator = new TemplateValidator();
  const renderer = new TemplateRenderer();

  console.log(`${dim}Loading templates from ${filePath}...${reset}`);
  const templates = loader.load(filePath);
  console.log(`${dim}Found ${templates.length} template(s)${reset}`);

  const results = validator.validateBatch(templates);
  console.log(renderer.renderValidationReport(results));

  const allValid = results.every((r) => r.valid);
  if (allValid) {
    console.log(`${green}All templates passed validation.${reset}\n`);
  } else {
    console.log(`${red}Some templates have validation errors.${reset}\n`);
  }

  return allValid;
}

async function runPreview(filePath: string, templateId?: string): Promise<void> {
  const loader = new TemplateLoader();
  const renderer = new TemplateRenderer();

  const templates = loader.load(filePath);

  const toPreview = templateId
    ? templates.filter((t) => t.id === templateId)
    : templates;

  if (toPreview.length === 0) {
    console.error(
      `${red}No templates found${templateId ? ` with ID "${templateId}"` : ''}.${reset}`
    );
    process.exit(1);
  }

  for (const template of toPreview) {
    console.log(renderer.renderPreview(template));
  }
}

async function runSubmit(
  filePath: string,
  options: CLIOptions
): Promise<void> {
  const loader = new TemplateLoader();
  const validator = new TemplateValidator();
  const submitter = new TemplateSubmitter({
    apiUrl: options.apiUrl,
    apiKey: options.apiKey,
  });
  const renderer = new TemplateRenderer();

  console.log(`${dim}Loading templates from ${filePath}...${reset}`);
  const templates = loader.load(filePath);
  console.log(`${dim}Found ${templates.length} template(s)${reset}\n`);

  // Validate first
  console.log(`${bold}Step 1: Validating templates...${reset}`);
  const validationResults = validator.validateBatch(templates);
  console.log(renderer.renderValidationReport(validationResults));

  const validTemplates = templates.filter((_, i) => validationResults[i].valid);
  const invalidCount = templates.length - validTemplates.length;

  if (invalidCount > 0) {
    console.log(
      `${yellow}Skipping ${invalidCount} invalid template(s).${reset}\n`
    );
  }

  if (validTemplates.length === 0) {
    console.error(`${red}No valid templates to submit.${reset}`);
    process.exit(1);
  }

  if (options.dryRun) {
    console.log(
      `${cyan}Dry run mode: ${validTemplates.length} template(s) would be submitted.${reset}\n`
    );
    return;
  }

  // Submit valid templates
  console.log(
    `${bold}Step 2: Submitting ${validTemplates.length} template(s)...${reset}`
  );
  const submissionResults = await submitter.submitBatch(validTemplates);
  console.log(renderer.renderSubmissionReport(submissionResults));

  const allSuccess = submissionResults.every((r) => r.success);
  if (allSuccess) {
    console.log(`${green}All templates submitted successfully.${reset}\n`);
  } else {
    const failCount = submissionResults.filter((r) => !r.success).length;
    console.log(
      `${red}${failCount} template(s) failed submission. Check the report above.${reset}\n`
    );
    process.exit(1);
  }
}

async function runInfo(filePath: string, templateId?: string): Promise<void> {
  const loader = new TemplateLoader();
  const validator = new TemplateValidator();
  const renderer = new TemplateRenderer();

  const templates = loader.load(filePath);

  const target = templateId
    ? templates.find((t) => t.id === templateId)
    : templates[0];

  if (!target) {
    console.error(
      `${red}Template "${templateId}" not found.${reset}`
    );
    console.log(
      `${dim}Available templates: ${templates.map((t) => t.id).join(', ')}${reset}`
    );
    process.exit(1);
  }

  // Preview
  console.log(renderer.renderPreview(target));

  // Validation
  const result = validator.validate(target);
  console.log(renderer.renderValidationReport([result]));
}

async function main(): Promise<void> {
  const options = parseArgs(process.argv);

  if (!options.command) {
    printUsage();
    process.exit(1);
  }

  if (!options.filePath && options.command !== 'help') {
    console.error(`${red}Error: file path is required.${reset}\n`);
    printUsage();
    process.exit(1);
  }

  try {
    switch (options.command) {
      case 'validate':
        await runValidate(options.filePath!);
        break;
      case 'preview':
        await runPreview(options.filePath!, options.templateId);
        break;
      case 'submit':
        await runSubmit(options.filePath!, options);
        break;
      case 'info':
        await runInfo(options.filePath!, options.templateId);
        break;
      default:
        console.error(`${red}Unknown command: ${options.command}${reset}\n`);
        printUsage();
        process.exit(1);
    }
  } catch (err) {
    console.error(`\n${red}${bold}Error:${reset} ${(err as Error).message}\n`);
    process.exit(1);
  }
}

main();
