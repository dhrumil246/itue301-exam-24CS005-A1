const Parcel = require('../models/Parcel');
const Hub = require('../models/Hub');
const Customer = require('../models/Customer');
const parcelEvents = require('../events/parcelEvents');

const FLOW = ['booked', 'in-transit', 'out-for-delivery', 'delivered'];

// 50 + 20 per kg, x1.5 for express, rounded to the nearest rupee.
const calcCharge = (weightKg, serviceType) =>
  Math.round((50 + 20 * weightKg) * (serviceType === 'express' ? 1.5 : 1));

const makeTrackingId = () => `SP${Date.now()}${Math.floor(100 + Math.random() * 900)}`;

exports.bookParcel = async (req, res) => {
  const { originHubId, destinationCity, weightKg, serviceType } = req.body;

  const hub = await Hub.findById(originHubId); // bad id -> CastError -> 400
  if (!hub || !hub.isOperational) {
    return res.status(400).json({ success: false, message: 'Origin hub does not exist or is not operational' });
  }
  const customer = await Customer.findById(req.user.id);
  if (!customer) return res.status(401).json({ success: false, message: 'Customer no longer exists' });

  // charge from the body (if any) is ignored on purpose
  const parcel = await Parcel.create({
    trackingId: makeTrackingId(),
    customerId: req.user.id,
    originHubId,
    destinationCity,
    weightKg,
    serviceType,
    charge: calcCharge(weightKg, serviceType),
  });

  // Fire and forget: the listener works in the background, the 201 does not wait for it.
  parcelEvents.emit('parcel-booked', {
    trackingId: parcel.trackingId,
    destinationCity: parcel.destinationCity,
    email: customer.email,
  });

  res.status(201).json({ success: true, parcel });
};

exports.myParcels = async (req, res) => {
  const parcels = await Parcel.find({ customerId: req.user.id })
    .sort({ createdAt: -1 })
    .populate('originHubId', 'name city');
  res.json({ success: true, parcels });
};

exports.cancelParcel = async (req, res) => {
  const parcel = await Parcel.findById(req.params.id);
  if (!parcel) return res.status(404).json({ success: false, message: 'Parcel not found' });
  if (String(parcel.customerId) !== req.user.id) {
    return res.status(403).json({ success: false, message: 'This is not your parcel' });
  }
  if (parcel.status !== 'booked') {
    return res.status(400).json({ success: false, message: 'Only booked parcels can be cancelled' });
  }
  parcel.status = 'cancelled';
  await parcel.save();
  await parcel.populate('originHubId', 'name city');
  res.json({ success: true, parcel });
};

exports.updateStatus = async (req, res) => {
  const { status } = req.body;
  const parcel = await Parcel.findById(req.params.id);
  if (!parcel) return res.status(404).json({ success: false, message: 'Parcel not found' });

  const current = FLOW.indexOf(parcel.status); // -1 for cancelled
  const next = FLOW.indexOf(status); // -1 for unknown / cancelled
  if (current === -1 || next !== current + 1) {
    return res.status(400).json({
      success: false,
      message: current === -1
        ? `A ${parcel.status} parcel cannot be moved`
        : `Invalid move: ${parcel.status} can only go to ${FLOW[current + 1] || 'nothing (already delivered)'}`,
    });
  }
  parcel.status = status;
  await parcel.save();
  res.json({ success: true, parcel });
};
