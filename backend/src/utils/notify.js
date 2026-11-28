import Notification from '../models/Notification.js';

export async function notifyUser(userId, { title, message, link, type = 'status' }) {
  try {
    await Notification.create({ title, message, link, type, audience: 'user', recipient: userId });
  } catch (e) {
    console.error('[notify]', e.message);
  }
}

export async function notifyAll({ title, message, link, type = 'general', audience = 'all', createdBy }) {
  try {
    await Notification.create({ title, message, link, type, audience, createdBy });
  } catch (e) {
    console.error('[notify]', e.message);
  }
}
