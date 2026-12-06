import { FrankfurterAdapter } from "../adapters/frankfurterAdapter";
import { IpifyAdapter } from "../adapters/ipifyAdapter";
import { OpenMeteoAdapter } from "../adapters/openMeteoAdapter";
import { OpenWeatherAdapter } from "../adapters/openWeatherAdapter";
import { RestCountriesAdapter } from "../adapters/restCountriesAdapter";
import { executionError } from "../errors/executionErrors";
import type { ProviderAdapter } from "../types/executionTypes";

export class ProviderRegistry {
  private readonly adapters = new Map<string, ProviderAdapter>();

  constructor(customAdapters?: ProviderAdapter[]) {
    const defaults: ProviderAdapter[] = customAdapters ?? [
      new OpenMeteoAdapter(),
      new FrankfurterAdapter(),
      new RestCountriesAdapter(),
      new IpifyAdapter(),
      new OpenWeatherAdapter(),
    ];

    for (const adapter of defaults) {
      this.adapters.set(adapter.providerSlug, adapter);
    }
  }

  public resolveAdapterOrThrow(
    providerSlug: string,
    operation: string
  ): ProviderAdapter {
    const adapter = this.adapters.get(providerSlug);
    if (!adapter) {
      throw executionError(
        400,
        "UNSUPPORTED_OPERATION",
        `No verified provider execution adapter registered for "${providerSlug}"`
      );
    }
    if (!adapter.supports(operation)) {
      throw executionError(
        400,
        "UNSUPPORTED_OPERATION",
        `Provider adapter "${providerSlug}" does not support operation "${operation}"`
      );
    }
    return adapter;
  }

  public listRegisteredProviderSlugs(): string[] {
    return [...this.adapters.keys()];
  }
}
