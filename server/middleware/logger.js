// Logs one line per request when the response finishes: METHOD URL STATUS TIME.
export const requestLogger = (req, res, next) => {
  const start = performance.now();
  res.on('finish', () => {
    console.log(`${req.method} ${req.originalUrl} ${res.statusCode} ${(performance.now() - start).toFixed(1)}ms`);
  });
  next();
};
