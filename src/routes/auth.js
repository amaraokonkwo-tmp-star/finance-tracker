const express = require('express');
const { body } = require('express-validator');
const { validate } = require('../middleware/validate');
const { signToken, AppError } = require('../middleware/auth');
const User = require('../models/User');
const { JWT_REFRESH_EXPIRES_IN } = require('../config');

const router = express.Router();

// =====================
// POST /api/auth/register
// =====================
router.post(
  '/register',
  [
    body('name')
      .trim()
      .notEmpty().withMessage('Name is required')
      .isLength({ max: 100 }).withMessage('Name cannot exceed 100 characters'),
    body('email')
      .trim()
      .notEmpty().withMessage('Email is required')
      .isEmail().withMessage('Please provide a valid email address')
      .normalizeEmail(),
    body('password')
      .notEmpty().withMessage('Password is required')
      .isLength({ min: 8 }).withMessage('Password must be at least 8 characters'),
  ],
  validate,
  async (req, res, next) => {
    try {
      const { name, email, password } = req.body;

      // Check for existing user
      const existing = await User.findOne({ email });
      if (existing) {
        return next(new AppError('Email already in use', 409));
      }

      const user = await User.create({ name, email, password });

      const accessToken = signToken(user._id, 'access');
      const refreshToken = signToken(user._id, 'refresh');

      // Persist refresh token (for potential revocation)
      user.refreshToken = refreshToken;
      await user.save({ validateBeforeSave: false });

      res.status(201).json({
        status: 'success',
        message: 'Account created successfully',
        data: {
          user: user.toSafeObject(),
          accessToken,
          refreshToken,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

// =====================
// POST /api/auth/login
// =====================
router.post(
  '/login',
  [
    body('email')
      .trim()
      .notEmpty().withMessage('Email is required')
      .isEmail().withMessage('Please provide a valid email address')
      .normalizeEmail(),
    body('password').notEmpty().withMessage('Password is required'),
  ],
  validate,
  async (req, res, next) => {
    try {
      const { email, password } = req.body;

      const user = await User.findOne({ email }).select('+password');
      if (!user || !(await user.comparePassword(password))) {
        return next(new AppError('Invalid email or password', 401));
      }

      const accessToken = signToken(user._id, 'access');
      const refreshToken = signToken(user._id, 'refresh');

      user.refreshToken = refreshToken;
      await user.save({ validateBeforeSave: false });

      res.json({
        status: 'success',
        message: 'Login successful',
        data: {
          user: user.toSafeObject(),
          accessToken,
          refreshToken,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

// =====================
// POST /api/auth/refresh
// =====================
router.post(
  '/refresh',
  [
    body('refreshToken')
      .notEmpty().withMessage('Refresh token is required'),
  ],
  validate,
  async (req, res, next) => {
    try {
      const { refreshToken } = req.body;

      let decoded;
      try {
        decoded = require('jsonwebtoken').verify(refreshToken, process.env.JWT_SECRET);
      } catch {
        return next(new AppError('Invalid or expired refresh token', 401));
      }

      if (decoded.type !== 'refresh') {
        return next(new AppError('Invalid token type', 401));
      }

      // Verify token is still the one we issued (stored in DB)
      const user = await User.findById(decoded.id).select('+refreshToken');
      if (!user || user.refreshToken !== refreshToken) {
        return next(new AppError('Refresh token has been revoked', 401));
      }

      const newAccessToken = signToken(user._id, 'access');
      const newRefreshToken = signToken(user._id, 'refresh');

      // Rotate: update stored refresh token
      user.refreshToken = newRefreshToken;
      await user.save({ validateBeforeSave: false });

      res.json({
        status: 'success',
        data: {
          accessToken: newAccessToken,
          refreshToken: newRefreshToken,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

// =====================
// POST /api/auth/logout
// =====================
router.post('/logout', async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      // Clear stored refresh token so the refresh token can no longer be used
      const token = authHeader.split(' ')[1];
      try {
        const decoded = require('jsonwebtoken').verify(token, process.env.JWT_SECRET);
        await User.findByIdAndUpdate(decoded.id, { refreshToken: null });
      } catch {
        // Token might be expired/invalid — logout still succeeds
      }
    }

    res.json({
      status: 'success',
      message: 'Logged out successfully',
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
