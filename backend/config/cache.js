const NodeCache = require('node-cache');

// One shared in-memory cache. Hubs live here for 60 seconds.
// ponytail: per-process memory, replace with Redis once there is more than one instance.
module.exports = new NodeCache({ stdTTL: 60 });
