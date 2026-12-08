// Logs: [METHOD] [PATH] [STATUS] [RESPONSE-TIME ms]. 'finish' fires after the final status code is set.
module.exports = function requestLogger(req, res, next) {
  const start = process.hrtime.bigint();
  res.on('finish', () => {
    const ms = Number(process.hrtime.bigint() - start) / 1e6;
    console.log(`[${req.method}] [${req.originalUrl}] [${res.statusCode}] [${ms.toFixed(1)} ms]`);
  });
  next();
};
