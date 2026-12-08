// Upload service — streams buffers from multer into Cloudinary.
// Background-removed towel PNGs are uploaded as-is; delivery optimized.
import cloudinary from '../config/cloudinary.js';

export const uploadService = {
  /**
   * @param {Buffer} buffer image bytes (from multer memoryStorage)
   * @param {string} originalName used to build a safe public_id
   * @returns {Promise<{url: string, publicId: string, width: number, height: number}>}
   */
  uploadImage(buffer, originalName) {
    const safeBase = (originalName || 'towel')
      .replace(/\.[^.]+$/, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'towel';

    return new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          folder: 'noctis/products',
          resource_type: 'image',
          // Deliver smart formats + auto quality; transparent PNGs keep alpha.
          unique_filename: true,
          overwrite: false,
          transformation: [{ quality: 'auto', fetch_format: 'auto' }],
        },
        (error, result) => {
          if (error) return reject(error);
          resolve({
            url: result.secure_url,
            publicId: result.public_id,
            width: result.width,
            height: result.height,
          });
        },
      );
      stream.end(buffer);
    });
  },

  /** Remove a previously uploaded asset (best-effort on product delete). */
  async destroyImage(publicId) {
    if (!publicId) return;
    try {
      await cloudinary.uploader.destroy(publicId, { resource_type: 'image' });
    } catch (err) {
      console.warn('[uploadService] Cloudinary destroy failed:', err?.message);
    }
  },
};
