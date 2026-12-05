CREATE TABLE IF NOT EXISTS users (
	id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
	email TEXT NOT NULL UNIQUE,
	password_hash TEXT NOT NULL,
	role TEXT NOT NULL CHECK (role IN ('patient', 'provider', 'admin', 'staff')),
	status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended')),
	created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
	updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS patients (
	user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
	first_name TEXT NOT NULL,
	last_name TEXT NOT NULL,
	phone TEXT,
	date_of_birth DATE,
	created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS providers (
	user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
	display_name TEXT NOT NULL,
	specialty TEXT NOT NULL,
	location TEXT NOT NULL,
	bio TEXT NOT NULL DEFAULT '',
	status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
	created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS provider_availability (
	id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
	provider_id UUID NOT NULL REFERENCES providers(user_id) ON DELETE CASCADE,
	starts_at TIMESTAMPTZ NOT NULL,
	ends_at TIMESTAMPTZ NOT NULL,
	slot_minutes SMALLINT NOT NULL CHECK (slot_minutes BETWEEN 10 AND 120),
	created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
	CHECK (ends_at > starts_at)
);

CREATE TABLE IF NOT EXISTS appointments (
	id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
	reference TEXT NOT NULL UNIQUE,
	patient_id UUID NOT NULL REFERENCES patients(user_id),
	provider_id UUID NOT NULL REFERENCES providers(user_id),
	availability_id UUID NOT NULL REFERENCES provider_availability(id),
	starts_at TIMESTAMPTZ NOT NULL,
	ends_at TIMESTAMPTZ NOT NULL,
	appointment_type TEXT NOT NULL,
	notes TEXT,
	status TEXT NOT NULL DEFAULT 'confirmed'
		CHECK (status IN ('pending', 'confirmed', 'cancelled', 'completed', 'no_show')),
	created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
	updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
	CHECK (ends_at > starts_at)
);

CREATE INDEX IF NOT EXISTS appointments_patient_start_idx ON appointments(patient_id, starts_at);
CREATE INDEX IF NOT EXISTS appointments_provider_start_idx ON appointments(provider_id, starts_at);
CREATE INDEX IF NOT EXISTS availability_provider_start_idx ON provider_availability(provider_id, starts_at);

CREATE TABLE IF NOT EXISTS audit_logs (
	id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
	actor_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
	action TEXT NOT NULL,
	resource_type TEXT NOT NULL,
	resource_id UUID,
	created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
