import "dotenv/config";

import { prisma } from "../config/database";
import { createDiscoveryJobRunner } from "../modules/discovery/jobs/discoveryJobRunner";
import { createCandidateReviewService } from "../modules/discovery/services/candidateReviewService";
import { createComparisonService } from "../modules/discovery/services/comparisonService";
import { seedDiscoverySources } from "../modules/discovery/sources/discoverySourceSeed";
import { createDiscoverySourceService } from "../modules/discovery/sources/discoverySourceService";

function printJson(value: unknown): void {
  console.info(JSON.stringify(value, null, 2));
}

async function runCli(): Promise<void> {
  const [, , command, arg1, arg2] = process.argv;
  const sourceService = createDiscoverySourceService(prisma);
  const jobRunner = createDiscoveryJobRunner(prisma);
  const reviewService = createCandidateReviewService(prisma);
  const comparisonService = createComparisonService(prisma);

  switch (command) {
    case "seed-sources": {
      const result = await seedDiscoverySources(prisma);
      printJson({ ok: true, ...result });
      break;
    }
    case "list-sources": {
      const sources = await sourceService.listSources({ enabledOnly: false });
      printJson(sources);
      break;
    }
    case "run-source": {
      if (!arg1) {
        throw new Error("Usage: discoveryCli run-source <sourceSlug> [limit]");
      }
      const limit = arg2 ? Number.parseInt(arg2, 10) : 15;
      const result = await jobRunner.triggerSourceDiscovery({
        sourceSlug: arg1,
        limit: Number.isFinite(limit) ? limit : 15,
        verifyImmediately: process.argv.includes("--verify"),
      });
      printJson(result);
      break;
    }
    case "list-candidates": {
      const list = await reviewService.listCandidates({
        limit: 50,
      });
      printJson(list);
      break;
    }
    case "inspect-candidate": {
      if (!arg1) throw new Error("Usage: discoveryCli inspect-candidate <id>");
      printJson(await reviewService.inspectCandidate(arg1));
      break;
    }
    case "verify-candidate": {
      if (!arg1) throw new Error("Usage: discoveryCli verify-candidate <id>");
      printJson(await reviewService.reverifyCandidate(arg1));
      break;
    }
    case "approve-candidate": {
      if (!arg1) throw new Error("Usage: discoveryCli approve-candidate <id>");
      printJson(
        await reviewService.approveAndPublishCandidate(
          arg1,
          "internal-cli-reviewer",
          arg2
        )
      );
      break;
    }
    case "reject-candidate": {
      if (!arg1) throw new Error("Usage: discoveryCli reject-candidate <id> [reason]");
      printJson(
        await reviewService.rejectCandidate(arg1, "internal-cli-reviewer", arg2)
      );
      break;
    }
    case "compare": {
      printJson(
        await comparisonService.compareProviders({
          search: arg1,
          limit: 10,
        })
      );
      break;
    }
    default: {
      console.info(
        "Available commands: seed-sources | list-sources | run-source <slug> [limit] [--verify] | list-candidates | inspect-candidate <id> | verify-candidate <id> | approve-candidate <id> | reject-candidate <id> [reason] | compare [query]"
      );
      break;
    }
  }
}

runCli()
  .catch((err) => {
    console.error("Discovery CLI error:", err instanceof Error ? err.message : err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
