const express = require('express')
const { cancel, create, list, reschedule } = require('../controllers/appointment.controller')
const { requireAuth } = require('../middleware/auth.middleware')

const router = express.Router()

router.use(requireAuth)
router.get('/', list)
router.post('/', create)
router.patch('/:appointmentId/cancel', cancel)
router.patch('/:appointmentId/reschedule', reschedule)

module.exports = router
