// @ts-nocheck
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const RESEND_API_KEY = Deno.env.get('RESEND_API_KEY');
const TWILIO_ACCOUNT_SID = Deno.env.get('TWILIO_ACCOUNT_SID');
const TWILIO_AUTH_TOKEN = Deno.env.get('TWILIO_AUTH_TOKEN');
const TWILIO_SENDER_NUMBER = Deno.env.get('TWILIO_SENDER_NUMBER');

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.39.3';
import { JWT } from 'npm:google-auth-library@9.6.3';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

const generateEmailHtml = (name: string, message: string, highlightedBox: string = '', boxLabel: string = '') => `
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Siroi Forex Notification</title>
</head>
<body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f8fafc; color: #0f172a;">
    <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color: #f8fafc; padding: 40px 20px;">
        <tr>
            <td align="center">
                <table width="100%" max-width="600" cellpadding="0" cellspacing="0" border="0" style="background-color: #ffffff; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06); max-width: 600px; margin: 0 auto;">
                    <!-- Header -->
                    <tr>
                        <td style="background-color: #4f46e5; padding: 32px 40px; text-align: center;">
                            <h1 style="margin: 0; color: #ffffff; font-size: 24px; font-weight: 700; letter-spacing: -0.5px;">SIROI FOREX</h1>
                            <p style="margin: 5px 0 0 0; color: #ffffff; font-size: 11px; font-weight: 600; letter-spacing: 3px; opacity: 0.9;">VENDOR PORTAL</p>
                        </td>
                    </tr>
                    <!-- Content -->
                    <tr>
                        <td style="padding: 48px 40px;">
                            <p style="margin: 0 0 24px; font-size: 16px; line-height: 24px; color: #334155;">
                                ${name ? `Dear <strong>${name}</strong>,` : 'Hello,'}
                            </p>
                            <p style="margin: 0 0 32px; font-size: 16px; line-height: 24px; color: #334155;">
                                ${message}
                            </p>
                            ${highlightedBox ? `
                            <!-- Highlight Box -->
                            <div style="background-color: #f1f5f9; border-radius: 12px; padding: 32px; text-align: center; margin-bottom: 32px; border: 1px dashed #cbd5e1;">
                                <span style="display: block; font-size: 13px; font-weight: 600; text-transform: uppercase; letter-spacing: 1.5px; color: #64748b; margin-bottom: 12px;">${boxLabel}</span>
                                <span style="display: block; font-family: monospace; font-size: 42px; font-weight: 700; color: #4f46e5; letter-spacing: 8px;">${highlightedBox}</span>
                            </div>
                            ` : ''}
                            <p style="margin: 0 0 24px; font-size: 14px; line-height: 22px; color: #64748b;">
                                If you did not request this email, you can safely ignore it. Your account remains secure.
                            </p>
                            <!-- Signature -->
                            <p style="margin: 0; font-size: 16px; line-height: 24px; color: #334155;">
                                Regards,<br>
                                <strong>Siroi Forex IT Support Team</strong>
                            </p>
                        </td>
                    </tr>
                    <!-- Footer -->
                    <tr>
                        <td style="background-color: #f8fafc; padding: 24px 40px; text-align: center; border-top: 1px solid #e2e8f0;">
                            <p style="margin: 0; font-size: 12px; line-height: 18px; color: #94a3b8;">
                                © ${new Date().getFullYear()} Siroi Forex. All rights reserved.<br>
                                This is an automated message, please do not reply.
                            </p>
                        </td>
                    </tr>
                </table>
            </td>
        </tr>
    </table>
</body>
</html>
`;

serve(async (req) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const { action, payload } = await req.json();

    if (action === 'onboarding_approved') {
      const { email, name } = payload;
      
      // Send Email via Resend
      if (RESEND_API_KEY) {
        const res = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${RESEND_API_KEY}`
          },
          body: JSON.stringify({
            from: 'Siroi Vendor Onboard <ithelp@siroiforex.com>',
            to: [email],
            subject: 'Welcome to Siroi Forex - Onboarding Approved!',
            html: generateEmailHtml(name, 'Welcome to the Siroi Forex family! Your consultant onboarding request has been successfully approved and validated.'),
          })
        });
        
        if (!res.ok) {
           console.error("Resend Error", await res.text());
        }
      }
      return new Response(JSON.stringify({ success: true, message: 'Onboarding notification sent.' }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });

    } else if (action === 'payout_settled') {
      const { email, name, phone, amount } = payload;
      
      const tasks = [];

      // Send Email via Resend
      if (RESEND_API_KEY) {
        tasks.push(
          fetch('https://api.resend.com/emails', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${RESEND_API_KEY}`
            },
            body: JSON.stringify({
              from: 'Siroi Settlement <ithelp@siroiforex.com>',
              to: [email],
              subject: 'Payout Settled',
              html: generateEmailHtml(name, 'Your recent payout has been successfully settled and disbursed to your account. Please see the details below.', `₹${amount}`, 'Settlement Amount'),
            })
          })
        );
      }

      // Send WhatsApp via Twilio
      if (TWILIO_ACCOUNT_SID && TWILIO_AUTH_TOKEN && TWILIO_SENDER_NUMBER && phone) {
        // Format phone number to E.164 if not already (assuming India for now, e.g. +91)
        const formattedPhone = phone.startsWith('+') ? phone : `+91${phone}`;
        const twilioUrl = `https://api.twilio.com/2010-04-01/Accounts/${TWILIO_ACCOUNT_SID}/Messages.json`;
        
        const params = new URLSearchParams();
        params.append('To', `whatsapp:${formattedPhone}`);
        params.append('From', `whatsapp:${TWILIO_SENDER_NUMBER}`);
        params.append('Body', `Hello ${name}, your payout of ₹${amount} has been successfully settled.`);

        tasks.push(
          fetch(twilioUrl, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/x-www-form-urlencoded',
              'Authorization': 'Basic ' + btoa(`${TWILIO_ACCOUNT_SID}:${TWILIO_AUTH_TOKEN}`)
            },
            body: params.toString()
          })
        );
      }

      await Promise.all(tasks);

      return new Response(JSON.stringify({ success: true, message: 'Payout notifications sent.' }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    } else if (action === 'projection_updated') {
      const { branchName, totalAmount, authorName } = payload;
      
      const FIREBASE_SERVICE_ACCOUNT_BASE64 = Deno.env.get('FIREBASE_SERVICE_ACCOUNT_BASE64');
      
      if (!FIREBASE_SERVICE_ACCOUNT_BASE64) {
        console.log("No FIREBASE_SERVICE_ACCOUNT_BASE64 secret found, skipping push notification.");
        return new Response(JSON.stringify({ success: false, message: 'Firebase not configured.' }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      // Format currency
      const formattedAmount = new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency: 'INR',
        maximumFractionDigits: 0
      }).format(totalAmount);

      // Get all mobile app users' tokens
      const { data: tokensData, error } = await supabase
        .from('user_push_tokens')
        .select('token, email');

      if (error || !tokensData || tokensData.length === 0) {
        console.log("No push tokens found.", error);
        return new Response(JSON.stringify({ success: true, message: 'No tokens found.' }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      // Generate Access Token
      const serviceAccountStr = atob(FIREBASE_SERVICE_ACCOUNT_BASE64);
      const serviceAccount = JSON.parse(serviceAccountStr);

      const client = new JWT({
        email: serviceAccount.client_email,
        key: serviceAccount.private_key,
        scopes: ['https://www.googleapis.com/auth/firebase.messaging'],
      });

      const accessToken = await client.getAccessToken();
      const fcmUrl = `https://fcm.googleapis.com/v1/projects/${serviceAccount.project_id}/messages:send`;

      // Send to each token
      const pushTasks = tokensData.map(t => {
        return fetch(fcmUrl, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${accessToken?.token}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            message: {
              token: t.token,
              notification: {
                title: `New Projection: ${branchName}`,
                body: `${authorName || 'An executive'} updated projections totaling ${formattedAmount}`
              },
              data: {
                action: "projection_update"
              }
            }
          })
        });
      });

      await Promise.all(pushTasks);

      return new Response(JSON.stringify({ success: true, message: 'Push notifications sent to admins.' }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    } else if (action === 'app_updated') {
      const FIREBASE_SERVICE_ACCOUNT_BASE64 = Deno.env.get('FIREBASE_SERVICE_ACCOUNT_BASE64');
      
      if (!FIREBASE_SERVICE_ACCOUNT_BASE64) {
        console.log("No FIREBASE_SERVICE_ACCOUNT_BASE64 secret found, skipping push notification.");
        return new Response(JSON.stringify({ success: false, message: 'Firebase not configured.' }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      // Get ALL tokens
      const { data: tokensData, error } = await supabase
        .from('user_push_tokens')
        .select('token');

      if (error || !tokensData || tokensData.length === 0) {
        console.log("No push tokens found.", error);
        return new Response(JSON.stringify({ success: true, message: 'No tokens found.' }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      // Generate Access Token
      const serviceAccountStr = atob(FIREBASE_SERVICE_ACCOUNT_BASE64);
      const serviceAccount = JSON.parse(serviceAccountStr);

      const client = new JWT({
        email: serviceAccount.client_email,
        key: serviceAccount.private_key,
        scopes: ['https://www.googleapis.com/auth/firebase.messaging'],
      });

      const accessToken = await client.getAccessToken();
      const fcmUrl = `https://fcm.googleapis.com/v1/projects/${serviceAccount.project_id}/messages:send`;

      // Send to each token
      const pushTasks = tokensData.map(t => {
        return fetch(fcmUrl, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${accessToken?.token}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            message: {
              token: t.token,
              notification: {
                title: `App Update Available! 🚀`,
                body: `A new version of Siroi Tracker is available. Please open the menu and tap Update App.`
              },
              data: {
                action: "app_update_available"
              }
            }
          })
        });
      });

      const responses = await Promise.all(pushTasks);
      for (const res of responses) {
        const body = await res.text();
        console.log(`FCM Response: ${res.status} ${res.statusText}`, body);
      }

      return new Response(JSON.stringify({ success: true, message: 'Push notifications sent to all users.' }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    } else if (action === 'test_quirky') {
      const { branchName } = payload || { branchName: 'Guwahati' };
      const FIREBASE_SERVICE_ACCOUNT_BASE64 = Deno.env.get('FIREBASE_SERVICE_ACCOUNT_BASE64');
      
      if (!FIREBASE_SERVICE_ACCOUNT_BASE64) {
        return new Response(JSON.stringify({ success: false, message: 'Firebase not configured.' }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      const quirkyMessages = [
        `Hey ${branchName}, the tumbleweeds are blowing through your projections. Care to fill them in? 🌵`,
        `Did ${branchName} forget the way to the projection board? We're waiting! ⏳`,
        `Knock knock, ${branchName}. It's 11 AM and your projections are still asleep 😴`,
        `Is ${branchName} playing hide and seek with today's numbers? 🫣`,
        `Breaking news: ${branchName}’s projections are missing in action! 🚨`,
        `Hola ${branchName}! Your projections are feeling a little left out today. 🥺`,
        `A wild missing projection appeared at ${branchName}! Gotta catch 'em all! 🕵️`
      ];
      
      const randomMsg = quirkyMessages[Math.floor(Math.random() * quirkyMessages.length)];

      const { data: tokensData, error } = await supabase
        .from('user_push_tokens')
        .select('token');

      if (error || !tokensData || tokensData.length === 0) {
        return new Response(JSON.stringify({ success: true, message: 'No tokens found.' }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      const serviceAccountStr = atob(FIREBASE_SERVICE_ACCOUNT_BASE64);
      const serviceAccount = JSON.parse(serviceAccountStr);

      const client = new JWT({
        email: serviceAccount.client_email,
        key: serviceAccount.private_key,
        scopes: ['https://www.googleapis.com/auth/firebase.messaging'],
      });

      const accessToken = await client.getAccessToken();
      const fcmUrl = `https://fcm.googleapis.com/v1/projects/${serviceAccount.project_id}/messages:send`;

      const pushTasks = tokensData.map(t => {
        return fetch(fcmUrl, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${accessToken?.token}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            message: {
              token: t.token,
              notification: {
                title: `Missing Projection! 📋`,
                body: randomMsg
              },
              data: {
                action: "missing_projection"
              }
            }
          })
        });
      });

      await Promise.all(pushTasks);

      return new Response(JSON.stringify({ success: true, message: 'Quirky test notification sent.', randomMsg }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    } else if (action === 'confidential_export') {
      const {
        recipientEmail,
        recipientName,
        staffName,
        accountEmail,
        branchName,
        periodLabel,
        recordCount,
        fileName,
      } = payload || {};

      if (!recipientEmail || !staffName) {
        return new Response(JSON.stringify({ error: 'Missing recipientEmail or staffName' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      const tasks: Promise<any>[] = [];
      const exportedAt = new Date().toLocaleString('en-IN', {
        timeZone: 'Asia/Kolkata',
        dateStyle: 'medium',
        timeStyle: 'short',
      });

      if (RESEND_API_KEY) {
        const detailsHtml = `
          <strong>${staffName}</strong> (${accountEmail || 'Portal User'}) has downloaded a confidential Data Entry table export.<br><br>
          <strong>Branch:</strong> ${branchName || 'N/A'}<br>
          <strong>Period:</strong> ${periodLabel || 'N/A'}<br>
          <strong>Records Exported:</strong> ${recordCount ?? 0}<br>
          <strong>Filename:</strong> ${fileName || 'Export.xlsx'}<br>
          <strong>Timestamp (IST):</strong> ${exportedAt}<br><br>
          This activity has also been recorded in the Siroi Tracker Audit Log.
        `;

        tasks.push(
          fetch('https://api.resend.com/emails', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${RESEND_API_KEY}`,
            },
            body: JSON.stringify({
              from: 'Siroi Security Audit <ithelp@siroiforex.com>',
              to: [recipientEmail],
              subject: `Confidential Export Alert: ${staffName} (${branchName || 'Branch'})`,
              html: generateEmailHtml(
                recipientName || '',
                detailsHtml,
                `${recordCount ?? 0} ROWS`,
                'Confidential Data Export',
              ),
            }),
          })
        );
      }

      const FIREBASE_SERVICE_ACCOUNT_BASE64 = Deno.env.get('FIREBASE_SERVICE_ACCOUNT_BASE64');
      if (FIREBASE_SERVICE_ACCOUNT_BASE64) {
        const { data: tokensData } = await supabase
          .from('user_push_tokens')
          .select('token, email')
          .ilike('email', recipientEmail);

        if (tokensData && tokensData.length > 0) {
          const serviceAccount = JSON.parse(atob(FIREBASE_SERVICE_ACCOUNT_BASE64));
          const client = new JWT({
            email: serviceAccount.client_email,
            key: serviceAccount.private_key,
            scopes: ['https://www.googleapis.com/auth/firebase.messaging'],
          });
          const accessToken = await client.getAccessToken();
          const fcmUrl = `https://fcm.googleapis.com/v1/projects/${serviceAccount.project_id}/messages:send`;

          for (const t of tokensData) {
            tasks.push(
              fetch(fcmUrl, {
                method: 'POST',
                headers: {
                  'Authorization': `Bearer ${accessToken?.token}`,
                  'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                  message: {
                    token: t.token,
                    notification: {
                      title: `Confidential Export · ${branchName || 'Portal'}`,
                      body: `${staffName} downloaded ${recordCount ?? 0} records (${periodLabel || 'Current view'}).`,
                    },
                    data: { action: 'confidential_export' },
                  },
                }),
              })
            );
          }
        }
      }

      await Promise.allSettled(tasks);

      return new Response(JSON.stringify({ success: true, message: 'Confidential export notification dispatched.' }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    } else if (action === 'support_escalation') {
      const {
        ticketId,
        route,
        isMissedProjection,
        recipientEmail,
        recipientPhone,
        recipientPhones,
        recipientName,
        staffName,
        stateHeadName: clientStateHead,
        accountEmail,
        branchId,
        branchName,
        dateLabel,
        title,
        summary,
        diagnostics,
      } = payload || {};

      if (!recipientEmail && !recipientPhone && (!Array.isArray(recipientPhones) || recipientPhones.length === 0)) {
        return new Response(JSON.stringify({ error: 'Missing recipient contact' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      // Authoritative Branch -> State Head mapping (branch IDs cannot spoof or omit the State Head)
      const STATE_HEAD_BY_BRANCH: Record<string, { name: string; head: string }> = {
        b1: { name: 'Guwahati', head: 'Aroop Sharma' },
        b2: { name: 'Manipur', head: 'Ajay Waikhom' },
        b3: { name: 'Itanagar', head: 'Nobin Nani' },
        b4: { name: 'Nagaland & Mizoram', head: 'Ramesh Singh' },
      };
      const lowerBranch = String(branchId || branchName || '').toLowerCase();
      const matchedBranch =
        STATE_HEAD_BY_BRANCH[lowerBranch] ||
        (lowerBranch.includes('guwahati') || lowerBranch.includes('ghy')
          ? STATE_HEAD_BY_BRANCH.b1
          : lowerBranch.includes('manipur') || lowerBranch.includes('imphal')
            ? STATE_HEAD_BY_BRANCH.b2
            : lowerBranch.includes('itanagar')
              ? STATE_HEAD_BY_BRANCH.b3
              : lowerBranch.includes('nagaland') || lowerBranch.includes('mizoram') || lowerBranch.includes('mizonaga')
                ? STATE_HEAD_BY_BRANCH.b4
                : { name: branchName || 'Branch', head: clientStateHead || 'Branch Head' });

      const authoritativeBranch = matchedBranch.name;
      const authoritativeStateHead = matchedBranch.head;

      const ADMIN_WA_MAP: Record<string, string[]> = {
        'sharjuthoudam@siroiforex.com': ['+918974053214'],
        'surchanddsingh@siroiforex.com': ['+918118925964', '+918974053213'],
      };
      const developerWhatsApp = (Deno.env.get('DEVELOPER_WHATSAPP_NUMBER') || '+919706994547')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      const targetWhatsApps: string[] =
        route === 'developer'
          ? developerWhatsApp
          : (ADMIN_WA_MAP[String(recipientEmail || '').toLowerCase()] ||
              (Array.isArray(recipientPhones) && recipientPhones.length > 0
                ? recipientPhones
                : recipientPhone
                  ? [recipientPhone]
                  : []));

      const tasks: Promise<any>[] = [];
      const waStatuses: Array<{ provider: string; ok: boolean; status: number; errorCode?: number | string }> = [];
      const smsStatuses: Array<{ provider: string; ok: boolean; status: number }> = [];
      const createdAtIst = new Date().toLocaleString('en-IN', {
        timeZone: 'Asia/Kolkata',
        dateStyle: 'medium',
        timeStyle: 'short',
      });
      const teamLabel = route === 'developer' ? 'Developer' : 'Admin';

      // 1. Dispatch WhatsApp (same Meta Cloud API Business number as login OTPs)
      //    AND SMS via the exact login OTP Android SMS Gateway (+918822337819) so delivery works 24/7
      //    even when Meta's 24-hour WhatsApp customer-service window is closed.
      if (targetWhatsApps.length > 0) {
        const waBody = isMissedProjection
          ? `⚠️ *Siroi Missed Projection Request (${ticketId || 'SUPPORT'})*\n\n*Branch:* ${authoritativeBranch}\n*State Head / Branch Head:* ${authoritativeStateHead}\n*Date:* ${dateLabel || 'Today'}\n*Requested via:* ${staffName || authoritativeBranch + ' Terminal'}\n*Details:* ${summary || 'Missed 11:00 AM projection cutoff'}\n*Time (IST):* ${createdAtIst}`
          : `📩 *Siroi ${teamLabel} Support Request (${ticketId || 'SUPPORT'})*\n\n*Branch:* ${authoritativeBranch}\n*State Head:* ${authoritativeStateHead}\n*Raised By:* ${staffName || 'Branch Staff'}\n*Subject:* ${title || 'Data Entry Request'}\n*Message:* ${summary || ''}\n*Time (IST):* ${createdAtIst}`;

        const smsBody = isMissedProjection
          ? `Siroi Missed Projection (${ticketId || 'SUPPORT'}): ${authoritativeBranch} | State Head: ${authoritativeStateHead} | Date: ${dateLabel || 'Today'} | ${String(summary || 'Missed 11:00 AM cutoff').slice(0, 160)}`
          : `Siroi ${teamLabel} Support (${ticketId || 'SUPPORT'}): ${authoritativeBranch} (State Head: ${authoritativeStateHead}) | By: ${staffName || 'Staff'} | ${String(summary || title || 'Data Entry Request').slice(0, 180)}`;

        // Exact Meta WhatsApp Business config matching textbee-sms (login OTP sender)
        let metaToken = Deno.env.get('WHATSAPP_CLOUD_API_TOKEN') || '';
        let metaPhoneId = Deno.env.get('WHATSAPP_PHONE_NUMBER_ID') || '1334176636447319';
        if (metaPhoneId && (metaPhoneId.startsWith('EAA') || metaPhoneId.length > 30)) {
          metaToken = metaPhoneId;
          metaPhoneId = '1334176636447319';
        }

        // Exact Android SMS Gateway config (+918822337819) matching textbee-sms (login OTP sender)
        const smsUsername = Deno.env.get('SMS_GATEWAY_USERNAME') || 'SKX1FL';
        const smsPassword = Deno.env.get('SMS_GATEWAY_PASSWORD') || 'ldqteztgfwtdtf';
        const smsBasicAuth = btoa(`${smsUsername}:${smsPassword}`);

        const smsPhoneTargets: string[] = [];

        const cleanTplParam = (val: unknown, fallback = 'N/A', maxLen = 200) => {
          const cleaned = String(val ?? '')
            .replace(/[\r\n\t]+/g, ' ')
            .replace(/\s{2,}/g, ' ')
            .trim()
            .slice(0, maxLen);
          return cleaned || fallback;
        };

        // Pre-wired permanent Meta WhatsApp Utility templates (delivers 24/7 outside 24h window once approved in Meta WhatsApp Manager)
        const templateName = isMissedProjection
          ? 'siroi_daily_projection_alert'
          : 'siroi_support_ticket_alert';
        const templateParams = isMissedProjection
          ? [
              cleanTplParam(dateLabel || createdAtIst, 'Today', 80),
              cleanTplParam(`${authoritativeBranch} (${authoritativeStateHead})`, authoritativeBranch, 160),
              cleanTplParam(staffName || `${authoritativeBranch} Terminal`, 'Branch Terminal', 80),
              cleanTplParam(summary || 'Missed 11:00 AM projection cutoff', 'Missed 11:00 AM cutoff', 240),
            ]
          : [
              cleanTplParam(`${ticketId || 'SUPPORT'} · ${teamLabel}`, teamLabel, 80),
              cleanTplParam(authoritativeBranch, 'Branch', 80),
              cleanTplParam(authoritativeStateHead, 'Branch Head', 80),
              cleanTplParam(staffName || 'Branch Staff', 'Branch Staff', 80),
              cleanTplParam(summary || title || 'Data Entry Request', 'Data Entry Request', 240),
            ];

        for (const phone of targetWhatsApps) {
          const cleanDigits = String(phone).replace(/\D/g, '');
          if (!cleanDigits) continue;
          const e164Phone = cleanDigits.startsWith('91') ? `+${cleanDigits}` : `+91${cleanDigits}`;
          const waDigits = e164Phone.replace(/\D/g, '');
          smsPhoneTargets.push(e164Phone);

          if (metaToken && metaPhoneId) {
            tasks.push(
              (async () => {
                // Step A: Try official Meta Utility Template first (en_US, then en fallback)
                for (const langCode of ['en_US', 'en']) {
                  try {
                    const tplRes = await fetch(`https://graph.facebook.com/v22.0/${metaPhoneId}/messages`, {
                      method: 'POST',
                      headers: {
                        'Authorization': `Bearer ${metaToken}`,
                        'Content-Type': 'application/json',
                      },
                      body: JSON.stringify({
                        messaging_product: 'whatsapp',
                        recipient_type: 'individual',
                        to: waDigits,
                        type: 'template',
                        template: {
                          name: templateName,
                          language: { code: langCode },
                          components: [
                            {
                              type: 'body',
                              parameters: templateParams.map((text) => ({ type: 'text', text })),
                            },
                          ],
                        },
                      }),
                    });
                    const tplJson = await tplRes.json().catch(() => ({}));
                    const tplErrCode = tplJson?.error?.code;
                    const tplErrMsg = tplJson?.error?.error_data?.details || tplJson?.error?.message || 'none';
                    console.log(`[support_escalation] Meta Template (${templateName}/${langCode}) status=${tplRes.status} ok=${tplRes.ok} errCode=${tplErrCode ?? 'none'} msg=${tplErrMsg}`);
                    if (tplRes.ok) {
                      waStatuses.push({ provider: `meta_template:${templateName}`, ok: true, status: tplRes.status });
                      return;
                    }
                    if (tplErrCode !== 132001) break;
                  } catch (e) {
                    console.warn(`[support_escalation] Meta Template (${templateName}/${langCode}) error:`, e);
                    break;
                  }
                }

                // Step B: Fallback to direct session text while template is pending approval
                try {
                  const r = await fetch(`https://graph.facebook.com/v22.0/${metaPhoneId}/messages`, {
                    method: 'POST',
                    headers: {
                      'Authorization': `Bearer ${metaToken}`,
                      'Content-Type': 'application/json',
                    },
                    body: JSON.stringify({
                      messaging_product: 'whatsapp',
                      recipient_type: 'individual',
                      to: waDigits,
                      type: 'text',
                      text: { body: waBody },
                    }),
                  });
                  const j = await r.json().catch(() => ({}));
                  const errCode = j?.error?.code;
                  console.log(`[support_escalation] Meta WhatsApp text status=${r.status} ok=${r.ok} errCode=${errCode ?? 'none'}`);
                  waStatuses.push({ provider: 'meta_whatsapp', ok: r.ok, status: r.status, ...(errCode ? { errorCode: errCode } : {}) });
                } catch (e) {
                  console.error('[support_escalation] Meta WhatsApp error:', e);
                  waStatuses.push({ provider: 'meta_whatsapp', ok: false, status: 0, errorCode: 'network_error' });
                }
              })()
            );
          } else if (TWILIO_ACCOUNT_SID && TWILIO_AUTH_TOKEN && TWILIO_SENDER_NUMBER) {
            const twilioUrl = `https://api.twilio.com/2010-04-01/Accounts/${TWILIO_ACCOUNT_SID}/Messages.json`;
            const params = new URLSearchParams();
            params.append('To', `whatsapp:${e164Phone}`);
            params.append('From', `whatsapp:${TWILIO_SENDER_NUMBER}`);
            params.append('Body', waBody);
            tasks.push(
              fetch(twilioUrl, {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/x-www-form-urlencoded',
                  'Authorization': 'Basic ' + btoa(`${TWILIO_ACCOUNT_SID}:${TWILIO_AUTH_TOKEN}`),
                },
                body: params.toString(),
              })
                .then(async (r) => {
                  console.log(`[support_escalation] Twilio WhatsApp status=${r.status} ok=${r.ok}`);
                  waStatuses.push({ provider: 'twilio_whatsapp', ok: r.ok, status: r.status });
                })
                .catch(() => {
                  waStatuses.push({ provider: 'twilio_whatsapp', ok: false, status: 0 });
                })
            );
          }
        }

        // Send via Android SMS Gateway (+918822337819 — same number used for login SMS OTPs)
        if (smsPhoneTargets.length > 0) {
          tasks.push(
            fetch('https://api.sms-gate.app/3rdparty/v1/message', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'Authorization': `Basic ${smsBasicAuth}`,
              },
              body: JSON.stringify({
                message: smsBody,
                phoneNumbers: smsPhoneTargets,
              }),
            })
              .then(async (r) => {
                const txt = await r.text().catch(() => '');
                console.log(`[support_escalation] OTP SMS Gateway status=${r.status} ok=${r.ok} body=${txt.slice(0, 160)}`);
                smsStatuses.push({ provider: 'otp_sms_gateway', ok: r.ok, status: r.status });
              })
              .catch((e) => {
                console.error('[support_escalation] OTP SMS Gateway error:', e);
                smsStatuses.push({ provider: 'otp_sms_gateway', ok: false, status: 0 });
              })
          );
        }
      }

      // 2. Dispatch Email via Resend
      if (RESEND_API_KEY && recipientEmail) {
        const diagHtml = diagnostics
          ? `<br><strong>Live Diagnostics:</strong><br>${String(diagnostics).replace(/\n/g, '<br>')}`
          : '';
        const detailsHtml = `
          A Data Entry support request has been routed to <strong>${teamLabel}</strong>.<br><br>
          <strong>Ticket ID:</strong> ${ticketId || 'SR-SUPPORT'}<br>
          <strong>Branch:</strong> ${authoritativeBranch}<br>
          <strong>State Head / Branch Head:</strong> ${authoritativeStateHead}<br>
          <strong>Raised By:</strong> ${staffName || 'Branch Staff'} (${accountEmail || 'Portal User'})<br>
          <strong>Date / Period:</strong> ${dateLabel || 'N/A'}<br>
          <strong>Subject:</strong> ${title || 'Data Entry Support'}<br>
          <strong>Message:</strong> ${summary || ''}<br>
          <strong>Submitted (IST):</strong> ${createdAtIst}
          ${diagHtml}
        `;

        tasks.push(
          fetch('https://api.resend.com/emails', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${RESEND_API_KEY}`,
            },
            body: JSON.stringify({
              from: 'Siroi Support Assistant <ithelp@siroiforex.com>',
              to: [recipientEmail],
              subject: `[${ticketId || 'SUPPORT'} · ${teamLabel}] ${title || 'Data Entry Request'} — ${authoritativeBranch} (${authoritativeStateHead})`,
              html: generateEmailHtml(
                recipientName || '',
                detailsHtml,
                ticketId || 'SUPPORT',
                teamLabel,
              ),
            }),
          })
        );
      }

      // 3. Dispatch FCM Push Notification
      const FIREBASE_SERVICE_ACCOUNT_BASE64 = Deno.env.get('FIREBASE_SERVICE_ACCOUNT_BASE64');
      if (FIREBASE_SERVICE_ACCOUNT_BASE64 && recipientEmail) {
        const { data: tokensData } = await supabase
          .from('user_push_tokens')
          .select('token, email')
          .ilike('email', recipientEmail);

        if (tokensData && tokensData.length > 0) {
          const serviceAccount = JSON.parse(atob(FIREBASE_SERVICE_ACCOUNT_BASE64));
          const client = new JWT({
            email: serviceAccount.client_email,
            key: serviceAccount.private_key,
            scopes: ['https://www.googleapis.com/auth/firebase.messaging'],
          });
          const accessToken = await client.getAccessToken();
          const fcmUrl = `https://fcm.googleapis.com/v1/projects/${serviceAccount.project_id}/messages:send`;

          for (const t of tokensData) {
            tasks.push(
              fetch(fcmUrl, {
                method: 'POST',
                headers: {
                  'Authorization': `Bearer ${accessToken?.token}`,
                  'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                  message: {
                    token: t.token,
                    notification: {
                      title: `[${teamLabel}] ${authoritativeBranch} (${authoritativeStateHead})`,
                      body: `${staffName || 'Staff'}: ${String(summary || title || 'Help Needed').slice(0, 120)}`,
                    },
                    data: { action: 'support_escalation', ticketId: ticketId || '' },
                  },
                }),
              })
            );
          }
        }
      }

      await Promise.allSettled(tasks);

      const whatsappDispatched = waStatuses.some((s) => s.ok);
      const smsDispatched = smsStatuses.some((s) => s.ok);
      const delivered = whatsappDispatched || smsDispatched;

      return new Response(
        JSON.stringify({
          success: true,
          message: `Support request dispatched to ${teamLabel} (State Head: ${authoritativeStateHead}).`,
          delivered,
          whatsappDispatched,
          smsDispatched,
          whatsappStatuses: waStatuses,
          smsStatuses,
        }),
        {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        },
      );
    }

    return new Response(JSON.stringify({ error: 'Unknown action' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    return new Response(JSON.stringify({ error: errorMessage }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
