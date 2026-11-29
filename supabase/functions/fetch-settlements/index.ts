// @ts-ignore - Deno runtime imports
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
// @ts-ignore - Deno runtime imports
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

// Deno runtime type declaration for VS Code
declare const Deno: any;

const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
    // Handle CORS preflight
    if (req.method === 'OPTIONS') {
        return new Response('ok', { headers: corsHeaders });
    }

    try {
        // Initialize Supabase client
        const supabaseClient = createClient(
            Deno.env.get('SUPABASE_URL') ?? '',
            Deno.env.get('SUPABASE_ANON_KEY') ?? '',
            {
                global: {
                    headers: { Authorization: req.headers.get('Authorization')! },
                },
            }
        );

        // Verify user is authenticated and is admin
        const {
            data: { user },
        } = await supabaseClient.auth.getUser();

        if (!user) {
            return new Response(
                JSON.stringify({ error: 'Unauthorized' }),
                { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
            );
        }

        // Check if user is admin
        const { data: adminUser } = await supabaseClient
            .from('admin_users')
            .select('id')
            .eq('user_id', user.id)
            .single();

        if (!adminUser) {
            return new Response(
                JSON.stringify({ error: 'Admin access required' }),
                { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
            );
        }

        // Parse request body
        const { year, month, day, page = 1, limit = 10, startDate, endDate }: any = await req.json();

        let dateLabel: string;
        let razorpayUrl: string;
        let useCombinedRecon = false;

        // Get Razorpay credentials
        const razorpayKeyId = Deno.env.get('RAZORPAY_KEY_ID');
        const razorpayKeySecret = Deno.env.get('RAZORPAY_KEY_SECRET');

        if (!razorpayKeyId || !razorpayKeySecret) {
            return new Response(
                JSON.stringify({ error: 'Razorpay credentials not configured' }),
                { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
            );
        }

        if (startDate && endDate) {
            // Custom Range -> Use Settlements API
            const start = new Date(startDate);
            const end = new Date(endDate);
            end.setHours(23, 59, 59, 999);
            const from = Math.floor(start.getTime() / 1000);
            const to = Math.floor(end.getTime() / 1000);
            dateLabel = `${startDate} to ${endDate}`;
            razorpayUrl = `https://api.razorpay.com/v1/settlements?from=${from}&to=${to}&count=100`;
        } else if (year && month && !day) {
            // Whole Month -> Use Settlements API
            const start = new Date(year, month - 1, 1, 0, 0, 0);
            const end = new Date(year, month, 0, 23, 59, 59);
            const from = Math.floor(start.getTime() / 1000);
            const to = Math.floor(end.getTime() / 1000);
            dateLabel = `${year}-${String(month).padStart(2, '0')}`;
            razorpayUrl = `https://api.razorpay.com/v1/settlements?from=${from}&to=${to}&count=100`;
        } else if (year && month && day) {
            // Specific Day -> Use Combined Recon API (Best for daily reconciliation)
            // But we can also use Settlements API for consistency if we want.
            // Let's stick to combined if it was working better for single day?
            // Actually, combined API needs day.
            dateLabel = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
            razorpayUrl = `https://api.razorpay.com/v1/settlements/recon/combined?year=${year}&month=${month}&day=${day}`;
            useCombinedRecon = true;
        } else {
            return new Response(
                JSON.stringify({ error: 'Year, month, and day are required' }),
                { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
            );
        }

        console.log(`[SETTLEMENTS] Fetching for ${dateLabel}`);

        // Create basic auth header
        const authHeader = 'Basic ' + btoa(`${razorpayKeyId}:${razorpayKeySecret}`);

        // Fetch from Razorpay API
        const razorpayResponse = await fetch(razorpayUrl, {
            method: 'GET',
            headers: {
                'Authorization': authHeader,
                'Content-Type': 'application/json',
            },
        });

        if (!razorpayResponse.ok) {
            const errorText = await razorpayResponse.text();
            console.error('Razorpay API error:', errorText);
            return new Response(
                JSON.stringify({
                    error: 'Failed to fetch from Razorpay',
                    details: errorText
                }),
                { status: razorpayResponse.status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
            );
        }

        // Check if response has content before parsing JSON
        const responseText = await razorpayResponse.text();
        if (!responseText || responseText.trim() === '') {
            console.log('Empty response from Razorpay - no settlements for this date');
            return new Response(
                JSON.stringify({
                    success: true,
                    settlements: [],
                    total_count: 0,
                    page,
                    limit,
                    date: dateLabel,
                }),
                { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
            );
        }

        const razorpayData = JSON.parse(responseText);
        const settlements = razorpayData.items || [];

        console.log(`Found ${settlements.length} items from Razorpay`);

        // Format and paginate directly from Razorpay data
        const startIndex = (page - 1) * limit;
        const paginatedSettlements = settlements.slice(startIndex, startIndex + limit);

        const formattedSettlements = paginatedSettlements.map((s: any, i: number) => {
            const uniqueId = s.id || s.payment_id || `SETT-${Date.now()}-${i}`;
            return {
                id: uniqueId,
                settlement_id: s.settlement_id || s.id || uniqueId,
                recon_date: dateLabel, // Simplified date for now
                credit: s.credit || s.amount || 0,
                debit: s.debit || s.debit_amount || 0,
                fees: s.fee || s.fees || s.gateway_fee || 0,
                tax: s.tax || s.tax_amount || s.gst || 0,
                utr: s.utr || s.utr_number || s.settlement_utr || s.reference_number || null,
                status: s.type || s.status || (s.settled ? 'settled' : 'pending'),
                fetched_at: new Date().toISOString(),
            };
        });

        return new Response(
            JSON.stringify({
                success: true,
                settlements: formattedSettlements,
                total_count: settlements.length,
                page,
                limit,
                date: dateLabel,
            }),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );

    } catch (error) {
        console.error('[SETTLEMENTS] Error:', error instanceof Error ? error.name : 'unknown');
        return new Response(
            JSON.stringify({ error: 'Internal server error' }),
            { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
    }
});
