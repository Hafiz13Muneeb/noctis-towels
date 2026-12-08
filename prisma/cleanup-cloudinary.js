// Delete Cloudinary assets by public id (comma-separated in CLEANUP_IDS).
// Used to remove images created only for upload tests.
import cloudinary from '../server/config/cloudinary.js';

const ids = (process.env.CLEANUP_IDS || '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

if (!ids.length) {
  console.log('Nothing to clean.');
  process.exit(0);
}

for (const id of ids) {
  try {
    const res = await cloudinary.uploader.destroy(id, { resource_type: 'image' });
    console.log(`${id} -> ${res.result}`);
  } catch (err) {
    console.log(`${id} -> failed: ${err?.message || err}`);
  }
}
