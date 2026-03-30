import {
  EmailTemplate,
  TemplateCategory,
  ValidationResult,
  ValidationError,
  TemplateVariable,
} from './types';
import {
  VARIABLE_PATTERN,
  VARIABLE_NAME_PATTERN,
  RESERVED_VARIABLES,
  CHARACTER_LIMITS,
} from './constants';

/**
 * Validates an email notification template against schema rules,
 * category-specific requirements, and character limits.
 */
export class TemplateValidator {
  /**
   * Run all validation checks on a template and return the result.
   */
  validate(template: EmailTemplate): ValidationResult {
    const errors: ValidationError[] = [];
    const warnings: string[] = [];

    this.validateRequiredFields(template, errors);
    this.validateCharacterLimits(template, errors);
    this.validateVariables(template, errors, warnings);
    this.validateCategoryRules(template, errors, warnings);
    this.validateCallToAction(template, errors);

    return {
      templateId: template.id,
      valid: errors.length === 0,
      errors,
      warnings,
    };
  }

  /**
   * Validate a batch of templates, returning results for each.
   */
  validateBatch(templates: EmailTemplate[]): ValidationResult[] {
    return templates.map((t) => this.validate(t));
  }

  /**
   * Ensure all required top-level and nested fields are present.
   */
  private validateRequiredFields(
    template: EmailTemplate,
    errors: ValidationError[]
  ): void {
    if (!template.id || template.id.trim().length === 0) {
      errors.push({
        field: 'id',
        message: 'Template ID is required',
        code: 'MISSING_ID',
      });
    }

    if (!template.name || template.name.trim().length === 0) {
      errors.push({
        field: 'name',
        message: 'Template name is required',
        code: 'MISSING_NAME',
      });
    }

    if (!template.category) {
      errors.push({
        field: 'category',
        message: 'Template category is required',
        code: 'MISSING_CATEGORY',
      });
    } else if (!Object.values(TemplateCategory).includes(template.category)) {
      errors.push({
        field: 'category',
        message: `Invalid category "${template.category}". Must be one of: ${Object.values(TemplateCategory).join(', ')}`,
        code: 'INVALID_CATEGORY',
      });
    }

    if (!template.subject || template.subject.trim().length === 0) {
      errors.push({
        field: 'subject',
        message: 'Subject line is required',
        code: 'MISSING_SUBJECT',
      });
    }

    if (!template.body) {
      errors.push({
        field: 'body',
        message: 'Template body is required',
        code: 'MISSING_BODY',
      });
    } else if (!template.body.content || template.body.content.trim().length === 0) {
      errors.push({
        field: 'body.content',
        message: 'Body content is required',
        code: 'MISSING_BODY_CONTENT',
      });
    }

    if (!template.footer) {
      errors.push({
        field: 'footer',
        message: 'Template footer is required',
        code: 'MISSING_FOOTER',
      });
    } else if (
      !template.footer.companyName ||
      template.footer.companyName.trim().length === 0
    ) {
      errors.push({
        field: 'footer.companyName',
        message: 'Footer company name is required',
        code: 'MISSING_COMPANY_NAME',
      });
    }
  }

  /**
   * Check that no section exceeds its character limit.
   */
  private validateCharacterLimits(
    template: EmailTemplate,
    errors: ValidationError[]
  ): void {
    const checks: Array<{
      field: string;
      value: string | undefined;
      limit: number;
      label: string;
    }> = [
      {
        field: 'subject',
        value: template.subject,
        limit: CHARACTER_LIMITS.subject,
        label: 'Subject',
      },
      {
        field: 'header.preheader',
        value: template.header?.preheader,
        limit: CHARACTER_LIMITS.preheader,
        label: 'Preheader',
      },
      {
        field: 'body.greeting',
        value: template.body?.greeting,
        limit: CHARACTER_LIMITS.greeting,
        label: 'Greeting',
      },
      {
        field: 'body.content',
        value: template.body?.content,
        limit: CHARACTER_LIMITS.content,
        label: 'Body content',
      },
      {
        field: 'body.callToAction.text',
        value: template.body?.callToAction?.text,
        limit: CHARACTER_LIMITS.callToActionText,
        label: 'Call-to-action text',
      },
      {
        field: 'footer.companyName',
        value: template.footer?.companyName,
        limit: CHARACTER_LIMITS.footerCompanyName,
        label: 'Company name',
      },
    ];

    for (const check of checks) {
      if (check.value && check.value.length > check.limit) {
        errors.push({
          field: check.field,
          message: `${check.label} exceeds ${check.limit} character limit (${check.value.length} chars)`,
          code: 'CHAR_LIMIT_EXCEEDED',
        });
      }
    }
  }

  /**
   * Validate variable placeholders: names, declarations, and usage consistency.
   */
  private validateVariables(
    template: EmailTemplate,
    errors: ValidationError[],
    warnings: string[]
  ): void {
    // Collect all variable references from template text
    const referencedVars = this.extractVariables(template);

    // Collect declared variable names
    const declaredVars = new Set(
      (template.variables || []).map((v) => v.name)
    );

    // Check variable name format in declarations
    for (const variable of template.variables || []) {
      if (!VARIABLE_NAME_PATTERN.test(variable.name)) {
        errors.push({
          field: `variables.${variable.name}`,
          message: `Variable name "${variable.name}" contains invalid characters. Use only letters, digits, and underscores.`,
          code: 'INVALID_VARIABLE_NAME',
        });
      }

      if (RESERVED_VARIABLES.has(variable.name)) {
        errors.push({
          field: `variables.${variable.name}`,
          message: `Variable name "${variable.name}" is reserved and cannot be used`,
          code: 'RESERVED_VARIABLE',
        });
      }
    }

    // Check for duplicate variable declarations
    const seen = new Set<string>();
    for (const variable of template.variables || []) {
      if (seen.has(variable.name)) {
        errors.push({
          field: `variables.${variable.name}`,
          message: `Duplicate variable declaration: "${variable.name}"`,
          code: 'DUPLICATE_VARIABLE',
        });
      }
      seen.add(variable.name);
    }

    // Check that referenced variables are declared
    for (const varName of referencedVars) {
      if (!declaredVars.has(varName) && !RESERVED_VARIABLES.has(varName)) {
        errors.push({
          field: 'variables',
          message: `Variable "{{${varName}}}" is used in template but not declared`,
          code: 'UNDECLARED_VARIABLE',
        });
      }
    }

    // Warn about declared but unused variables
    for (const varName of declaredVars) {
      if (!referencedVars.has(varName)) {
        warnings.push(
          `Variable "${varName}" is declared but not referenced in any template field`
        );
      }
    }
  }

  /**
   * Enforce category-specific rules (e.g., marketing needs unsubscribe).
   */
  private validateCategoryRules(
    template: EmailTemplate,
    errors: ValidationError[],
    warnings: string[]
  ): void {
    switch (template.category) {
      case TemplateCategory.MARKETING:
        if (!template.footer?.unsubscribeUrl) {
          errors.push({
            field: 'footer.unsubscribeUrl',
            message:
              'Marketing templates must include an unsubscribe URL in the footer',
            code: 'MARKETING_NO_UNSUBSCRIBE',
          });
        }
        if (!template.footer?.unsubscribeText) {
          warnings.push(
            'Marketing templates should include unsubscribe text for accessibility'
          );
        }
        if (!template.header?.preheader) {
          warnings.push(
            'Marketing templates should include a preheader for better open rates'
          );
        }
        break;

      case TemplateCategory.TRANSACTIONAL:
        if (template.footer?.unsubscribeUrl) {
          warnings.push(
            'Transactional templates typically should not include an unsubscribe link'
          );
        }
        break;

      case TemplateCategory.ALERT:
        if (!template.body?.content?.includes('{{')) {
          warnings.push(
            'Alert templates typically include dynamic variables for context'
          );
        }
        break;
    }
  }

  /**
   * Validate call-to-action URL format when present.
   */
  private validateCallToAction(
    template: EmailTemplate,
    errors: ValidationError[]
  ): void {
    const cta = template.body?.callToAction;
    if (!cta) return;

    if (!cta.text || cta.text.trim().length === 0) {
      errors.push({
        field: 'body.callToAction.text',
        message: 'Call-to-action text is required when CTA is defined',
        code: 'MISSING_CTA_TEXT',
      });
    }

    if (!cta.url || cta.url.trim().length === 0) {
      errors.push({
        field: 'body.callToAction.url',
        message: 'Call-to-action URL is required when CTA is defined',
        code: 'MISSING_CTA_URL',
      });
    } else if (
      !cta.url.startsWith('https://') &&
      !cta.url.includes('{{')
    ) {
      errors.push({
        field: 'body.callToAction.url',
        message: 'Call-to-action URL must use HTTPS (or be a variable placeholder)',
        code: 'CTA_NOT_HTTPS',
      });
    }
  }

  /**
   * Extract all {{variable}} references from every text field in the template.
   */
  private extractVariables(template: EmailTemplate): Set<string> {
    const vars = new Set<string>();
    const fields = [
      template.subject,
      template.header?.preheader,
      template.body?.greeting,
      template.body?.content,
      template.body?.callToAction?.text,
      template.body?.callToAction?.url,
      template.footer?.unsubscribeUrl,
      template.footer?.unsubscribeText,
    ];

    for (const field of fields) {
      if (!field) continue;
      let match: RegExpExecArray | null;
      const pattern = new RegExp(VARIABLE_PATTERN.source, 'g');
      while ((match = pattern.exec(field)) !== null) {
        vars.add(match[1]);
      }
    }

    return vars;
  }
}
