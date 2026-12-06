import { ApiError } from "../../../utils/ApiError";
import type { DiscoverySourceAdapter } from "../types/discoveryTypes";
import { ApisGuruAdapter } from "./apisGuruAdapter";
import {
  ManualDatasetAdapter,
  OfficialOpenApiAdapter,
} from "./officialDocsAdapter";
import { PublicApisMarkdownAdapter } from "./publicApisMarkdownAdapter";

const ADAPTERS: Record<string, DiscoverySourceAdapter> = {
  APIS_GURU: new ApisGuruAdapter(),
  PUBLIC_APIS_MARKDOWN: new PublicApisMarkdownAdapter(),
  OPENAPI_SPEC: new OfficialOpenApiAdapter(),
  MANUAL_DATASET: new ManualDatasetAdapter(),
};

export function getDiscoveryAdapter(adapterType: string): DiscoverySourceAdapter {
  const adapter = ADAPTERS[adapterType];
  if (!adapter) {
    throw new ApiError(
      400,
      "UNSUPPORTED_DISCOVERY_ADAPTER",
      `No discovery adapter registered for "${adapterType}"`
    );
  }
  return adapter;
}
