// Health check — no auth required
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// API routes
app.use('/api/auth', authLimiter, require('./routes/auth'));
app.use('/api', apiLimiter, require('./routes/auth')); // placeholder, will add more routes here
