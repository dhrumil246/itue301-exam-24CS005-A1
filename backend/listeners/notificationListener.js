const parcelEvents = require('../events/parcelEvents');

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Simulated SMS: takes 2 seconds, runs in the background after the API has already replied.
parcelEvents.on('parcel-booked', async ({ trackingId, destinationCity, email }) => {
  try {
    console.log(`[NOTIFY] start ${new Date().toISOString()} ${trackingId} -> ${destinationCity} (${email})`);
    await delay(2000);
    console.log(`[NOTIFY] done  ${new Date().toISOString()} ${trackingId}`);
  } catch (err) {
    console.error('[NOTIFY] failed:', err.message); // never crash the server
  }
});
