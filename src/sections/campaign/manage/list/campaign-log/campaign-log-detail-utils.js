// ---------------------------------------------------------------------------
// Detail panel data extraction — pure logic, no UI
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// 1. Extract creator name from raw log message
// ---------------------------------------------------------------------------

const CREATOR_NAME_PATTERNS = [
  // for creator "Name" / from Creator "Name" / from Creator Name
  /(?:for|from)\s+(?:c|C)reator\s+"([^"]+)"/i,
  /(?:for|from)\s+(?:c|C)reator\s+([A-Z][a-z]+(?: [A-Z][a-z]+)+)/,

  // "Name" submitted a pitch / pitched for
  /"([^"]+)"\s+(?:submitted a pitch|pitched for)/i,

  // "Name"'s pitch has been approved/rejected
  /"([^"]+)"(?:'s|'s)\s+pitch has been/i,

  // "Name"'s profile has been approved/rejected
  /"([^"]+)"(?:'s|'s)\s+profile has been/i,

  // chose maybe for "Name"
  /chose maybe for\s+"([^"]+)"/i,

  // "Name" has been shortlisted
  /"([^"]+)"\s+has been shortlisted/i,

  // "Name" has been withdrawn/removed from the campaign
  /"([^"]+)"\s+has been\s+(?:withdrawn|removed) from the campaign/i,
  // "Name" withdrawn/removed from the campaign (without "has been")
  /"([^"]+)"\s+(?:withdrawn|removed) from the campaign/i,

  // Active voice: X removed "Name" from the campaign
  /removed\s+"([^"]+)"\s+from the campaign/i,

  // Agreement has been sent to "Name" / sent the Agreement to "Name" / resent the Agreement to "Name"
  /(?:Agreement has been sent to|sent the Agreement to|resent the Agreement to)\s+"([^"]+)"/i,

  // "Name" submitted agreement/first draft/final draft/posting link
  /"([^"]+)"\s+submitted\s+(?:the\s+)?(?:agreement|first draft|final draft|posting link)/i,

  // Invoice INV-123 for "Name" was generated / Deleted invoice / Approved invoice / Rejected / Bulk approved / Paid / Status changed
  /[Ii]nvoice\s+[\w-]+\s+for\s+"?([^"]+?)"?\s+was generated/,
  /[Dd]eleted invoice\s+[\w-]+\s+for\s+(?:creator\s+)?"?([^"]+?)"?\s*$/,
  /[Aa]pproved invoice\s+[\w-]+\s+for\s+"?([^"]+?)"?\s*$/,
  /[Rr]ejected invoice\s+[\w-]+\s+for\s+"?([^"]+?)"?\s*$/,
  /[Bb]ulk approved invoice\s+[\w-]+\s+for\s+"?([^"]+?)"?\s*$/,
  /[Ii]nvoice\s+[\w-]+\s+for\s+"?([^"]+?)"?\s+was marked as paid/,
  /[Ii]nvoice\s+[\w-]+\s+for\s+"?([^"]+?)"?\s+status changed to/,

  // "Invoice details updated on INV-123 for Name"
  /[Ii]nvoice details updated on\s+[\w-]+\s+for\s+"?([^"]+?)"?\s*$/,

  // Posting link reviewed: X approved / requested changes on Name's submission Posting Link
  /^.+? (?:approved|requested changes on) (.+?)(?:'s|’s) submission Posting Link$/i,

  // Receipts: Name submitted 2 receipts / resubmitted receipt / Reimbursement RB-x for Name / Receipt required for Name
  /^(.+?) (?:submitted \d+ receipts?|resubmitted receipt RB-)/i,
  /^Reimbursement RB-\S+ for (.+?) was /i,
  /^Draft invoice \S+ for (.+?) was removed/i,
  /^Receipt (?:no longer )?required for (.+?)(?: \(Agreement \d+\))?$/i,

  // changed the amount from X to Y for "Name"
  /changed the amount from .+? to .+? for\s+"?([^"]+?)"?\s*$/i,

  // X approved "Name"'s First/Final Draft
  /approved\s+"([^"]+)"(?:'s|'s)\s+(?:First|Final)\s+Draft/i,
  /requested changes on\s+"([^"]+)"(?:'s|'s)/i,

  // Outreach status for "Name" updated to STATUS
  /[Oo]utreach status for\s+"?([^"]+?)"?\s+updated to/,

  // Reservation logistics patterns
  /"?([^"]+?)"?\s+completed their visit at/i,
  /"?([^"]+?)"?\s+checked in at/i,
  /"?([^"]+?)"?\s+reported an issue with their reservation at/i,
  /Reservation issue resolved for\s+"?([^"]+?)"?\s+at/i,

  // Logistics patterns
  /Logistics assigned to\s+"?([^"]+?)"?\s*$/i,
  /Logistics for\s+"?([^"]+?)"?\s+marked as shipped/i,
  /Scheduled product delivery for\s+"?([^"]+?)"?\s*$/i,
  /"?([^"]+?)"?\s+marked logistics as (?:received|completed)/i,
  /"?([^"]+?)"?\s+reported a logistics issue/i,
  /Logistics issue resolved for\s+"?([^"]+?)"?\s*$/i,
  /Logistics delivery retry scheduled for\s+"?([^"]+?)"?\s*$/i,
  /Expected delivery date for\s+"?([^"]+?)"?\s+changed from/i,
  /Logistics details updated for\s+"?([^"]+?)"?\s*$/i,
  /Logistics status for\s+"?([^"]+?)"?\s+changed to/i,
  /"?([^"]+?)"?\s+updated delivery details/i,
  /"?([^"]+?)"?\s+submitted logistics information/i,
  /"?([^"]+?)"?\s+submitted reservation details/i,
  /[Rr]eservation details updated for\s+"?([^"]+?)"?\s*$/i,
  /[Rr]eservation (?:confirmed|rescheduled) for\s+"?([^"]+?)"?\s*$/i,
  /Admin (?:re)?scheduled reservation for\s+"?([^"]+?)"?\s*$/i,

  // Admin "X" approved/requested changes ... for creator Name (unquoted)
  /for creator\s+([A-Z][a-z]+(?: [A-Z][a-z]+)+)\s*$/,

  // Fallback patterns without quotes
  /([A-Z][a-z]+(?: [A-Z][a-z]+)+)\s+submitted a pitch/,
  /([A-Z][a-z]+(?: [A-Z][a-z]+)+)\s+has been shortlisted/,
  /([A-Z][a-z]+(?: [A-Z][a-z]+)+)(?:'s|'s)\s+pitch has been/,
  /([A-Z][a-z]+(?: [A-Z][a-z]+)+)\s+submitted\s+(?:the\s+)?(?:agreement|first draft|final draft|posting link)/i,
  // Split "has been" variant to prevent greedy capture of "has been" into name group with /i flag
  /([A-Z][a-z]+(?: [A-Z][a-z]+)+)\s+has been\s+(?:withdrawn|removed) from the campaign/i,
  /([A-Z][a-z]+(?: [A-Z][a-z]+)+)\s+(?:withdrawn|removed) from the campaign/i,

  // Active voice without quotes: X removed Name from the campaign
  /removed\s+([A-Z][a-z]+(?: [A-Z][a-z]+)+)\s+from the campaign/i,
];

export function extractCreatorNameFromLog(rawMessage) {
  if (!rawMessage) return null;
  for (let i = 0; i < CREATOR_NAME_PATTERNS.length; i += 1) {
    const match = rawMessage.match(CREATOR_NAME_PATTERNS[i]);
    if (match?.[1]) {
      // Strip "Creator " / "Admin " prefix that sometimes leaks into the capture
      return match[1].replace(/^(?:Creator|Admin)\s+/i, '').trim();
    }
  }
  return null;
}

// ---------------------------------------------------------------------------
// 2. Find creator data from campaign shortlisted/pitch lists
// ---------------------------------------------------------------------------

export function findCreatorData(creatorName, campaign) {
  if (!creatorName || !campaign) return null;

  const lower = creatorName.toLowerCase();

  // Check shortlisted first (richest data)
  const shortlisted = campaign.shortlisted?.find(
    (s) => s.user?.name?.toLowerCase() === lower
  );
  if (shortlisted?.user) {
    return {
      name: shortlisted.user.name,
      photoURL: shortlisted.user.photoURL || null,
      ugcVideos: shortlisted.ugcVideos ?? null,
      creditPerVideo: shortlisted.creditPerVideo ?? null,
      status: shortlisted.status || null,
      source: 'shortlisted',
    };
  }

  // Check pitches
  const pitch = campaign.pitch?.find(
    (p) => p.user?.name?.toLowerCase() === lower
  );
  if (pitch?.user) {
    return {
      name: pitch.user.name,
      photoURL: pitch.user.photoURL || null,
      ugcVideos: null,
      creditPerVideo: null,
      status: pitch.status || null,
      source: 'pitch',
    };
  }

  // Fallback: return just the name
  return {
    name: creatorName,
    photoURL: null,
    ugcVideos: null,
    creditPerVideo: null,
    status: null,
    source: 'message',
  };
}

// ---------------------------------------------------------------------------
// 3. Extract invoice info from log message
// ---------------------------------------------------------------------------

export function extractInvoiceInfo(rawMessage) {
  if (!rawMessage) return null;

  let m;
  // "Invoice INV-123 for Name was generated"
  m = rawMessage.match(/[Ii]nvoice\s+([\w-]+)\s+for\s+"?(.+?)"?\s+was generated/);
  if (m) return { invoiceNumber: m[1], creatorName: m[2].trim() };

  // "Deleted invoice INV-123 for creator Name"
  m = rawMessage.match(/[Dd]eleted invoice\s+([\w-]+)\s+for\s+(?:creator\s+)?"?(.+?)"?\s*$/);
  if (m) return { invoiceNumber: m[1], creatorName: m[2].trim() };

  // "Approved invoice INV-123 for Name"
  m = rawMessage.match(/[Aa]pproved invoice\s+([\w-]+)\s+for\s+"?(.+?)"?\s*$/);
  if (m) return { invoiceNumber: m[1], creatorName: m[2].trim() };

  // "Rejected invoice INV-123 for Name"
  m = rawMessage.match(/[Rr]ejected invoice\s+([\w-]+)\s+for\s+"?(.+?)"?\s*$/);
  if (m) return { invoiceNumber: m[1], creatorName: m[2].trim() };

  // "Bulk approved invoice INV-123 for Name"
  m = rawMessage.match(/[Bb]ulk approved invoice\s+([\w-]+)\s+for\s+"?(.+?)"?\s*$/);
  if (m) return { invoiceNumber: m[1], creatorName: m[2].trim() };

  // "Invoice INV-123 for Name was marked as paid"
  m = rawMessage.match(/[Ii]nvoice\s+([\w-]+)\s+for\s+"?(.+?)"?\s+was marked as paid/);
  if (m) return { invoiceNumber: m[1], creatorName: m[2].trim() };

  // "Invoice INV-123 for Name status changed to STATUS"
  m = rawMessage.match(/[Ii]nvoice\s+([\w-]+)\s+for\s+"?(.+?)"?\s+status changed to/);
  if (m) return { invoiceNumber: m[1], creatorName: m[2].trim() };

  // "Invoice details updated on INV-123 for Name"
  m = rawMessage.match(/[Ii]nvoice details updated on\s+([\w-]+)\s+for\s+"?(.+?)"?\s*$/);
  if (m) return { invoiceNumber: m[1], creatorName: m[2].trim() };

  return null;
}

// ---------------------------------------------------------------------------
// 4. Extract amount change info from log message
// ---------------------------------------------------------------------------

export function extractAmountChangeInfo(rawMessage) {
  if (!rawMessage) return null;
  const m = rawMessage.match(/changed the amount(?:\s+on\s+invoice\s+([\w-]+))?\s+from\s+(.+?)\s+to\s+(.+?)\s+for\s+"?(.+?)"?\s*$/i);
  if (!m) return null;
  return { invoiceNumber: m[1] || null, oldAmount: m[2], newAmount: m[3], creatorName: m[4].trim() };
}

// ---------------------------------------------------------------------------
// 5. Extract campaign edit section name
// ---------------------------------------------------------------------------

export function extractEditSection(rawMessage) {
  if (!rawMessage) return null;
  // Handles both "- [Section Name]" (current backend) and "(Section Name)" (legacy)
  const m = rawMessage.match(/campaign details edited\s*(?:-\s*\[(.+?)\]|\((.+?)\))/i);
  return m ? (m[1] || m[2]) : null;
}

// ---------------------------------------------------------------------------
// Receipts a receipt log line is about, from the campaign's reimbursement rounds.
// New lines carry metadata ids; older ones only have an RB- reference or the creator's name.
// ---------------------------------------------------------------------------

export const RECEIPT_LOG_CATEGORIES = new Set(['Receipt Submitted', 'Receipt Approved', 'Receipt Rejected']);

export function findLogReceipts(log, rounds, creatorName) {
  if (!log || !rounds?.length) return [];

  const meta = log.metadata || {};
  const withCurrency = (round) => (round?.receipts || []).map((receipt) => ({ ...receipt, currency: round.currency }));
  const all = rounds.flatMap(withCurrency);

  if (meta.receiptId) return all.filter((receipt) => receipt.id === meta.receiptId);

  const reference = log.action?.match(/\bRB-\w+-\d+\b/i)?.[0]?.toUpperCase();
  if (reference) return all.filter((receipt) => receipt.reference === reference);

  const round = meta.agreementId
    ? rounds.find((r) => r.agreementId === meta.agreementId)
    : rounds.find((r) => r.submittedAt && r.user?.name === creatorName);

  return withCurrency(round).filter((receipt) => receipt.status !== 'DRAFT');
}

// ---------------------------------------------------------------------------
// Categories that should populate creator context
// ---------------------------------------------------------------------------

const CREATOR_CATEGORIES = new Set([
  'Pitch', 'Pitch Approved', 'Pitch Rejected', 'Pitch Maybe',
  'Shortlisted', 'Withdrawal', 'Removal',
  'Agreement Sent', 'Agreement', 'Agreement Approved', 'Agreement Rejected',
  'First Draft', 'Final Draft', 'Posting',
  'Draft Approved', 'Changes Requested', 'Draft Rejected', 'Posting Approved',
  'Receipt Required', 'Receipt Submitted', 'Receipt Approved', 'Receipt Rejected', 'Receipt Removed', 'Invoice Removed',
  'Outreach',
  'Logistics', 'Logistics Shipped', 'Logistics Received', 'Logistics Completed', 'Logistics Issue', 'Logistics Resolved',
]);

const CAMPAIGN_CATEGORIES = new Set([
  'Campaign', 'Campaign Edit',
]);

const LOGISTICS_CATEGORIES = new Set([
  'Logistics', 'Logistics Shipped', 'Logistics Received', 'Logistics Completed', 'Logistics Issue', 'Logistics Resolved',
]);

// Classify the specific logistics action for context-aware detail rendering
function classifyLogisticsAction(rawMessage) {
  if (!rawMessage) return 'general';
  const m = rawMessage.toLowerCase();
  if (m.includes('logistics assigned to') || m.includes('logistics bulk assigned')) return 'assigned';
  if (m.includes('submitted logistics information')) return 'creator_info';
  if (m.includes('updated delivery details')) return 'creator_details_updated';
  if (m.includes('scheduled product delivery') || m.includes('marked as shipped')) return 'shipped';
  if (m.includes('marked logistics as received') || m.includes('checked in at')) return 'received';
  if (m.includes('marked logistics as completed') || m.includes('completed their visit at')) return 'completed';
  if (m.includes('reported a logistics issue') || m.includes('reported an issue with their reservation')) return 'issue';
  if (m.includes('logistics issue resolved') || m.includes('reservation issue resolved')) return 'resolved';
  if (m.includes('logistics delivery retry')) return 'retry';
  if (m.includes('expected delivery date for') && m.includes('changed from')) return 'date_change';
  if (m.includes('logistics details updated')) return 'details_updated';
  if (m.includes('logistics status for') && m.includes('changed to')) return 'status_change';
  if (m.includes('reservation details updated for')) return 'reservation_details_updated';
  if (m.includes('submitted reservation details')) return 'reservation_submitted';
  if (m.includes('admin rescheduled reservation')) return 'admin_reschedule';
  if (m.includes('admin scheduled reservation')) return 'admin_schedule';
  if (m.includes('reservation confirmed') || m.includes('reservation rescheduled')) return 'reservation';
  return 'general';
}

// ---------------------------------------------------------------------------
// 6. Master function: builds context object for a log entry
// ---------------------------------------------------------------------------

export function extractLogContext(log, campaign) {
  const ctx = {
    creator: null,
    campaignInfo: null,
    invoice: null,
    amountChange: null,
    editSection: null,
    changes: null,
    isLogistics: false,
    logisticsCreatorName: null,
    logisticsAction: null,
  };

  if (!log) return ctx;

  const { action, category } = log;

  // Creator context
  if (CREATOR_CATEGORIES.has(category) || category === 'Invoice' || category === 'Invoice Rejected' || category === 'Invoice Paid' || category === 'Invoice Details Updated' || category === 'Amount Changed') {
    const name = extractCreatorNameFromLog(action);
    if (name) {
      ctx.creator = findCreatorData(name, campaign);
    }
  }

  // Campaign info context
  if (CAMPAIGN_CATEGORIES.has(category) && campaign) {
    ctx.campaignInfo = {
      name: campaign.name || '',
      image: campaign.campaignBrief?.images?.[0] || null,
      brandName: campaign.brand?.name || campaign.company?.name || '',
      status: campaign.status || '',
      type: campaign.campaignBrief?.campaigns_do?.[0] || 'normal',
      submissionVersion: campaign.submissionVersion || null,
      shortlistedCount: campaign.shortlisted?.length || 0,
    };

    if (category === 'Campaign Edit') {
      ctx.editSection = extractEditSection(action);
      ctx.changes = Array.isArray(log.metadata?.changes) ? log.metadata.changes : null;
    }
  }

  // Invoice context
  if (category === 'Invoice' || category === 'Invoice Rejected' || category === 'Invoice Paid') {
    ctx.invoice = extractInvoiceInfo(action);
  }

  // Invoice details updated (field changes with before/after diffs)
  if (category === 'Invoice Details Updated') {
    ctx.invoice = extractInvoiceInfo(action);
    ctx.changes = Array.isArray(log.metadata?.changes) ? log.metadata.changes : null;
    ctx.editSection = log.metadata?.section || 'Invoice Details';
  }

  // Amount change context
  if (category === 'Amount Changed') {
    ctx.amountChange = extractAmountChangeInfo(action);
  }

  // Logistics context
  if (LOGISTICS_CATEGORIES.has(category)) {
    ctx.isLogistics = true;
    ctx.logisticsCreatorName = extractCreatorNameFromLog(action);
    ctx.logisticsAction = classifyLogisticsAction(action);

    if (ctx.logisticsAction === 'reservation_details_updated' && Array.isArray(log.metadata?.changes)) {
      ctx.changes = log.metadata.changes;
      ctx.editSection = 'Reservation Details';
    }
  }

  return ctx;
}
