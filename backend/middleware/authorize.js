// authorize('agent') -> 403 unless req.user.role is one of the allowed roles. Use after authGuard.
module.exports = (...roles) => (req, res, next) => {
  if (!roles.includes(req.user.role)) {
    return res.status(403).json({ success: false, message: 'You are not allowed to do this' });
  }
  next();
};
