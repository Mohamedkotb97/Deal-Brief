CREATE TABLE deals (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    raw_text TEXT NOT NULL,
    extracted_data JSONB,
    status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending',
    'processing',
    'completed',
    'failed')),
    last_error TEXT,
    content_hash VARCHAR(64) UNIQUE NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);