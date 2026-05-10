const jwt = require('jsonwebtoken');
const { JWT_SECRET, JWT_EXPIRES_IN } = require('../config');
const User = require('../models/User');

/**
 * Generic error class with statusCode
 */
class AppError extends Error {
  constructor(message, statusCode) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = true;
    Error.captureStackTrace(this, this.constructor);
  }
}

/**
 * Verify JWT and attach decoded user to req.user
 */
const authenticate = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return next(new AppError('No token provided', 401));
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, JWT_SECRET);

    // Reject refresh tokens used as access tokens
    if (decoded.type !== 'access') {
      return next(new AppError('Invalid token type', 401));
    }

    const user = await User.findById(decoded.id);
    if (!user) {
      return next(new AppError('User no longer exists', 401));
    }

    req.user = user;
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return next(new AppError('Token has expired', 401));
    }
    if (err.name === 'JsonWebTokenError') {
      return next(new AppError('Invalid token', 401));
    }
    next(err);
  }
};

/**
 * Sign a JWT (access or refresh)
 */
const signToken = (id, type = 'access') => {
  const expiresIn = type === 'refresh'
    ? require('../config').JWT_REFRESH_EXPIRES_IN
    : JWT_EXPIRES_IN;
  return jwt.sign({ id, type }, JWT_SECRET, { expiresIn });
};

/**
 * Global error handler
 */
const errorHandler = (err, req, res, next) => {
  err.statusCode = err.statusCode || 500;
  err.status = err.status || (err.statusCode < 500 ? 'fail' : 'error');

  // Mongoose validation error
  if (err.name === 'ValidationError') {
    err.statusCode = 400;
    err.status = 'fail';
  }

  // Mongoose duplicate key error (11000)
  if (err.code === 11000) {
    err.statusCode = 409;
    err.status = 'fail';
    err.message = 'Email already in use';
  }

  // Mongoose cast error (invalid ObjectId)
  if (err.name === 'CastError') {
    err.statusCode = 400;
    err.status = 'fail';
    err.message = 'Invalid ID format';
  }

  const isDev = process.env.NODE_ENV === 'development';

  res.status(err.statusCode).json({
    status: err.status,
    message: err.message,
    ...(isDev && { stack: err.stack }),
  });
};

module.exports = { authenticate, signToken, errorHandler, AppError };
