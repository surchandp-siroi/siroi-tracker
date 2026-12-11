// @ts-nocheck
import { serve } from "https://deno.land/std@0.177.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.1";
import { JWT } from "https://esm.sh/google-auth-library@9.14.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const quirkyMessages = [
  "Hey {branchName}, the tumbleweeds are blowing through your projections. Care to fill them in? 🌵",
  "Did {branchName} forget the way to the projection board? We're waiting! ⏳",
  "Knock knock, {branchName}. It's 11 AM and your projections are still asleep 😴",
  "Is {branchName} playing hide and seek with today's numbers? 🫣",
  "Breaking news: {branchName}’s projections are missing in action! 🚨",
  "Hola {branchName}! Your projections are feeling a little left out today. 🥺",
  "A wild missing projection appeared at {branchName}! Gotta catch 'em all! 🕵️",
];

// Official Admin WhatsApp recipients for the 11:01 AM IST daily missed-projection alert
const ADMIN_WHATSAPP_RECIPIENTS = [
  { name: "Sharju Thoudam", email: "sharjuthoudam@siroiforex.com", phone: "+918974053214" },
  { name: "Surchand Singh (Primary)", email: "surchanddsingh@siroiforex.com", phone: "+918118925964" },
  { name: "Surchand Singh (Secondary)", email: "surchanddsingh@siroiforex.com", phone: "+918974053213" },
];

// Official Branch -> Branch Head / State Head mapping
const BRANCHES = [
  { id: "b1", name: "Guwahati", branchHead: "Aroop Sharma", manager_email: "mis.ghy@siroiforex.com" },
  { id: "b2", name: "Manipur", branchHead: "Ajay Waikhom", manager_email: "mis.manipur@siroiforex.com" },
  { id: "b3", name: "Itanagar", branchHead: "Nobin Nani", manager_email: "mis.itanagar@siroiforex.com" },
  { id: "b4", name: "Nagaland & Mizoram", branchHead: "Ramesh Singh", manager_email: "mis.mizonaga@siroiforex.com" },
];

async function sendWhatsAppAndSmsAlert(
  phone: string,
  waBodyText: string,
  smsBodyText: string,
  templateParams?: string[],
) {
  const cleanDigits = phone.replace(/\D/g, "");
  const e164 = cleanDigits.startsWith("91") ? `+${cleanDigits}` : `+91${cleanDigits}`;
  const waDigits = e164.replace(/\D/g, "");

  // 1. Meta WhatsApp Cloud API (exact same Business Phone ID & token resolution as textbee-sms login OTPs)
  let metaToken = Deno.env.get("WHATSAPP_CLOUD_API_TOKEN") || "";
  let metaPhoneId = Deno.env.get("WHATSAPP_PHONE_NUMBER_ID") || "1334176636447319";
  if (metaPhoneId && (metaPhoneId.startsWith("EAA") || metaPhoneId.length > 30)) {
    metaToken = metaPhoneId;
    metaPhoneId = "1334176636447319";
  }

  const waPromise = (async () => {
    if (metaToken && metaPhoneId) {
      // Step A: Try official Meta Utility Template first (delivers 24/7 outside 24h window once approved)
      if (templateParams && templateParams.length === 4) {
        try {
          const tplRes = await fetch(`https://graph.facebook.com/v22.0/${metaPhoneId}/messages`, {
            method: "POST",
            headers: {
              Authorization: `Bearer ${metaToken}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              messaging_product: "whatsapp",
              recipient_type: "individual",
              to: waDigits,
              type: "template",
              template: {
                name: "siroi_daily_projection_alert",
                language: { code: "en_US" },
                components: [
                  {
                    type: "body",
                    parameters: templateParams.map((text) => ({ type: "text", text })),
                  },
                ],
              },
            }),
          });
          if (tplRes.ok) {
            return { provider: "meta_template:siroi_daily_projection_alert", ok: true, status: tplRes.status };
          }
        } catch {
          // Fall back to direct session text
        }
      }

      const res = await fetch(`https://graph.facebook.com/v22.0/${metaPhoneId}/messages`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${metaToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          recipient_type: "individual",
          to: waDigits,
          type: "text",
          text: { body: waBodyText },
        }),
      });
      return { provider: "meta_whatsapp", ok: res.ok, status: res.status };
    }

    const twilioSid = Deno.env.get("TWILIO_ACCOUNT_SID");
    const twilioToken = Deno.env.get("TWILIO_AUTH_TOKEN");
    const twilioSender = Deno.env.get("TWILIO_SENDER_NUMBER");

    if (twilioSid && twilioToken && twilioSender) {
      const twilioUrl = `https://api.twilio.com/2010-04-01/Accounts/${twilioSid}/Messages.json`;
      const params = new URLSearchParams();
      params.append("To", `whatsapp:${e164}`);
      params.append("From", `whatsapp:${twilioSender}`);
      params.append("Body", waBodyText);
      const res = await fetch(twilioUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          Authorization: "Basic " + btoa(`${twilioSid}:${twilioToken}`),
        },
        body: params.toString(),
      });
      return { provider: "twilio_whatsapp", ok: res.ok, status: res.status };
    }

    return { provider: "unconfigured", ok: false, status: 0 };
  })();

  // 2. Android SMS Gateway (+918822337819 — exact same sender used for login SMS OTPs)
  const smsPromise = (async () => {
    try {
      const username = Deno.env.get("SMS_GATEWAY_USERNAME") || "SKX1FL";
      const password = Deno.env.get("SMS_GATEWAY_PASSWORD") || "ldqteztgfwtdtf";
      const basicAuth = btoa(`${username}:${password}`);
      const res = await fetch("https://api.sms-gate.app/3rdparty/v1/message", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Basic ${basicAuth}`,
        },
        body: JSON.stringify({
          message: smsBodyText,
          phoneNumbers: [e164],
        }),
      });
      return { provider: "otp_sms_gateway", ok: res.ok, status: res.status };
    } catch {
      return { provider: "otp_sms_gateway", ok: false, status: 0 };
    }
  })();

  const [whatsapp, sms] = await Promise.all([waPromise, smsPromise]);
  return { whatsapp, sms, ok: whatsapp.ok || sms.ok };
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const FIREBASE_SERVICE_ACCOUNT_BASE64 = Deno.env.get("FIREBASE_SERVICE_ACCOUNT_BASE64");

    if (!supabaseUrl || !supabaseServiceKey) {
      throw new Error("Missing Supabase environment variables.");
    }

    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Compute current IST date
    const d = new Date();
    d.setUTCHours(d.getUTCHours() + 5);
    d.setUTCMinutes(d.getUTCMinutes() + 30);

    const indianHolidays = ["01-26", "08-15", "10-02", "12-25", "01-01", "05-01"];
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    const isHoliday = indianHolidays.includes(`${month}-${day}`);

    const reqBody = await req.json().catch(() => ({}));
    if (!reqBody.forceRun && (d.getDay() === 0 || isHoliday)) {
      return new Response(
        JSON.stringify({ success: true, message: "Sunday or Holiday. No missing projection notifications sent." }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const dateStr = reqBody.testDate ? reqBody.testDate : d.toISOString().split("T")[0];

    // 1. Check which branches have lodged a valid (> ₹0 or Holiday) projection before 11:00 AM
    const { data: entries, error: entriesError } = await supabase
      .from("entries")
      .select("branchId, totalAmount, items")
      .eq("entryDate", dateStr)
      .eq("recordType", "projection");

    if (entriesError) throw entriesError;

    const validProjections = (entries || []).filter((e) => {
      if ((Number(e.totalAmount) || 0) > 0) return true;
      const reason = (e.items || []).find((it: any) => it?.reason)?.reason;
      return reason === "Holiday";
    });
    const branchesWithEntries = new Set(validProjections.map((e) => e.branchId));
    const missingBranches = BRANCHES.filter((b) => !branchesWithEntries.has(b.id));

    if (missingBranches.length === 0) {
      return new Response(
        JSON.stringify({ success: true, message: "All branches have lodged their projections before 11:00 AM." }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // 2. Send 11:01 AM IST WhatsApp + SMS Alert to BOTH Sharju and Surchand naming each Branch & Branch Head
    const missingLines = missingBranches
      .map((b) => `• *${b.name}* — Branch Head: *${b.branchHead}*`)
      .join("\n");
    const smsMissingLines = missingBranches
      .map((b) => `${b.name} (${b.branchHead})`)
      .join(", ");

    const whatsappAlertText = `⚠️ *Siroi Missed Projection Alert (11:01 AM IST)*\n*Date:* ${dateStr}\n\nThe following branch(es) missed today's 11:00 AM projection cutoff:\n${missingLines}\n\nPlease follow up with the respective Branch Head(s).`;
    const smsAlertText = `Siroi 11:01 AM Missed Projection (${dateStr}): ${smsMissingLines}. Please follow up with Branch Head(s).`;
    const tplParams = [
      dateStr,
      smsMissingLines.slice(0, 200),
      "11:01 AM Auto-Alert",
      "Missed today's 11:00 AM projection cutoff. Please follow up with the respective Branch Head(s).",
    ];

    const whatsappResults = await Promise.allSettled(
      ADMIN_WHATSAPP_RECIPIENTS.map(async (admin) => ({
        recipient: admin.name,
        ...(await sendWhatsAppAndSmsAlert(admin.phone, whatsappAlertText, smsAlertText, tplParams)),
      })),
    );

    // 3. Also send FCM Push Notifications if Firebase is configured
    let pushCount = 0;
    if (FIREBASE_SERVICE_ACCOUNT_BASE64) {
      const branchManagerEmails = missingBranches.map((b) => b.manager_email).filter(Boolean);
      const adminEmails = ["tomas@siroiforex.com", "surchanddsingh@siroiforex.com", "sharjuthoudam@siroiforex.com"];
      const allEmails = [...new Set([...branchManagerEmails, ...adminEmails])];

      const { data: users } = await supabase.from("users").select("id, email").in("email", allEmails);
      const targetUserIds = (users || []).map((u) => u.id);

      const { data: tokensData } = targetUserIds.length
        ? await supabase.from("user_push_tokens").select("token, user_id, email").in("user_id", targetUserIds)
        : { data: [] };

      if (tokensData && tokensData.length > 0) {
        const serviceAccount = JSON.parse(atob(FIREBASE_SERVICE_ACCOUNT_BASE64));
        const client = new JWT({
          email: serviceAccount.client_email,
          key: serviceAccount.private_key,
          scopes: ["https://www.googleapis.com/auth/firebase.messaging"],
        });
        const accessToken = await client.getAccessToken();
        const fcmUrl = `https://fcm.googleapis.com/v1/projects/${serviceAccount.project_id}/messages:send`;

        const pushTasks: Promise<Response>[] = [];
        const adminTokens = tokensData.filter((t) => adminEmails.includes(t.email));
        const adminSummary = `11:01 AM Alert — Missed Projections: ${missingBranches
          .map((b) => `${b.name} (${b.branchHead})`)
          .join(", ")}.`;

        adminTokens.forEach((t) => {
          pushTasks.push(
            fetch(fcmUrl, {
              method: "POST",
              headers: { Authorization: `Bearer ${accessToken?.token}`, "Content-Type": "application/json" },
              body: JSON.stringify({
                message: {
                  token: t.token,
                  notification: { title: "Missing Projections (11:01 AM) ⚠️", body: adminSummary },
                  data: { action: "missing_projection_admin" },
                },
              }),
            }),
          );
        });

        missingBranches.forEach((branch) => {
          const user = (users || []).find((u) => u.email === branch.manager_email);
          if (!user) return;
          const managerTokens = tokensData.filter((t) => t.user_id === user.id);
          const randomMsg = quirkyMessages[Math.floor(Math.random() * quirkyMessages.length)].replace(
            "{branchName}",
            branch.name,
          );
          managerTokens.forEach((t) => {
            pushTasks.push(
              fetch(fcmUrl, {
                method: "POST",
                headers: { Authorization: `Bearer ${accessToken?.token}`, "Content-Type": "application/json" },
                body: JSON.stringify({
                  message: {
                    token: t.token,
                    notification: { title: "Missing Projection Alert 📋", body: randomMsg },
                    data: { action: "missing_projection_manager", branchId: branch.id },
                  },
                }),
              }),
            );
          });
        });

        await Promise.allSettled(pushTasks);
        pushCount = pushTasks.length;
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        date: dateStr,
        missingBranches: missingBranches.map((b) => ({ branch: b.name, branchHead: b.branchHead })),
        whatsappResults,
        pushSent: pushCount,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (err) {
    console.error("cron-missing-projections error:", err);
    return new Response(JSON.stringify({ error: err instanceof Error ? err.message : String(err) }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
