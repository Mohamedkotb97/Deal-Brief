Deno.serve(async (req) => {
    const corsHeaders = {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
        'Access-Control-Allow-Methods': 'POST, GET, OPTIONS, PUT, DELETE, PATCH',
        'Access-Control-Max-Age': '86400',
    };

    if (req.method === 'OPTIONS') {
        return new Response(null, { status: 200, headers: corsHeaders });
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const openaiKey = Deno.env.get('OPENAI_API_KEY')!;

    const url = new URL(req.url);
    const pathParts = url.pathname.split('/').filter(Boolean);
    const dealId = pathParts.length > 1 ? pathParts[pathParts.length - 1] : null;

    try {
        // GET /deals - list deals
        if (req.method === 'GET' && !dealId) {
            const response = await fetch(
                `${supabaseUrl}/rest/v1/deals?select=*&order=created_at.desc&limit=10`,
                {
                    headers: {
                        'Authorization': `Bearer ${serviceRoleKey}`,
                        'apikey': serviceRoleKey,
                    },
                }
            );
            const deals = await response.json();
            return new Response(JSON.stringify({ data: deals }), {
                headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            });
        }

        // GET /deals/:id - get single deal
        if (req.method === 'GET' && dealId) {
            const response = await fetch(
                `${supabaseUrl}/rest/v1/deals?id=eq.${dealId}&select=*`,
                {
                    headers: {
                        'Authorization': `Bearer ${serviceRoleKey}`,
                        'apikey': serviceRoleKey,
                    },
                }
            );
            const deals = await response.json();
            if (!deals || deals.length === 0) {
                return new Response(JSON.stringify({ error: 'Deal not found' }), {
                    status: 404,
                    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
                });
            }
            return new Response(JSON.stringify({ data: deals[0] }), {
                headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            });
        }

        // POST /deals - create deal
        if (req.method === 'POST') {
            const { raw_text } = await req.json();

            if (!raw_text || typeof raw_text !== 'string') {
                return new Response(JSON.stringify({ error: 'raw_text is required' }), {
                    status: 400,
                    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
                });
            }

            // Check size limit (50KB)
            const textSize = new TextEncoder().encode(raw_text).length;
            if (textSize > 50 * 1024) {
                return new Response(JSON.stringify({ error: 'Input exceeds 50KB limit' }), {
                    status: 400,
                    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
                });
            }

            // Generate SHA256 hash
            const encoder = new TextEncoder();
            const data = encoder.encode(raw_text);
            const hashBuffer = await crypto.subtle.digest('SHA-256', data);
            const hashArray = Array.from(new Uint8Array(hashBuffer));
            const contentHash = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');

            // Check for duplicate
            const dupeCheck = await fetch(
                `${supabaseUrl}/rest/v1/deals?content_hash=eq.${contentHash}&select=*`,
                {
                    headers: {
                        'Authorization': `Bearer ${serviceRoleKey}`,
                        'apikey': serviceRoleKey,
                    },
                }
            );
            const existing = await dupeCheck.json();
            if (existing && existing.length > 0) {
                return new Response(JSON.stringify({ data: existing[0], duplicate: true }), {
                    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
                });
            }

            // Insert pending record
            const insertRes = await fetch(`${supabaseUrl}/rest/v1/deals`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${serviceRoleKey}`,
                    'apikey': serviceRoleKey,
                    'Content-Type': 'application/json',
                    'Prefer': 'return=representation',
                },
                body: JSON.stringify({
                    raw_text,
                    content_hash: contentHash,
                    status: 'processing',
                }),
            });
            const [newDeal] = await insertRes.json();

            // Call OpenAI for extraction
            const prompt = `Analyze this deal information and extract structured data. Return ONLY valid JSON with no additional text.

Deal text:
${raw_text}

Return JSON in this exact format:
{
  "brief": ["bullet 1", "bullet 2", "bullet 3", "bullet 4", "bullet 5", "bullet 6", "bullet 7", "bullet 8", "bullet 9", "bullet 10"],
  "entities": {
    "founders": ["name1", "name2"],
    "company": "company name",
    "sector": "sector name",
    "geography": "location",
    "stage": "funding stage",
    "round_size": "amount",
    "notable_metrics": ["metric1", "metric2"]
  },
  "tags": ["category_tag", "stage_tag"]
}

For tags, use: fintech/deep_tech/climate_tech for category and Seed/Series_A/Series_B for stage.`;

            let extractedData = null;
            let lastError = null;
            let retries = 2;

            while (retries >= 0 && !extractedData) {
                try {
                    const llmRes = await fetch('https://api.openai.com/v1/chat/completions', {
                        method: 'POST',
                        headers: {
                            'Authorization': `Bearer ${openaiKey}`,
                            'Content-Type': 'application/json',
                        },
                        body: JSON.stringify({
                            model: 'gpt-4o-mini',
                            messages: [{ role: 'user', content: prompt }],
                            temperature: 0.1,
                        }),
                    });

                    const llmData = await llmRes.json();
                    const content = llmData.choices?.[0]?.message?.content || '';
                    
                    // Try to parse JSON from response
                    const jsonMatch = content.match(/\{[\s\S]*\}/);
                    if (jsonMatch) {
                        extractedData = JSON.parse(jsonMatch[0]);
                        // Validate structure
                        if (!extractedData.brief || !extractedData.entities || !extractedData.tags) {
                            throw new Error('Invalid JSON structure');
                        }
                    } else {
                        throw new Error('No JSON found in response');
                    }
                } catch (e) {
                    lastError = e.message;
                    retries--;
                }
            }

            // Update deal with results
            const finalStatus = extractedData ? 'completed' : 'failed';
            const updateRes = await fetch(`${supabaseUrl}/rest/v1/deals?id=eq.${newDeal.id}`, {
                method: 'PATCH',
                headers: {
                    'Authorization': `Bearer ${serviceRoleKey}`,
                    'apikey': serviceRoleKey,
                    'Content-Type': 'application/json',
                    'Prefer': 'return=representation',
                },
                body: JSON.stringify({
                    extracted_data: extractedData,
                    status: finalStatus,
                    last_error: extractedData ? null : lastError,
                }),
            });
            const [updatedDeal] = await updateRes.json();

            return new Response(JSON.stringify({ data: updatedDeal }), {
                headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            });
        }

        return new Response(JSON.stringify({ error: 'Method not allowed' }), {
            status: 405,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });

    } catch (error) {
        return new Response(JSON.stringify({ error: error.message }), {
            status: 500,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
    }
});
