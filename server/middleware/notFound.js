// Runs only when no route or static file matched the request.
export const notFound = (req, res) => {
  res.status(404).json({ error: `Not found: ${req.method} ${req.path}` });
};
