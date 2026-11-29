import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req) => {
    // Handle CORS preflight
    if (req.method === 'OPTIONS') {
        return new Response(null, { headers: corsHeaders })
    }

    try {
        const supabaseUrl = Deno.env.get('SUPABASE_URL')!
        const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!

        const supabase = createClient(supabaseUrl, supabaseServiceKey)

        const body = await req.json()
        const { name, email, phone, message } = body

        // Validate required fields
        if (!name || !email || !message) {
            return new Response(
                JSON.stringify({ success: false, error: 'Missing required fields' }),
                { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
            )
        }

        // Insert enquiry
        const { data, error } = await supabase
            .from('enquiries')
            .insert({
                id: `ENQ${Date.now()}`,
                name,
                email,
                phone: phone || null,
                message,
                status: 'New',
                created_at: new Date().toISOString()
            })
            .select()
            .single()

        if (error) {
            console.error('Error inserting enquiry:', error.code || 'unknown')
            return new Response(
                JSON.stringify({ success: false, error: 'Enquiry could not be submitted.' }),
                { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
            )
        }

        return new Response(
            JSON.stringify({ success: true, data }),
            { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        )

    } catch (error) {
        console.error('Unexpected enquiry error:', error instanceof Error ? error.name : 'unknown')
        return new Response(
            JSON.stringify({ success: false, error: 'Enquiry could not be submitted.' }),
            { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        )
    }
})
