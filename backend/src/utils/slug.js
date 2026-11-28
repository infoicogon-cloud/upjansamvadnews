import crypto from 'node:crypto';

export function slugify(input = '') {
  return String(input)
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .trim()
    .replace(/[\s-]+/g, '-')
    .slice(0, 80)
    .replace(/^-|-$/g, '');
}

/** Builds an SEO friendly, unique slug. Hindi-only titles fall back to "news-<id>". */
export async function uniqueSlug(Model, base, excludeId) {
  let root = slugify(base);
  if (root.length < 3) root = `news-${Date.now().toString(36)}`;
  let slug = root;
  // eslint-disable-next-line no-await-in-loop
  while (await Model.exists({ slug, ...(excludeId ? { _id: { $ne: excludeId } } : {}) })) {
    slug = `${root}-${crypto.randomBytes(2).toString('hex')}`;
  }
  return slug;
}
