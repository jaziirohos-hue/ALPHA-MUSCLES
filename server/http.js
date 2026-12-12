export class HttpError extends Error {
  constructor(status, message, details) { super(message); this.status = status; this.details = details; }
}

export function parse(schema, data) {
  const r = schema.safeParse(data);
  if (!r.success) {
    const issues = r.error.issues.map((i) => ({ field: i.path.join('.'), message: i.message }));
    throw new HttpError(400, issues[0] ? `${issues[0].field ? issues[0].field + ': ' : ''}${issues[0].message}` : 'Invalid input', issues);
  }
  return r.data;
}

// Wrap route handlers so thrown errors (sync or async) reach the error middleware.
export const h = (fn) => (req, res, next) => {
  try { const r = fn(req, res, next); if (r && typeof r.catch === 'function') r.catch(next); } catch (e) { next(e); }
};

export const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
