export interface ManualV2Chunk {
  chunkKey: string;
  sectionNumber: string;
  sectionTitle: string;
  content: string;
  keywords: string[];
  allowedRoles: string[];
}

const ALL_ROLES = ["branch_mis", "branch_head", "executive", "surchand", "sharju"];

/**
 * Authoritative V2 Branch Data Entry User Manual Chunks.
 * Strictly aligned with V2: excludes admin-only top buttons (Bulk Upload, Audit Logs, Dashboard),
 * internal build stack, vendor names, and system cost details.
 */
export const MANUAL_V2_CHUNKS: ManualV2Chunk[] = [
  {
    chunkKey: "v2_s01_daily_workflow",
    sectionNumber: "1",
    sectionTitle: "Daily Workflow at a Glance",
    content:
      "Every working day on the Siroi Data Entry Terminal follows 5 steps: 1) Sign in with your branch terminal email and OTP (active session timer appears at bottom-right). 2) Lodge Daily Projection between 06:00 AM and 11:00 AM before data entry unlocks. 3) Add and update customer line items throughout the day. 4) Verify all mandatory fields (including EMI Date and Repayment Bank for Disbursed loans) and click Save Record. 5) Optional: download an Excel export after identifying yourself and notifying Sharju or Surchand, then Log Out. Branch MIS accounts are automatically locked to their assigned Branch and Daily entry mode.",
    keywords: ["workflow", "daily", "steps", "sign in", "otp", "branch", "scope", "session", "start"],
    allowedRoles: ALL_ROLES,
  },
  {
    chunkKey: "v2_s02_screen_overview",
    sectionNumber: "2",
    sectionTitle: "Screen Overview (Light & Dark Mode)",
    content:
      "The Data Entry Terminal has three zones: Top Utility Strip & Row 1 KPIs (Light/Dark theme toggle, Ask Help button, Branch Target Achievement progress bar, and 4 KPI cards), Row 2 Control Strip (Branch, Product filter, Time Filter, Projection card, and Record Actions), and the Data Entry Table (status filter tabs, Expand Width, Export, Full Screen, live search pill, 26-column entry table, pagination, and Login/Disbursed totals). Use the top-right Light/Dark switcher to toggle appearance.",
    keywords: ["screen", "overview", "light", "dark", "mode", "theme", "layout", "zones", "top"],
    allowedRoles: ALL_ROLES,
  },
  {
    chunkKey: "v2_s03_kpi_cards",
    sectionNumber: "3",
    sectionTitle: "Top KPI Cards & Target Breakdown",
    content:
      "Row 1 displays five live KPI cards for MTD (Month-to-Date) or YTD (Year-to-Date): Data Entry Terminal (branch name, Target Achievement progress bar, live clock, and the top-right (i) info button), Total Target (branch monthly or YTD target), Total Achieved (total Disbursed, Sold, or Issued achievement), Target Gap (remaining amount to hit target; shows ₹0 / Target achieved once crossed), and Logged-in Pipeline (total value of logged-in cases). Click the (i) info button on the Data Entry Terminal card to view exact unrounded Target and Daily Totals (Login vs. Disbursed).",
    keywords: ["kpi", "target", "achieved", "gap", "pipeline", "progress", "info", "popover", "mtd", "ytd"],
    allowedRoles: ALL_ROLES,
  },
  {
    chunkKey: "v2_s04_projection_rules",
    sectionNumber: "4",
    sectionTitle: "Morning Routine: Daily Projection Rules (06:00–11:00 AM)",
    content:
      "For branch MIS logins, the Data Entry grid remains locked on today's date until the Daily Projection is lodged between 06:00 AM and 11:00 AM. Before 06:00 AM the status is Pending and the window is not open yet. Between 06:00 AM and 11:00 AM click the circular teal (+) button on the Projection card to lodge or update today's projection; status turns Logged (green). After 11:00 AM, logged projections are frozen and cannot be edited by branch logins. If not lodged by 11:00 AM, status shows Missed (red) and must be raised strictly to Admin (Sharju or Surchand) with the responsible State Head's name auto-attached. When raising a missed projection request, entering all 5 product projection figures (Loan, Insurance, Forex, Consultancy, Investments — enter 0 if none) and the Reason for Lapse are strictly mandatory so Admin can update them. Future dates are blocked for branch projections, and tracking submission is restricted on Sundays.",
    keywords: ["projection", "11", "11am", "morning", "missed", "logged", "frozen", "window", "sunday", "future", "locked"],
    allowedRoles: ALL_ROLES,
  },
  {
    chunkKey: "v2_s04_projection_steps",
    sectionNumber: "4",
    sectionTitle: "How to Lodge a Daily Projection (2-Step Popup)",
    content:
      "To lodge a Daily Projection: 1) Click the circular teal (+) button at the top-right of the Projection card. 2) Step 1 (Day Type): Choose today's operational outlook — Business as Usual, High Walk-ins Expected, Special Drive, Low Walk-ins Expected, Holiday, or Other — then click Continue. 3) Step 2 (Categories): Enter expected INR amounts across Loan, Insurance, Forex, Consultancy, and Investments. Check the live Total at top-right and click Lodge Projection (or Update Projection before 11:00 AM). Use Back to return to Step 1 or Clear to reset amounts.",
    keywords: ["projection", "step 1", "step 2", "day type", "business as usual", "holiday", "special drive", "categories", "lodge"],
    allowedRoles: ALL_ROLES,
  },
  {
    chunkKey: "v2_s05_row2_controls",
    sectionNumber: "5",
    sectionTitle: "Row 2 Controls & Record Actions",
    content:
      "Row 2 contains five controls: Branch (locked to your assigned branch for branch accounts), Product (filters table rows and KPI summaries to All Products or a specific product), Time Filter (switch MTD/YTD at top-right, pick a single day 1D or multi-day Range from the calendar; branch logins work in Daily mode), Projection & Total Login (shows today's projection, login count, compact INR total, and Logged/Missed status), and Record Actions (+ Add Row, Save Record, Delete Row, and Log Out).",
    keywords: ["row 2", "branch", "product", "time filter", "range", "1d", "add row", "save record", "delete row", "logout"],
    allowedRoles: ALL_ROLES,
  },
  {
    chunkKey: "v2_s06_customer_category_staff",
    sectionNumber: "6.1",
    sectionTitle: "Customer, Category, Product, Login Amount & Staff Name",
    content:
      "Click + Add Row to insert a new record. Customer: every customer has a unique poppy-colored avatar; for dates from 16 Nov 2026 onward, select the customer from the searchable dropdown by typing any letter (new customers must be registered in Customer Data Entry first). Category uses color-coded dots: Loan (Teal), Insurance (Lime), Forex (Pink), Consulting (Sky), Investments (Amber). Product updates dynamically for the selected Category. Login Amt (₹) formats in Indian Lakh/Crore notation. Staff Name lists branch-scoped employees with unique colored dots and saves as a colored tag pill.",
    keywords: ["customer", "avatar", "category", "dot", "product", "login amount", "staff", "tag", "search", "missing customer"],
    allowedRoles: ALL_ROLES,
  },
  {
    chunkKey: "v2_s06_dates_channel_partner",
    sectionNumber: "6.2",
    sectionTitle: "Calendar-Only Dates & Channel Partner Rules",
    content:
      "All date columns (Login Date, Customer DOB, Disbursed Dt, EMI Date) are strictly calendar-only—manual typing is disabled to prevent date format mistakes. Click any date cell and use the Month and Year dropdowns at the top of the calendar to jump quickly (e.g., 1940–2026 for Customer DOB). Channel Partner is mandatory for all Loan rows and displays official Bank and NBFC logos. For Housing Loan/LAP, File Login auto-sets to lead force and Channel Partner restricts strictly to Bank of Baroda, Punjab & Sind Bank, and BANK OF INDIA.",
    keywords: ["date", "dob", "calendar", "typing", "channel partner", "bank", "logo", "housing loan", "lap", "lead force"],
    allowedRoles: ALL_ROLES,
  },
  {
    chunkKey: "v2_s06_status_repayment_mandatory",
    sectionNumber: "6.3",
    sectionTitle: "File Status Pills, Disbursed Loans & Mandatory Repayment Bank",
    content:
      "File Status displays color-coded pills: Login (Cyan), Underwriting/Processing (Teal), Sanctioned/Not Issued (Yellow), Disbursed/Issued/Sold (Lime Green), Customer Reject (Orange), and Rejected (Rose Red). Mandatory Rule for Disbursed Loans: whenever a Loan row has File Status = Disbursed (or a Disbursed Date), BOTH EMI Date AND Repayment Bank are mandatory. Repayment Bank uses a bank-logo dropdown with major Indian public, private, and regional banks. Missing cells show a red outline; clicking Save Record without Repayment Bank or EMI Date blocks saving, displays an error notification, and scrolls straight to the missing cell.",
    keywords: ["file status", "disbursed", "repayment bank", "emi date", "mandatory", "red", "save", "validation", "cant save"],
    allowedRoles: ALL_ROLES,
  },
  {
    chunkKey: "v2_s06_category_automation",
    sectionNumber: "6.4",
    sectionTitle: "Automatic Category Rules (Forex, Insurance, Loan & Manager)",
    content:
      "Forex automatically sets File Status to Sold, Channel Partner to SIROI, Disbursed Amount = Login Amount, Disbursed Date = Login Date, and marks Loan-only columns (Sanctioned, EMI Date, Repayment Bank) as N/A. Insurance syncs Disbursed Amount = Login Amount when marked Issued/POLICY ISSUED and sets ₹0 when Not Issued. Unlocked Loan rows offer one-click Disburse and Reject action buttons at the far right. Manager is scoped strictly to your branch (with a single Ramesh Singh entry across Nagaland & Mizoram and Guwahati). Selecting a Consultant automatically populates Consultant Email.",
    keywords: ["forex", "sold", "siroi", "n/a", "insurance", "issued", "manager", "ramesh", "consultant", "quick disburse"],
    allowedRoles: ALL_ROLES,
  },
  {
    chunkKey: "v2_s06_saving_locking_backfill",
    sectionNumber: "6.5",
    sectionTitle: "Saving, Auto-Freeze Row Locks & Deleting Rows",
    content:
      "Click Save Record in Record Actions to persist changes; a green confirmation notification confirms success. Auto-Freeze: once a Disbursed Loan has Disbursed Amount, Disbursed Date, EMI Date, and Repayment Bank all saved, the row automatically freezes (shaded) to protect verified records. Backfill Unlock: if an older Disbursed Loan is missing EMI Date or Repayment Bank, it remains automatically unlocked until those fields are filled and saved. To delete unlocked rows, click Delete Row to select rows via checkboxes, or click the (×) button on an individual unlocked row.",
    keywords: ["save", "freeze", "frozen", "locked", "backfill", "delete", "remove", "unlock", "edit"],
    allowedRoles: ALL_ROLES,
  },
  {
    chunkKey: "v2_s06_customer_name_correction",
    sectionNumber: "6.6",
    sectionTitle: "Correcting a Wrong Customer Name",
    content:
      "Wrong or misspelled customer names on saved, locked, or disbursed records cannot be edited directly by branch logins and are NOT a Developer task. Customer name corrections are handled strictly by Admin (Sharju or Surchand). Use the Customer Name Correction Request form in Ask Help — enter the Wrong Customer Name, the Correct Customer Name, Entry Date, where it needs updating (Data Entry Terminal, Customer Data Portal, or Both), optional Category/Reference, and mandatory Remarks explaining the correction, then click Connect Admin.",
    keywords: [
      "customer name",
      "wrong name",
      "edit name",
      "change name",
      "correct name",
      "spelling",
      "typo",
      "rename",
      "misspelled",
      "remarks",
    ],
    allowedRoles: ALL_ROLES,
  },
  {
    chunkKey: "v2_s07_table_tools",
    sectionNumber: "7",
    sectionTitle: "Table Power Tools: Filter, Search, Expand & Full Screen",
    content:
      "Above the table header you have: Status Tabs (All, Login, Sold, Disbursed, Cust Reject, Bank Rejected with live counts), Expand Table Width (<> icon — widens only the table to fill the screen with equal left/right margins), Export Button (download icon), Full Screen ([ ] icon — expands the table to fill the viewport; press Esc or click again to exit), and Live Search Pill (filter by customer name, tracking #, RM, phone, email, bank, staff, status, or amount). The footer controls rows per page (10, 25, 50, All), pagination, and live filtered Login and Disbursed totals.",
    keywords: ["expand", "wide", "full screen", "fullscreen", "esc", "search", "filter", "pagination", "toolbar", "columns"],
    allowedRoles: ALL_ROLES,
  },
  {
    chunkKey: "v2_s08_confidential_export",
    sectionNumber: "8",
    sectionTitle: "Confidential Table Export",
    content:
      "Because the table contains confidential customer and financial data, exporting to Excel (.xlsx) requires verification: 1) Filter the date/range, product, or status view you need. 2) Click the Export (download) icon before the Search bar. 3) Select Your Name (Staff) from the branch-scoped dropdown (only staff from your active branch appear). 4) Confirm who to notify under Notify Before Downloading — Sharju Thoudam is selected by default, or switch to Surchand Singh. 5) Click Download to save the .xlsx file (the system automatically logs the download and notifies the selected director).",
    keywords: ["export", "download", "excel", "xlsx", "confidential", "sharju", "surchand", "notify", "disabled"],
    allowedRoles: ALL_ROLES,
  },
  {
    chunkKey: "v2_s09_troubleshooting",
    sectionNumber: "9",
    sectionTitle: "Troubleshooting & Escalation Guide",
    content:
      "Common fixes: Table locked today -> Lodge Daily Projection between 06:00 AM and 11:00 AM (if past 11:00 AM, connect with Admin — Sharju or Surchand — your branch's State Head name is attached automatically; you must fill all 5 product projection figures — Loan, Insurance, Forex, Consultancy, Investments — and the mandatory Reason for Lapse). Wrong customer name -> Operational data corrections are handled strictly by Admin (Sharju or Surchand), never Developer; submit the Customer Name Correction Request form with Wrong Name, Correct Name, Entry Date, and mandatory Remarks. Repayment Bank or EMI Date mandatory error -> Fill the red-outlined cell and click Save Record. Cannot edit completed Disbursed row -> Completed rows auto-freeze; connect with Admin (Sharju or Surchand) for post-disbursement edits. Customer missing from dropdown -> Register customer in Customer Data Entry first. Download button disabled in Export popup -> Select Your Name (Staff) first. Missing staff/manager/bank option, OTP failures, or technical bugs -> Connect with Developer.",
    keywords: ["troubleshoot", "help", "error", "fix", "admin", "developer", "escalate", "otp", "bug", "connect"],
    allowedRoles: ALL_ROLES,
  },
];

/**
 * Deterministic 64-dim normalized bag-of-trigrams + token vector embedding for local/offline
 * cosine similarity search & semantic caching (mirrors the 768-dim Gemini embedding on pgvector).
 */
export function computeLocalEmbedding(text: string, dims = 64): number[] {
  const vec = new Array<number>(dims).fill(0);
  const cleaned = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!cleaned) return vec;

  const words = cleaned.split(" ").filter((w) => w.length >= 2);
  for (const word of words) {
    let h = 2166136261;
    for (let i = 0; i < word.length; i++) {
      h ^= word.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    const idx = Math.abs(h) % dims;
    vec[idx] += 2.0;

    if (word.length >= 4) {
      for (let i = 0; i <= word.length - 3; i++) {
        const tri = word.slice(i, i + 3);
        let th = 5381;
        for (let j = 0; j < tri.length; j++) {
          th = ((th << 5) + th) ^ tri.charCodeAt(j);
        }
        vec[Math.abs(th) % dims] += 0.6;
      }
    }
  }

  let norm = 0;
  for (let i = 0; i < dims; i++) norm += vec[i] * vec[i];
  norm = Math.sqrt(norm);
  if (norm > 0) {
    for (let i = 0; i < dims; i++) vec[i] /= norm;
  }
  return vec;
}

export function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length !== b.length || a.length === 0) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : dot / denom;
}

export interface RetrievedChunk {
  chunk: ManualV2Chunk;
  score: number;
}

const CHUNK_VECTORS = MANUAL_V2_CHUNKS.map((chunk) => ({
  chunk,
  vector: computeLocalEmbedding(`${chunk.sectionTitle} ${chunk.keywords.join(" ")} ${chunk.content}`),
}));

export function retrieveTopV2Chunks(
  query: string,
  userRole: string,
  topK = 3,
): RetrievedChunk[] {
  const qVec = computeLocalEmbedding(query);
  const lower = query.toLowerCase();

  const scored = CHUNK_VECTORS.filter((entry) => entry.chunk.allowedRoles.includes(userRole))
    .map(({ chunk, vector }) => {
      const cos = cosineSimilarity(qVec, vector);
      let kwBoost = 0;
      for (const kw of chunk.keywords) {
        if (lower.includes(kw.toLowerCase())) kwBoost += 0.14;
      }
      const combined = Math.min(1, cos + Math.min(kwBoost, 0.45));
      return { chunk, score: Number(combined.toFixed(4)) };
    })
    .sort((a, b) => b.score - a.score);

  return scored.slice(0, topK);
}
