const jwt = require('jsonwebtoken');
const bcrypt = require('bcrypt');
const Customer = require('../models/Customer');

// Never send the password hash back.
const publicCustomer = (c) => ({ id: c._id, name: c.name, email: c.email, phone: c.phone, role: c.role });

// Express 5 forwards errors from async handlers to the global error handler.
exports.register = async (req, res) => {
  const { name, email, password, phone } = req.body;
  // role is NOT read from the body: a client can never register as agent/admin.
  const customer = await Customer.create({ name, email, password, phone, role: 'customer' });
  res.status(201).json({ success: true, customer: publicCustomer(customer) });
};

exports.login = async (req, res) => {
  const { email, password } = req.body;
  if (typeof email !== 'string' || typeof password !== 'string') {
    return res.status(400).json({ success: false, message: 'Email and password are required' });
  }
  const customer = await Customer.findOne({ email: email.toLowerCase().trim() }).select('+password');
  const ok = customer && (await bcrypt.compare(password, customer.password));
  if (!ok) return res.status(401).json({ success: false, message: 'Invalid email or password' });

  const token = jwt.sign({ id: customer._id, role: customer.role }, process.env.JWT_SECRET, { expiresIn: '1h' });
  res.json({ success: true, token, customer: publicCustomer(customer) });
};
