export class AppError extends Error {
  constructor(status, code, message, details) {
    super(message);
    Object.assign(this, { status, code, details });
  }
}

export const ok = (c, data, status = 200) => c.json({ success: true, data }, status);

export const fail = (c, status, code, message, details) =>
  c.json({ success: false, error: { code, message, details }, requestId: c.get("requestId") }, status);
