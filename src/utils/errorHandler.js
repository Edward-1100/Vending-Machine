function errorHandler(err, req, res, next) {
  const status = err.status || 500;
  const body = {
    error:   err.outcome || 'error',
    message: err.message || 'An unexpected error occurred.',
  };

  if (process.env.NODE_ENV !== 'test') {
    console.error(`[ERROR] ${req.method} ${req.path} - ${status}: ${err.message}`);
  }

  res.status(status).json(body);
}

module.exports = {errorHandler};
