const EventEmitter = require('events');

class ParcelEvents extends EventEmitter {}

// Single shared instance: the controller emits on it, the listener subscribes to it.
module.exports = new ParcelEvents();
