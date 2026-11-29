const jwt = require('jsonwebtoken');

function verifyToken(req, res, next) {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;

  if (!token) {
    return res.status(401).json({ success: false, error: 'Authorization token required (Bearer <token>).' });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = {
      id: decoded.id || decoded.userId || decoded._id || 'user_unknown',
      email: decoded.email || 'customer@arpiares.in',
      name: decoded.name || 'ARPIARES Customer'
    };
    next();
  } catch (err) {
    return res.status(401).json({ success: false, error: 'Invalid or expired JWT token.' });
  }
}

function optionalAuth(req, res, next) {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
  if (token) {
    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      req.user = {
        id: decoded.id || decoded.userId || decoded._id,
        email: decoded.email || 'customer@arpiares.in',
        name: decoded.name || 'ARPIARES Customer'
      };
    } catch (_) {
      // Proceed as guest if token invalid on optional route
    }
  }
  next();
}

module.exports = { verifyToken, optionalAuth };
