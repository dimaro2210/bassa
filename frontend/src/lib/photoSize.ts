/**
 * A smaller copy of a photo for a small space, which saves people's data.
 * Only Cloudinary can make one (see backend/config/cloudinary_storage.py);
 * any other address is returned as it is.
 */
export function photoSize(url: string, width: 400 | 800): string {
  return url.startsWith('https://res.cloudinary.com/') ? url.replace(',w_1600/', `,w_${width}/`) : url
}
