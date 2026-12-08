const router = require('express').Router();
const { bookParcel, myParcels, cancelParcel, updateStatus } = require('../controllers/parcelController');
const authGuard = require('../middleware/authGuard');
const authorize = require('../middleware/authorize');
const validateParcel = require('../middleware/validateParcel');

router.post('/', authGuard, authorize('customer'), validateParcel, bookParcel);
router.get('/my', authGuard, authorize('customer'), myParcels); // must stay above any '/:id' GET
router.patch('/:id/cancel', authGuard, cancelParcel); // owner check is inside the controller
router.patch('/:id/status', authGuard, authorize('agent'), updateStatus);

module.exports = router;
