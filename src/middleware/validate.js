const { validationResult } = require('express-validator');
const { AppError } = require('./auth');

/**
 * Validate request (from express-validator middleware chain).
 * Call after the validation chain in the route.
 */
const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    const messages = errors.array().map((e) => e.msg);
    return next(new AppError(messages.join(', '), 400));
  }
  next();
};

module.exports = { validate };
