import crypto from "node:crypto";
import type { FastifyPluginAsync, FastifyRequest } from "fastify";
import { and, desc, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { chunk, document, documentVersion, matter } from "@harvey/db";
import type { DbClient } from "@harvey/db";
import { can } from "@harvey/permissions";
import { audit } from "@harvey/audit";
import { getProvider } from "@harvey/models";
import { AppError, ErrorCode, logger } from "@harvey/shared";

function requireSession(request: FastifyRequest) {
  const session = request.session;
  if (!session) throw new AppError(ErrorCode.UNAUTHORIZED, "No session", 401, request.id);
  return session;
}

export interface OutlookRoutesOptions {
  db: DbClient;
}

const summarizeSchema = z.object({
  subject: z.string().min(1).max(300),
  sender: z.string().min(1).max(200).default("Unknown Sender"),
  recipients: z.string().max(400).optional(),
  body: z.string().min(1).max(20000),
  matterId: z.string().uuid().optional(),
});

const meetingPrepSchema = z.object({
  meetingTitle: z.string().min(1).max(300),
  attendees: z.array(z.string().min(1).max(200)).max(30).default([]),
  agenda: z.string().max(8000).optional(),
  matterId: z.string().uuid().optional(),
});

const saveToVaultSchema = z.object({
  matterId: z.string().uuid(),
  subject: z.string().min(1).max(300),
  sender: z.string().min(1).max(200).default("Unknown Sender"),
  recipients: z.string().max(400).optional(),
  body: z.string().min(1).max(20000),
  mode: z.enum(["email", "reply_draft"]).default("email"),
  replyBody: z.string().max(20000).optional(),
});

function extractActionItems(text: string): string[] {
  const sentences = text
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 10);
  const actionPattern = /\b(please|need to|must|required|confirm|review|send|sign|approve|by\s+\w+|deadline|action|follow up|redline)\b/i;
  const matched = sentences.filter((s) => actionPattern.test(s)).slice(0, 4);
  if (matched.length > 0) return matched;
  return sentences.slice(0, 2);
}

function extractRisksAndDeadlines(text: string): string[] {
  const flags: string[] = [];
  if (/\b(indemnif|liability|cap|consequential|damages)\b/i.test(text)) {
    flags.push("Liability & indemnification terms referenced — verify against firm playbook.");
  }
  if (/\b(terminat|notice|renew|auto-renew|30 days|60 days|90 days)\b/i.test(text)) {
    flags.push("Notice or termination window mentioned — confirm calendar deadline.");
  }
  if (/\b(urgent|eod|end of day|asap|friday|monday|deadline|closing)\b/i.test(text)) {
    flags.push("Time-sensitive turnaround requested by counterparty or client.");
  }
  if (/\b(confidential|privilege|nda|gdpr|data protection)\b/i.test(text)) {
    flags.push("Confidentiality or data-privacy obligation flagged.");
  }
  return flags;
}

export async function summarizeEmailWithAi(opts: {
  subject: string;
  sender: string;
  body: string;
  matterContext: { name: string; client: string; documentCount: number; topDocuments: string[] } | null;
}): Promise<{
  summary: string;
  actionItems: string[];
  risksAndDeadlines: string[];
  suggestedReply: string;
  mode: "llm" | "heuristic";
}> {
  const fallbackActionItems = extractActionItems(opts.body);
  const fallbackRisks = extractRisksAndDeadlines(opts.body);
  const firstSentences = opts.body
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 2)
    .join(" ");

  const fallbackSummary = opts.matterContext
    ? `Thread "${opts.subject}" from ${opts.sender} regarding ${opts.matterContext.name} (${opts.matterContext.client}). ${firstSentences}`
    : `Thread "${opts.subject}" from ${opts.sender}. ${firstSentences}`;

  const fallbackReply = [
    `Hi ${opts.sender.split(/[\s<@]/)[0] || "there"},`,
    "",
    `Thank you for your note regarding "${opts.subject}".`,
    opts.matterContext
      ? `We are reviewing the points raised against ${opts.matterContext.name} (${opts.matterContext.documentCount} matter file(s) checked)${fallbackActionItems[0] ? ` — specifically: ${fallbackActionItems[0]}` : ""}.`
      : `We have noted the action items${fallbackActionItems[0] ? ` (${fallbackActionItems[0]})` : ""} and will revert with our markup shortly.`,
    "",
    "Best regards,",
  ].join("\n");

  try {
    const provider = getProvider();
    if (provider.name === "stub") {
      return {
        summary: fallbackSummary,
        actionItems: fallbackActionItems,
        risksAndDeadlines: fallbackRisks,
        suggestedReply: fallbackReply,
        mode: "heuristic",
      };
    }

    const matterNote = opts.matterContext
      ? `Matter: ${opts.matterContext.name} (${opts.matterContext.client}), recent files: ${opts.matterContext.topDocuments.join(", ") || "none"}.`
      : "No matter linked.";

    const completion = await provider.complete({
      model: "default",
      maxTokens: 800,
      messages: [
        {
          role: "system",
          content:
            "You are Harvey for Outlook, an enterprise legal AI assistant. Return strict JSON with keys: summary (string), actionItems (string[]), risksAndDeadlines (string[]), suggestedReply (string). Ground every point strictly in the email and matter metadata.",
        },
        {
          role: "user",
          content: `Subject: ${opts.subject}\nFrom: ${opts.sender}\n${matterNote}\n\nEmail:\n${opts.body.slice(0, 12000)}`,
        },
      ],
    });

    const jsonMatch = completion.text.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]) as {
        summary?: string;
        actionItems?: string[];
        risksAndDeadlines?: string[];
        suggestedReply?: string;
      };
      if (parsed.summary) {
        return {
          summary: parsed.summary,
          actionItems: Array.isArray(parsed.actionItems) ? parsed.actionItems : fallbackActionItems,
          risksAndDeadlines: Array.isArray(parsed.risksAndDeadlines) ? parsed.risksAndDeadlines : fallbackRisks,
          suggestedReply: parsed.suggestedReply || fallbackReply,
          mode: "llm",
        };
      }
    }
  } catch (err) {
    logger.warn({ err }, "outlook.summarize: LLM summarization failed; using heuristic fallback");
  }

  return {
    summary: fallbackSummary,
    actionItems: fallbackActionItems,
    risksAndDeadlines: fallbackRisks,
    suggestedReply: fallbackReply,
    mode: "heuristic",
  };
}

export const outlookRoutes: FastifyPluginAsync<OutlookRoutesOptions> = async (fastify, opts) => {
  const { db } = opts;

  // POST /outlook/summarize
  fastify.post("/summarize", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const body = summarizeSchema.parse(request.body);

    let matterContext: { id: string; name: string; client: string; documentCount: number; topDocuments: string[] } | null = null;

    if (body.matterId) {
      const [m] = await db
        .select()
        .from(matter)
        .where(and(eq(matter.id, body.matterId), eq(matter.workspaceId, session.workspaceId)));
      if (!m) {
        throw new AppError(ErrorCode.NOT_FOUND, "Matter not found", 404, traceId);
      }
      const allowed = await can({
        db,
        logger,
        user: { id: session.userId, workspaceId: session.workspaceId },
        action: "read",
        resource: { type: "matter", id: m.id, workspaceId: session.workspaceId },
      });
      if (!allowed) {
        throw new AppError(ErrorCode.NOT_FOUND, "Matter not found", 404, traceId);
      }
      const docs = await db
        .select({ name: document.name })
        .from(document)
        .where(and(eq(document.matterId, m.id), eq(document.workspaceId, session.workspaceId), isNull(document.deletedAt)))
        .orderBy(desc(document.updatedAt))
        .limit(5);
      matterContext = {
        id: m.id,
        name: m.name,
        client: m.client,
        documentCount: docs.length,
        topDocuments: docs.map((d) => d.name),
      };
    }

    const { summary, actionItems, risksAndDeadlines, suggestedReply } = await summarizeEmailWithAi({
      subject: body.subject,
      sender: body.sender,
      body: body.body,
      matterContext,
    });

    await audit({
      db,
      logger,
      event: {
        workspaceId: session.workspaceId,
        actorId: session.userId,
        action: "outlook.summarized",
        resourceType: body.matterId ? "matter" : "outlook_thread",
        resourceId: body.matterId ?? undefined,
        traceId,
        payload: {
          subject: body.subject,
          matterId: body.matterId ?? null,
          actionItemCount: actionItems.length,
          riskCount: risksAndDeadlines.length,
        },
      },
    });

    return reply.send({
      summary,
      actionItems,
      risksAndDeadlines,
      matterContext,
      suggestedReply,
    });
  });

  // POST /outlook/meeting-prep
  fastify.post("/meeting-prep", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const body = meetingPrepSchema.parse(request.body);

    let referencedDocuments: Array<{ id: string; name: string; status: string }> = [];
    let matterName: string | null = null;
    let clientName: string | null = null;

    if (body.matterId) {
      const [m] = await db
        .select()
        .from(matter)
        .where(and(eq(matter.id, body.matterId), eq(matter.workspaceId, session.workspaceId)));
      if (!m) {
        throw new AppError(ErrorCode.NOT_FOUND, "Matter not found", 404, traceId);
      }
      const allowed = await can({
        db,
        logger,
        user: { id: session.userId, workspaceId: session.workspaceId },
        action: "read",
        resource: { type: "matter", id: m.id, workspaceId: session.workspaceId },
      });
      if (!allowed) {
        throw new AppError(ErrorCode.NOT_FOUND, "Matter not found", 404, traceId);
      }
      matterName = m.name;
      clientName = m.client;
      referencedDocuments = await db
        .select({ id: document.id, name: document.name, status: document.status })
        .from(document)
        .where(and(eq(document.matterId, m.id), eq(document.workspaceId, session.workspaceId), isNull(document.deletedAt)))
        .orderBy(desc(document.updatedAt))
        .limit(6);
    }

    const attendeeText = body.attendees.length > 0 ? body.attendees.join(", ") : "internal deal team";
    const brief = matterName
      ? `Prep brief for "${body.meetingTitle}" with ${attendeeText} on matter ${matterName} (${clientName}). ${referencedDocuments.length} permitted Vault document(s) linked.`
      : `Prep brief for "${body.meetingTitle}" with ${attendeeText}.`;

    const keyIssues = [
      ...(body.agenda ? extractRisksAndDeadlines(body.agenda) : []),
      ...(referencedDocuments.length > 0
        ? [`Review latest status of ${referencedDocuments[0].name} before discussing commercial sign-off.`]
        : ["No matter documents linked yet — attach a Matter to ground talking points in Vault files."]),
    ];

    const talkingPoints = [
      `Confirm scope and timeline for "${body.meetingTitle}".`,
      ...(body.agenda
        ? extractActionItems(body.agenda).map((item) => `Address agenda item: ${item}`)
        : ["Align on open commercial terms, liability caps, and next-step owners."]),
    ];

    const openQuestions = [
      "Which party holds the pen on the next turn of the agreement?",
      "Are there any external regulatory or board-approval deadlines gating signature?",
    ];

    await audit({
      db,
      logger,
      event: {
        workspaceId: session.workspaceId,
        actorId: session.userId,
        action: "outlook.meeting_prep",
        resourceType: body.matterId ? "matter" : "outlook_meeting",
        resourceId: body.matterId ?? undefined,
        traceId,
        payload: {
          meetingTitle: body.meetingTitle,
          matterId: body.matterId ?? null,
          attendeeCount: body.attendees.length,
          referencedDocumentCount: referencedDocuments.length,
        },
      },
    });

    return reply.send({
      brief,
      keyIssues,
      talkingPoints,
      openQuestions,
      referencedDocuments,
    });
  });

  // POST /outlook/save-to-vault
  fastify.post("/save-to-vault", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const body = saveToVaultSchema.parse(request.body);

    const [m] = await db
      .select()
      .from(matter)
      .where(and(eq(matter.id, body.matterId), eq(matter.workspaceId, session.workspaceId)));
    if (!m) {
      throw new AppError(ErrorCode.NOT_FOUND, "Matter not found", 404, traceId);
    }

    const allowed = await can({
      db,
      logger,
      user: { id: session.userId, workspaceId: session.workspaceId },
      action: "write",
      resource: { type: "matter", id: m.id, workspaceId: session.workspaceId },
    });
    if (!allowed) {
      throw new AppError(ErrorCode.NOT_FOUND, "Matter not found", 404, traceId);
    }

    const docId = crypto.randomUUID();
    const now = new Date();
    const safeSubject = body.subject.replace(/[^\w\s-]/g, "").trim().slice(0, 80) || "Outlook_Thread";
    const fileName = body.mode === "reply_draft" ? `Reply Draft — ${safeSubject}.txt` : `Email — ${safeSubject}.txt`;
    const fullText = [
      `Subject: ${body.subject}`,
      `From: ${body.sender}`,
      body.recipients ? `To: ${body.recipients}` : null,
      `Source: Harvey Outlook Add-in (${body.mode})`,
      "",
      body.mode === "reply_draft" && body.replyBody ? body.replyBody : body.body,
    ]
      .filter((line) => line !== null)
      .join("\n");

    const storageKey = `workspaces/${session.workspaceId}/matters/${m.id}/${docId}/v1.txt`;

    await db.transaction(async (tx) => {
      await tx.insert(document).values({
        id: docId,
        workspaceId: session.workspaceId,
        matterId: m.id,
        name: fileName,
        mime: "text/plain",
        documentType: body.mode === "reply_draft" ? "draft" : "correspondence",
        size: Buffer.byteLength(fullText, "utf8"),
        hash: crypto.createHash("sha256").update(fullText).digest("hex"),
        currentVersion: 1,
        status: "ready",
        createdAt: now,
        updatedAt: now,
      });

      await tx.insert(documentVersion).values({
        documentId: docId,
        version: 1,
        storageKey,
        extractedText: fullText,
        pageCount: 1,
        createdBy: session.userId,
        createdAt: now,
      });

      await tx.insert(chunk).values({
        documentId: docId,
        version: 1,
        page: 1,
        ord: 0,
        text: fullText,
      });

      await audit({
        db: tx,
        logger,
        event: {
          workspaceId: session.workspaceId,
          actorId: session.userId,
          action: "outlook.saved_to_vault",
          resourceType: "document",
          resourceId: docId,
          traceId,
          payload: {
            matterId: m.id,
            mode: body.mode,
            name: fileName,
          },
        },
      });
    });

    return reply.status(201).send({
      document: {
        id: docId,
        name: fileName,
        matterId: m.id,
        version: 1,
      },
    });
  });
};
