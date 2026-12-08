// Upload controller — admin-only image ingestion to Cloudinary.
import { uploadService } from '../services/upload.service.js';

export const uploadController = {
  /** POST /api/uploads — multipart field "image" (auth) */
  async upload(req, res, next) {
    try {
      if (!req.file) {
        return res.status(400).json({ ok: false, error: 'No image file received (field "image").' });
      }
      const result = await uploadService.uploadImage(req.file.buffer, req.file.originalname);
      res.status(201).json({ ok: true, data: result });
    } catch (err) {
      next(err);
    }
  },
};
