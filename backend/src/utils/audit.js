import { AuditLog } from '../models/misc.js';

/** Records an important administrative action. Never throws. */
export async function audit(req, action, { entity, entityId, summary, details } = {}) {
  try {
    await AuditLog.create({
      actor: req.user?._id,
      actorName: req.user?.name,
      actorRole: req.user?.role,
      action,
      entity,
      entityId: entityId ? String(entityId) : undefined,
      summary,
      details,
      ip: req.ip,
    });
  } catch (e) {
    console.error('[audit] failed', e.message);
  }
}
