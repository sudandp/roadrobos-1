import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';

// Retired: this endpoint created Razorpay orders for any amount the caller sent.
// Online bookings now use `create-booking`, which prices the booking on the server.
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve((req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });
  return new Response(
    JSON.stringify({ error: 'This endpoint has been retired. Use create-booking.' }),
    { status: 410, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
  );
});
