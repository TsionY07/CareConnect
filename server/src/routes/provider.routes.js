const express = require('express')
const { addAvailability, availability, list } = require('../controllers/provider.controller')
const { requireAuth, requireRole } = require('../middleware/auth.middleware')

const router = express.Router()

router.get('/', list)
router.get('/:providerId/availability', availability)
router.post('/availability', requireAuth, requireRole('provider', 'admin'), addAvailability)

module.exports = router
