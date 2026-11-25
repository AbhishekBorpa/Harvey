export interface AnalyticsSnapshot {
  workspaceName: string;
  seatsTotal: number;
  seatsActive: number;
  adoptionRatePct: number;
  features: {
    assistantMessages: number;
    threads: number;
    documents: number;
    reviewTables: number;
    agentAndWorkflowRuns: number;
    citeChecks: number;
    factGraphNodes: number;
    memories: number;
  };
  powerUsers: Array<{
    id: string;
    name: string;
    email: string;
    eventCount: number;
  }>;
  underusedUsers: Array<{
    id: string;
    name: string;
    email: string;
  }>;
  groupAdoption: Array<{
    id: string;
    name: string;
    source: string;
    memberCount: number;
    eventCount: number;
  }>;
  roi: {
    totalAutomatedTasks: number;
    hourlyRateUsd: number;
    minutesPerTask: number;
    estimatedHoursSaved: number;
    estimatedValueSavedUsd: number;
  };
}

export function computeRoi(
  features: AnalyticsSnapshot["features"],
  hourlyRateUsd = 450,
  minutesPerTask = 18,
): AnalyticsSnapshot["roi"] {
  const totalAutomatedTasks =
    features.assistantMessages +
    features.agentAndWorkflowRuns +
    features.reviewTables * 5 +
    features.citeChecks * 3 +
    features.factGraphNodes;

  const estimatedHoursSaved = Math.round(((totalAutomatedTasks * minutesPerTask) / 60) * 10) / 10;
  const estimatedValueSavedUsd = Math.round(estimatedHoursSaved * hourlyRateUsd);

  return {
    totalAutomatedTasks,
    hourlyRateUsd,
    minutesPerTask,
    estimatedHoursSaved,
    estimatedValueSavedUsd,
  };
}

export function answerAnalyticsQuestion(question: string, snapshot: AnalyticsSnapshot): string {
  const q = question.toLowerCase();

  if (/\b(power\s*users?|top\s*users?|most\s*active|who\s+uses)\b/.test(q)) {
    if (snapshot.powerUsers.length === 0) {
      return `No user activity has been recorded in ${snapshot.workspaceName} yet.`;
    }
    const top = snapshot.powerUsers
      .slice(0, 5)
      .map((u, idx) => `${idx + 1}. ${u.name} (${u.email}) — ${u.eventCount} events`)
      .join("\n");
    return `Top power users in ${snapshot.workspaceName}:\n${top}`;
  }

  if (/\b(underused|inactive|low\s*adoption|group|team)\b/.test(q)) {
    const lowGroups = [...snapshot.groupAdoption]
      .sort((a, b) => a.eventCount - b.eventCount)
      .slice(0, 4)
      .map((g) => `- ${g.name}: ${g.memberCount} members, ${g.eventCount} events`)
      .join("\n");
    return (
      `Adoption overview: ${snapshot.seatsActive} active seats (${snapshot.adoptionRatePct}% active usage). ` +
      `${snapshot.underusedUsers.length} active user(s) have 0 recorded events.\n` +
      (lowGroups ? `Lowest-activity groups:\n${lowGroups}` : "No groups configured yet.")
    );
  }

  if (/\b(roi|hour|save|saved|value|cost|dollar)\b/.test(q)) {
    return (
      `Estimated ROI for ${snapshot.workspaceName}: ${snapshot.roi.estimatedHoursSaved} hours saved ` +
      `($${snapshot.roi.estimatedValueSavedUsd.toLocaleString()} at $${snapshot.roi.hourlyRateUsd}/hr) across ` +
      `${snapshot.roi.totalAutomatedTasks} automated legal tasks (${snapshot.roi.minutesPerTask} min saved/task).`
    );
  }

  const featureLines = [
    `Assistant queries: ${snapshot.features.assistantMessages} across ${snapshot.features.threads} threads`,
    `Vault documents: ${snapshot.features.documents}`,
    `Review Tables: ${snapshot.features.reviewTables}`,
    `Agent & Workflow runs: ${snapshot.features.agentAndWorkflowRuns}`,
    `Cite Checks run: ${snapshot.features.citeChecks}`,
    `Fact Graph nodes: ${snapshot.features.factGraphNodes}`,
    `Harvey Memories saved: ${snapshot.features.memories}`,
  ].join("\n- ");

  return (
    `${snapshot.workspaceName} usage summary (${snapshot.seatsActive}/${snapshot.seatsTotal} active seats, ` +
    `${snapshot.roi.estimatedHoursSaved} hrs saved):\n- ${featureLines}`
  );
}
