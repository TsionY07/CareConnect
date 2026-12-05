function publicUser(user) {
	return {
		id: user.id,
		email: user.email,
		role: user.role,
		profile: user.profile || null,
	}
}

module.exports = { publicUser }
