const SERVICE_TYPES = ['standard', 'express'];

// Cheap request checks before any database call.
module.exports = function validateParcel(req, res, next) {
  const { destinationCity, weightKg, serviceType } = req.body;
  const errors = [];

  if (typeof destinationCity !== 'string' || !destinationCity.trim()) {
    errors.push('destinationCity is required');
  }
  if (typeof weightKg !== 'number' || !Number.isFinite(weightKg)) {
    errors.push('weightKg must be a number');
  }
  if (!SERVICE_TYPES.includes(serviceType)) {
    errors.push('serviceType must be standard or express');
  }

  if (errors.length) {
    return res.status(400).json({ success: false, message: errors.join(', '), errors });
  }
  next();
};
