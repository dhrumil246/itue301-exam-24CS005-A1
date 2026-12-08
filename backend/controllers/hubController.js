const Hub = require('../models/Hub');
const cache = require('../config/cache');

const KEY = 'hubs:all';

exports.listHubs = async (req, res) => {
  const cached = cache.get(KEY);
  if (cached) {
    res.set('X-Cache', 'HIT');
    return res.json({ success: true, hubs: cached });
  }
  const hubs = await Hub.find().sort({ city: 1 }).lean();
  cache.set(KEY, hubs); // default TTL 60s from config/cache.js
  res.set('X-Cache', 'MISS');
  res.json({ success: true, hubs });
};

exports.toggleHub = async (req, res) => {
  const hub = await Hub.findById(req.params.id);
  if (!hub) return res.status(404).json({ success: false, message: 'Hub not found' });
  hub.isOperational = !hub.isOperational;
  await hub.save();
  cache.del(KEY); // next GET /hubs is a MISS and shows the updated hub
  res.json({ success: true, hub });
};
