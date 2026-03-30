# Notification Template Builder

CLI tool for building, validating, and batch-submitting structured email notification templates.

## Features

- **Template schema** with three categories: TRANSACTIONAL, MARKETING, ALERT
- **Variable placeholder validation** — detects `{{name}}`, checks declarations vs. usage, flags reserved names
- **Category-specific rules** — e.g., MARKETING templates require an unsubscribe link
- **Character limit enforcement** per section (subject, preheader, body, CTA, etc.)
- **Batch loading** from JSON or YAML files
- **Mock API submission** with configurable retry logic and exponential backoff
- **Terminal preview renderer** with ANSI color output and variable highlighting

## Quick Start

```bash
npm install
npm run build

# Validate templates
node dist/index.js validate templates.yaml

# Preview templates in the terminal
node dist/index.js preview templates.yaml

# Submit templates (with mock API)
node dist/index.js submit templates.yaml

# Dry run (validate only, skip submission)
node dist/index.js submit templates.yaml --dry-run

# Show info for a specific template
node dist/index.js info templates.yaml order_confirmation
```

## Template Format

Templates are defined in YAML or JSON. See `templates.yaml` for examples.

```yaml
version: "1.0"
templates:
  - id: my_template
    name: My Template
    category: TRANSACTIONAL   # TRANSACTIONAL | MARKETING | ALERT
    subject: "Hello {{name}}"
    header:
      preheader: "Preview text"
    body:
      greeting: "Hi {{name}},"
      content: "Your content here with {{variables}}."
      callToAction:
        text: "Click Here"
        url: "https://example.com"
    footer:
      companyName: "Company Inc."
      unsubscribeUrl: "https://..."  # Required for MARKETING
    variables:
      - name: name
        required: true
        defaultValue: "there"
```

## Architecture

```
src/
  types.ts       — TypeScript interfaces and enums
  constants.ts   — Validation rules, limits, patterns
  validator.ts   — Template validation engine
  loader.ts      — JSON/YAML file loader with normalization
  submitter.ts   — Batch API submission with retry logic
  renderer.ts    — Terminal preview and report rendering
  index.ts       — CLI entry point and command router
```
