'use strict';

const { ZodError } = require('zod');

/**
 * validate(schema, source?)
 *
 * Returns an Express middleware that parses and validates the request using a
 * Zod schema, then replaces the source object with the parsed (coerced, trimmed)
 * data so downstream handlers always receive clean values.
 *
 * @param {import('zod').ZodTypeAny} schema  - Zod schema to validate against
 * @param {'body'|'params'|'query'}  source  - Where to read input from (default: 'body')
 */
function validate(schema, source = 'body') {
  return (req, res, next) => {
    const result = schema.safeParse(req[source]);

    if (!result.success) {
      const errors = result.error.errors.map(e => ({
        field:   e.path.join('.') || source,
        message: e.message,
      }));
      return res.status(400).json({
        error:  errors[0].message,   // single top-level message for backwards compat
        errors,
      });
    }

    // Replace the source with parsed data (trimmed strings, coerced numbers, etc.)
    req[source] = result.data;
    next();
  };
}

module.exports = { validate };
