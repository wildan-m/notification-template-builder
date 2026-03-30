import { EmailTemplate, ValidationResult, SubmissionResult } from './types';
import { COLORS, VARIABLE_PATTERN } from './constants';

const { reset, bold, dim, red, green, yellow, blue, cyan, magenta } = COLORS;

/**
 * Renders template previews and status reports to the terminal.
 */
export class TemplateRenderer {
  /**
   * Render a full preview of an email template with variable highlighting.
   */
  renderPreview(template: EmailTemplate, sampleData?: Record<string, string>): string {
    const lines: string[] = [];
    const separator = dim + '─'.repeat(60) + reset;

    lines.push('');
    lines.push(`${bold}${blue}┌${'─'.repeat(58)}┐${reset}`);
    lines.push(
      `${bold}${blue}│${reset} ${bold}Template Preview: ${cyan}${template.name}${reset}${' '.repeat(Math.max(0, 38 - template.name.length))}${bold}${blue}│${reset}`
    );
    lines.push(`${bold}${blue}└${'─'.repeat(58)}┘${reset}`);
    lines.push('');

    // Metadata
    lines.push(`${dim}ID:${reset}       ${template.id}`);
    lines.push(`${dim}Category:${reset} ${this.categoryBadge(template.category)}`);
    lines.push('');

    // Subject
    lines.push(`${bold}Subject:${reset} ${this.interpolate(template.subject, sampleData)}`);

    // Preheader
    if (template.header?.preheader) {
      lines.push(
        `${dim}Preheader:${reset} ${this.interpolate(template.header.preheader, sampleData)}`
      );
    }

    lines.push(separator);

    // Logo
    if (template.header?.logoUrl) {
      lines.push(`${dim}[Logo: ${template.header.logoUrl}]${reset}`);
      lines.push('');
    }

    // Greeting
    if (template.body.greeting) {
      lines.push(
        `${bold}${this.interpolate(template.body.greeting, sampleData)}${reset}`
      );
      lines.push('');
    }

    // Body content
    const content = this.interpolate(template.body.content, sampleData);
    lines.push(content);
    lines.push('');

    // Call to action
    if (template.body.callToAction) {
      const ctaText = this.interpolate(template.body.callToAction.text, sampleData);
      const ctaUrl = this.interpolate(template.body.callToAction.url, sampleData);
      lines.push(`  ${bold}${magenta}[ ${ctaText} ]${reset}`);
      lines.push(`  ${dim}${ctaUrl}${reset}`);
      lines.push('');
    }

    lines.push(separator);

    // Footer
    lines.push(`${dim}${template.footer.companyName}${reset}`);
    if (template.footer.address) {
      lines.push(`${dim}${template.footer.address}${reset}`);
    }
    if (template.footer.unsubscribeUrl) {
      const unsub =
        template.footer.unsubscribeText || 'Unsubscribe';
      lines.push(`${dim}${unsub}: ${template.footer.unsubscribeUrl}${reset}`);
    }

    lines.push('');

    // Variables summary
    if (template.variables.length > 0) {
      lines.push(`${dim}Variables (${template.variables.length}):${reset}`);
      for (const v of template.variables) {
        const req = v.required ? `${red}required${reset}` : `${dim}optional${reset}`;
        const def = v.defaultValue ? ` ${dim}default="${v.defaultValue}"${reset}` : '';
        lines.push(`  ${cyan}{{${v.name}}}${reset} ${req}${def}`);
      }
    }

    lines.push('');
    return lines.join('\n');
  }

  /**
   * Render a compact validation report for multiple templates.
   */
  renderValidationReport(results: ValidationResult[]): string {
    const lines: string[] = [];
    const passed = results.filter((r) => r.valid).length;
    const failed = results.length - passed;

    lines.push('');
    lines.push(`${bold}Validation Report${reset}`);
    lines.push(`${dim}${'─'.repeat(40)}${reset}`);
    lines.push(
      `  ${green}Passed:${reset} ${passed}  ${red}Failed:${reset} ${failed}  Total: ${results.length}`
    );
    lines.push('');

    for (const result of results) {
      const icon = result.valid ? `${green}PASS${reset}` : `${red}FAIL${reset}`;
      lines.push(`  [${icon}] ${result.templateId}`);

      for (const err of result.errors) {
        lines.push(`    ${red}ERROR${reset} ${dim}${err.field}:${reset} ${err.message}`);
      }
      for (const warn of result.warnings) {
        lines.push(`    ${yellow}WARN${reset}  ${warn}`);
      }
    }

    lines.push('');
    return lines.join('\n');
  }

  /**
   * Render a submission results summary.
   */
  renderSubmissionReport(results: SubmissionResult[]): string {
    const lines: string[] = [];
    const succeeded = results.filter((r) => r.success).length;
    const failed = results.length - succeeded;

    lines.push('');
    lines.push(`${bold}Submission Report${reset}`);
    lines.push(`${dim}${'─'.repeat(40)}${reset}`);
    lines.push(
      `  ${green}Succeeded:${reset} ${succeeded}  ${red}Failed:${reset} ${failed}  Total: ${results.length}`
    );
    lines.push('');

    for (const result of results) {
      const icon = result.success ? `${green}OK${reset}` : `${red}FAIL${reset}`;
      const retries =
        result.retryCount > 0
          ? ` ${dim}(${result.retryCount} retries)${reset}`
          : '';
      lines.push(
        `  [${icon}] ${result.templateId} ${dim}[${result.status}]${reset}${retries}`
      );
      if (result.apiResponse) {
        lines.push(`    ${dim}${result.apiResponse}${reset}`);
      }
    }

    lines.push('');
    return lines.join('\n');
  }

  /**
   * Replace {{variable}} placeholders with sample data values.
   * Unresolved variables are highlighted in cyan.
   */
  private interpolate(
    text: string,
    data?: Record<string, string>
  ): string {
    if (!data) {
      // Highlight variables without replacing
      return text.replace(
        VARIABLE_PATTERN,
        `${cyan}{{$1}}${reset}`
      );
    }

    return text.replace(VARIABLE_PATTERN, (_match, name: string) => {
      if (name in data) {
        return `${green}${data[name]}${reset}`;
      }
      return `${yellow}{{${name}}}${reset}`;
    });
  }

  /**
   * Return a colored badge string for the template category.
   */
  private categoryBadge(category: string): string {
    switch (category) {
      case 'TRANSACTIONAL':
        return `${blue}[TRANSACTIONAL]${reset}`;
      case 'MARKETING':
        return `${magenta}[MARKETING]${reset}`;
      case 'ALERT':
        return `${red}[ALERT]${reset}`;
      default:
        return `${dim}[${category}]${reset}`;
    }
  }
}
