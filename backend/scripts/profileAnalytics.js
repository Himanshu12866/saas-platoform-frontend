/**
 * WorkForge — development-only, read-only analytics performance profiler.
 * Save as backend/scripts/profileAnalytics.js.
 * Run from backend/: node scripts/profileAnalytics.js YOUR_WORKSPACE_ID
 *
 * Uses the existing .env and MongoDB connection configuration, but explicitly
 * disables automatic collection/index creation for this diagnostic connection.
 * No seeding, index creation/deletion, or document writes are performed.
 * Run against a development/test database; do not expose as an API endpoint.
 */
import mongoose from "mongoose";
import { performance } from "node:perf_hooks";

const round = (value) => Math.round(value * 100) / 100;

const inspectPlan = (plan, stages = new Set(), indexes = new Set()) => {
  if (!plan || typeof plan !== "object") return { stages, indexes };

  if (typeof plan.stage === "string") stages.add(plan.stage);
  if (typeof plan.indexName === "string") indexes.add(plan.indexName);

  for (const value of Object.values(plan)) {
    if (value && typeof value === "object") {
      inspectPlan(value, stages, indexes);
    }
  }
  return { stages, indexes };
};

const summarizePlan = (name, result) => {
  const stats = result.executionStats || {};
  const { stages, indexes } = inspectPlan(result.queryPlanner?.winningPlan);

  return {
    query: name,
    stages: [...stages].join(", ") || "See raw explain",
    indexes: [...indexes].join(", ") || "(none reported)",
    returned: stats.nReturned ?? "n/a",
    docsExamined: stats.totalDocsExamined ?? "n/a",
    keysExamined: stats.totalKeysExamined ?? "n/a",
    serverMs: stats.executionTimeMillis ?? "n/a",
  };
};

async function main() {
  const workspaceId = process.argv[2];

  if (!workspaceId || !mongoose.isObjectIdOrHexString(workspaceId)) {
    console.error("Usage: node scripts/profileAnalytics.js YOUR_WORKSPACE_ID");
    process.exitCode = 1;
    return;
  }

  // Set these before dynamically importing model modules.
  mongoose.set("autoCreate", false);
  mongoose.set("autoIndex", false);

  const { env } = await import("../src/config/env.js");

  if (env.nodeEnv === "production") {
    console.error("Run this diagnostic against a development/test database only.");
    process.exitCode = 1;
    return;
  }

  try {
    await mongoose.connect(env.mongoUri, {
      serverSelectionTimeoutMS: 10000,
      autoCreate: false,
      autoIndex: false,
    });

    const { default: Workspace } = await import("../src/modules/workspace/workspace.model.js");
    const { default: Project } = await import("../src/modules/project/project.model.js");
    const { default: Task } = await import("../src/modules/task/task.model.js");
    const { default: WorkspaceMember } = await import("../src/modules/workspace/workspaceMember.model.js");
    const { getWorkspaceAnalytics } = await import("../src/modules/workspace/analytics/analytics.service.js");

    const id = new mongoose.Types.ObjectId(workspaceId);

    if (!await Workspace.exists({ _id: id })) {
      console.error("Workspace not found. Check your workspace ID and database.");
      process.exitCode = 1;
      return;
    }

    console.log("\nIndexes present in the database:");
    for (const Model of [Project, Task, WorkspaceMember]) {
      try {
        const indexes = await Model.collection.indexes();
        console.log(Model.collection.name);
        console.table(indexes.map(({ name, key, unique }) => ({
          name,
          key: JSON.stringify(key),
          unique: Boolean(unique),
        })));
      } catch (error) {
        // A newly created workspace might not have a task/project collection yet.
        if (error.code === 26) {
          console.log(Model.collection.name + ": collection not created");
        } else {
          throw error;
        }
      }
    }

    // Time the existing service exactly as it is. The first run is a warm-up;
    // the next five are measured sequentially to avoid generating a load test.
    let result;
    let start = performance.now();
    result = await getWorkspaceAnalytics(workspaceId);
    const warmupMs = round(performance.now() - start);
    const samples = [];

    for (let run = 1; run <= 5; run++) {
      start = performance.now();
      result = await getWorkspaceAnalytics(workspaceId);
      samples.push(round(performance.now() - start));
    }

    const sorted = [...samples].sort((a, b) => a - b);

    console.log("\nExisting analytics service timings (milliseconds):");
    console.table({
      warmupMs,
      minMs: sorted[0],
      medianMs: sorted[2],
      maxMs: sorted[4],
      samplesMs: samples.join(", "),
    });

    console.log("\nDataset size for this workspace:");
    console.table({
      activeProjects: result.summary.activeProjects,
      archivedProjects: result.summary.archivedProjects,
      activeTasks: result.summary.totalTasks,
      members: result.summary.totalMembers,
    });

    // Explain individual query shapes outside the analytics transaction.
    // These plans are diagnostic proxies, not the complete $lookup pipeline.
    const plans = [
      ["Active project list", Project.find({ workspaceId: id, archivedAt: null }).sort({ createdAt: -1, _id: -1 }).limit(20)],
      ["Workspace member list", WorkspaceMember.find({ workspaceId: id }).sort({ createdAt: 1 })],
    ];

    const project = await Project.findOne({ workspaceId: id, archivedAt: null })
      .select("_id")
      .lean();

    if (project) {
      const filter = { workspaceId: id, projectId: project._id, archivedAt: null };

      plans.push(
        ["Active task list", Task.find(filter).sort({ number: -1 }).limit(20)],
        ["Task lookup filter (analytics)", Task.find(filter)],
        ["Kanban board", Task.find(filter).sort({ status: 1, boardPosition: 1, number: -1 }).limit(501)]
      );
    } else {
      console.log("No active project in this workspace; skipping task plans.");
    }

    const reports = [];
    for (const [label, query] of plans) {
      const explained = await query.explain("executionStats");
      reports.push(summarizePlan(label, explained));
    }

    console.log("\nQuery plan diagnostics:");
    console.table(reports);
    console.log("\nComplete. No documents or indexes were changed.");
    console.log("Service timings include the database round trips and read transaction; they exclude browser/HTTP rendering time.");
    console.log("Small datasets and five runs are a baseline, not a production load test.");
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((error) => {
  // Avoid printing database URIs, tokens or document contents to the console.
  console.error("Profiling failed:", error?.name || "Error", error?.code || "");
  console.error("Verify your backend configuration, installed dependencies, and database access.");
  process.exitCode = 1;
});
