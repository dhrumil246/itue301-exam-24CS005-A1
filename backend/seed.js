// Run once: npm run seed. Safe to re-run (skips what already exists).
require('dotenv').config();
const mongoose = require('mongoose');
const Hub = require('./models/Hub');
const Customer = require('./models/Customer');

const hubs = [
  { name: 'Ahmedabad Central Hub', city: 'Ahmedabad', pincode: '380001', isOperational: true },
  { name: 'Surat Sorting Hub', city: 'Surat', pincode: '395003', isOperational: true },
  { name: 'Vadodara East Hub', city: 'Vadodara', pincode: '390019', isOperational: false },
];

(async () => {
  await mongoose.connect(process.env.MONGO_URI);

  for (const h of hubs) {
    await Hub.updateOne({ name: h.name }, { $setOnInsert: h }, { upsert: true });
  }

  // The agent can only be created here (or in Compass): /auth/register always makes a customer.
  const email = process.env.SEED_AGENT_EMAIL;
  const password = process.env.SEED_AGENT_PASSWORD;
  if (email && password && !(await Customer.exists({ email }))) {
    await Customer.create({ name: 'Demo Agent', email, password, phone: '9000000000', role: 'agent' });
    console.log(`Agent created: ${email}`);
  }

  console.log(`Hubs in DB: ${await Hub.countDocuments()}`);
  await mongoose.disconnect();
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
