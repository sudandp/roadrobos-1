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
        const { year, month, day, startDate, endDate }: any = await req.json();

        let from: number;
        let to: number;
        let dateLabel: string;

        if (startDate && endDate) {
            // Custom range
            const start = new Date(startDate);
            const end = new Date(endDate);
            // Set end date to end of day
            end.setHours(23, 59, 59, 999);

            from = Math.floor(start.getTime() / 1000);
            to = Math.floor(end.getTime() / 1000);
            dateLabel = `${startDate} to ${endDate}`;
        } else if (year && month) {
            // Day or Month
            if (day) {
                // Specific Day
                const start = new Date(year, month - 1, day, 0, 0, 0);
                const end = new Date(year, month - 1, day, 23, 59, 59);
                from = Math.floor(start.getTime() / 1000);
                to = Math.floor(end.getTime() / 1000);
                dateLabel = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
            } else {
                // Whole Month
                const start = new Date(year, month - 1, 1, 0, 0, 0);
                // End of month
                const end = new Date(year, month, 0, 23, 59, 59);
                from = Math.floor(start.getTime() / 1000);
                to = Math.floor(end.getTime() / 1000);
                dateLabel = `${year}-${String(month).padStart(2, '0')}`;
            }
        } else {
            return new Response(
                JSON.stringify({ error: 'Invalid date parameters' }),
                { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
            );
        }

        // Get Razorpay credentials from environment
        const razorpayKeyId = Deno.env.get('RAZORPAY_KEY_ID');
        const razorpayKeySecret = Deno.env.get('RAZORPAY_KEY_SECRET');

        if (!razorpayKeyId || !razorpayKeySecret) {
            return new Response(
                JSON.stringify({ error: 'Razorpay credentials not configured' }),
                { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
            );
        }

        console.log(`[TRANSACTIONS] Fetching for ${dateLabel} (${from} to ${to})`);

        // Construct Razorpay API URL
        const razorpayUrl = `https://api.razorpay.com/v1/payments?from=${from}&to=${to}&count=100`;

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
            console.error('[TRANSACTIONS] Razorpay error:', errorText);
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
            console.log('[TRANSACTIONS] Empty response from Razorpay - no transactions for this date');
            return new Response(
                JSON.stringify({
                    success: true,
                    transactions: [],
                    total_count: 0,
                    date: dateLabel,
                }),
                { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
            );
        }

        const razorpayData = JSON.parse(responseText);
        const payments = razorpayData.items || [];

        console.log(`[TRANSACTIONS] Found ${payments.length} payments from Razorpay`);

        // Format payments for frontend
        const formattedPayments = payments.map((payment: any) => ({
            id: payment.id,
            bookingId: payment.notes?.booking_id || payment.order_id || 'N/A',
            customerName: payment.email || payment.contact || payment.notes?.customer_name || 'Guest User',
            amount: payment.amount, // Amount in paise
            status: payment.status === 'captured' ? 'Paid' :
                payment.status === 'authorized' ? 'Pending' :
                    payment.status === 'failed' ? 'Failed' : 'Pending',
            date: new Date(payment.created_at * 1000).toISOString(),
            razorpay_order_id: payment.order_id || null,
            razorpay_payment_id: payment.id,
            razorpay_signature: null, // Not available in payment object
            payment_method: payment.method || 'card',
            card_network: payment.card?.network || null,
            card_last4: payment.card?.last4 || null,
            bank: payment.bank || null,
            wallet: payment.wallet || null,
            vpa: payment.vpa || null,
            email: payment.email || null,
            contact: payment.contact || null,
            created_at: new Date(payment.created_at * 1000).toISOString(),
            updated_at: payment.updated_at ? new Date(payment.updated_at * 1000).toISOString() : null,
            fee: payment.fee || 0,
            tax: payment.tax || 0,
            error_code: payment.error_code || null,
            error_description: payment.error_description || null,
            utr: payment.acquirer_data?.rrn || payment.acquirer_data?.upi_transaction_id || null,
        }));

        return new Response(
            JSON.stringify({
                success: true,
                transactions: formattedPayments,
                total_count: formattedPayments.length,
                date: dateLabel,
            }),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );

    } catch (error) {
        console.error('[TRANSACTIONS] Function error:', error instanceof Error ? error.name : 'unknown');
        return new Response(
            JSON.stringify({ error: 'Internal server error' }),
            { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
    }
});
