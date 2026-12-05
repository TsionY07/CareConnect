const express = require('express')
const rateLimit = require('express-rate-limit')
const { currentUser, login, logout, register, updateProfile } = require('../controllers/auth.controller')
const { requireAuth } = require('../middleware/auth.middleware')

const router = express.Router()
const authAttemptLimit = rateLimit({
	windowMs: 15 * 60 * 1000,
	limit: 10,
	standardHeaders: 'draft-8',
	legacyHeaders: false,
	message: { error: 'Too many account attempts. Please try again later.' },
})

router.post('/register', authAttemptLimit, register)
router.post('/login', authAttemptLimit, login)
router.get('/me', currentUser)
router.patch('/profile', requireAuth, updateProfile)
router.post('/logout', requireAuth, logout)

module.exports = router
