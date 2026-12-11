/**
 * Vercel Serverless Function: /api/traffic
 * Connects FitCheck AI's frontend traffic & email login tracker to Supabase.
 *
 * Place this file at: api/traffic.js (right next to api/gemini.js)
 *
 * Required Vercel Environment Variables:
 *   - SUPABASE_URL               (Supabase -> Project Settings -> API -> Project URL)
 *   - SUPABASE_SERVICE_ROLE_KEY  (Supabase -> Project Settings -> API -> service_role secret)
 */

export default async function handler(req, res) {
    // Only allow POST requests from the frontend
    if (req.method !== "POST") {
        return res.status(405).json({ error: "Method not allowed" });
    }

    const supabaseUrl = process.env.SUPABASE_URL;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!supabaseUrl || !serviceKey) {
        return res.status(500).json({
            error: "Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in Vercel Environment Variables."
        });
    }

    try {
        const {
            action = "visit",
            amount = 1,
            visitorId,
            device = "Desktop",
            email = "",
            name = ""
        } = req.body || {};

        if (!visitorId) {
            return res.status(400).json({ error: "visitorId is required" });
        }

        const headers = {
            apikey: serviceKey,
            Authorization: `Bearer ${serviceKey}`,
            "Content-Type": "application/json"
        };

        // 1. Atomically record the visit, email login, try-on, pose, or refinement via Supabase RPC
        const rpcResponse = await fetch(`${supabaseUrl}/rest/v1/rpc/record_fitcheck_event`, {
            method: "POST",
            headers,
            body: JSON.stringify({
                p_visitor_id: String(visitorId),
                p_action: String(action),
                p_amount: Number(amount) || 1,
                p_device: String(device || "Desktop"),
                p_email: String(email || ""),
                p_name: String(name || "")
            })
        });

        if (!rpcResponse.ok) {
            const errText = await rpcResponse.text();
            return res.status(rpcResponse.status).json({
                error: `Supabase RPC error: ${errText}`
            });
        }

        // 2. Fetch the latest visitor & email login records for the Traffic Dashboard
        const listResponse = await fetch(
            `${supabaseUrl}/rest/v1/fitcheck_visitors?select=*&order=last_seen.desc&limit=500`,
            { headers }
        );

        if (!listResponse.ok) {
            const errText = await listResponse.text();
            return res.status(listResponse.status).json({
                error: `Supabase query error: ${errText}`
            });
        }

        const rows = await listResponse.json();

        // Map PostgreSQL snake_case columns to the camelCase format expected by index.html
        const visitors = Array.isArray(rows)
            ? rows.map((row) => ({
                  userId: row.user_id,
                  email: row.email || "",
                  name: row.name || "",
                  loginCount: row.login_count || 0,
                  lastLogin: row.last_login || "",
                  firstSeen: row.first_seen || "",
                  lastSeen: row.last_seen || "",
                  visits: row.visits || 0,
                  tryOns: row.try_ons || 0,
                  poses: row.poses || 0,
                  refines: row.refines || 0,
                  device: row.device || "Desktop"
              }))
            : [];

        return res.status(200).json({ visitors });
    } catch (error) {
        return res.status(500).json({
            error: error?.message || "Unexpected server error in /api/traffic"
        });
    }
}