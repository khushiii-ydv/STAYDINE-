export const validateRequest = (schema, source = 'body') => (req, _res, next) => {
  const result = schema.safeParse(req[source]);
  if (!result.success) {
    return next(result.error);
  }
  req[source] = result.data;
  return next();
};

export const validateBody = (schema) => validateRequest(schema, 'body');
export const validateQuery = (schema) => validateRequest(schema, 'query');
export const validateParams = (schema) => validateRequest(schema, 'params');
