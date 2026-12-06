import assert from "node:assert/strict";
import test from "node:test";

import { FrankfurterAdapter } from "../src/modules/execution/adapters/frankfurterAdapter";
import { IpifyAdapter } from "../src/modules/execution/adapters/ipifyAdapter";
import { OpenMeteoAdapter } from "../src/modules/execution/adapters/openMeteoAdapter";
import { OpenWeatherAdapter } from "../src/modules/execution/adapters/openWeatherAdapter";
import { RestCountriesAdapter } from "../src/modules/execution/adapters/restCountriesAdapter";
import { ResponseNormalizer } from "../src/modules/execution/normalizers/responseNormalizer";
import { ProviderConfigurationService } from "../src/modules/execution/providers/providerConfigService";
import { ProviderRegistry } from "../src/modules/execution/providers/providerRegistry";

const PUBLIC_DNS = async () => [{ address: "93.184.216.34" }];

test("Provider adapters execute Open-Meteo, Frankfurter, REST Countries, ipify, and OpenWeatherMap with strict normalization", async () => {
  const configService = new ProviderConfigurationService((envName) =>
    envName === "OPENWEATHER_API_KEY" ? "owm-secret-xyz-123" : null
  );
  const registry = new ProviderRegistry();
  const normalizer = new ResponseNormalizer();

  // 1. Open-Meteo current-weather
  const omConfig = configService.getConfigOrThrow("open-meteo-weather-forecast");
  const omOp = configService.getOperationOrThrow(omConfig, "current-weather");
  const omAdapter = registry.resolveAdapterOrThrow("open-meteo", "current-weather");
  assert.ok(omAdapter instanceof OpenMeteoAdapter);

  const omExec = await omAdapter.execute(
    {
      requestId: "req_om",
      catalogSlug: omConfig.catalogSlug,
      operation: "current-weather",
      parameters: omOp.validateParams({ latitude: 28.6139, longitude: 77.209 }),
      sanitizedHeaders: {},
      consent: { allowPaidProvider: false },
      includeRaw: true,
    },
    {
      requestId: "req_om",
      config: omConfig,
      operationConfig: omOp,
      resolvedSecret: null,
      safeFetchOptions: {
        dnsLookup: PUBLIC_DNS,
        fetchImpl: async () =>
          new Response(
            JSON.stringify({
              latitude: 28.625,
              longitude: 77.25,
              timezone: "Asia/Kolkata",
              current_units: { temperature_2m: "°C", wind_speed_10m: "km/h" },
              current: {
                time: "2026-12-06T12:00",
                temperature_2m: 24.5,
                wind_speed_10m: 9.2,
              },
            }),
            { status: 200, headers: { "content-type": "application/json" } }
          ),
      },
    }
  );

  const normalizedOm = normalizer.normalizeSuccess({
    requestId: "req_om",
    providerSlug: "open-meteo",
    catalogSlug: omConfig.catalogSlug,
    operation: "current-weather",
    accessType: "PUBLIC_NO_KEY",
    authenticationType: "NONE",
    executedAt: new Date("2026-12-06T12:00:00.000Z"),
    durationMs: 42,
    result: omExec,
  });
  assert.equal(normalizedOm.success, true);
  assert.equal(normalizedOm.data.temperature, 24.5);
  assert.equal(normalizedOm.data.relativeHumidity, null); // missing optional preserved as null
  assert.equal(normalizedOm.meta.cached, false);

  // 2. Frankfurter latest-rates
  const ffConfig = configService.getConfigOrThrow("frankfurter-latest-rates");
  const ffOp = configService.getOperationOrThrow(ffConfig, "latest-rates");
  const ffAdapter = registry.resolveAdapterOrThrow("frankfurter", "latest-rates");
  assert.ok(ffAdapter instanceof FrankfurterAdapter);
  const ffExec = await ffAdapter.execute(
    {
      requestId: "req_ff",
      catalogSlug: ffConfig.catalogSlug,
      operation: "latest-rates",
      parameters: ffOp.validateParams({ base: "USD", symbols: "EUR,GBP" }),
      sanitizedHeaders: {},
      consent: { allowPaidProvider: false },
    },
    {
      requestId: "req_ff",
      config: ffConfig,
      operationConfig: ffOp,
      resolvedSecret: null,
      safeFetchOptions: {
        dnsLookup: PUBLIC_DNS,
        fetchImpl: async () =>
          new Response(
            JSON.stringify({
              base: "USD",
              date: "2026-12-05",
              rates: { EUR: 0.94, GBP: 0.79 },
            }),
            { status: 200, headers: { "content-type": "application/json" } }
          ),
      },
    }
  );
  assert.equal(ffExec.normalizedData.baseCurrency, "USD");
  assert.equal(ffExec.normalizedData.currencyCount, 2);

  // 3. REST Countries lookup
  const rcConfig = configService.getConfigOrThrow("rest-countries-all");
  const rcOp = configService.getOperationOrThrow(rcConfig, "country-by-code");
  const rcAdapter = registry.resolveAdapterOrThrow("rest-countries", "country-by-code");
  assert.ok(rcAdapter instanceof RestCountriesAdapter);
  const rcExec = await rcAdapter.execute(
    {
      requestId: "req_rc",
      catalogSlug: rcConfig.catalogSlug,
      operation: "country-by-code",
      parameters: rcOp.validateParams({ code: "DE" }),
      sanitizedHeaders: {},
      consent: { allowPaidProvider: false },
    },
    {
      requestId: "req_rc",
      config: rcConfig,
      operationConfig: rcOp,
      resolvedSecret: null,
      safeFetchOptions: {
        dnsLookup: PUBLIC_DNS,
        fetchImpl: async () =>
          new Response(
            JSON.stringify([
              {
                name: { common: "Germany", official: "Federal Republic of Germany" },
                cca2: "DE",
                cca3: "DEU",
                capital: ["Berlin"],
                region: "Europe",
                population: 83240525,
              },
            ]),
            { status: 200, headers: { "content-type": "application/json" } }
          ),
      },
    }
  );
  assert.equal(rcExec.normalizedData.iso2, "DE");
  assert.equal(rcExec.normalizedData.capital, "Berlin");

  // 4. ipify public-ip-lookup
  const ipConfig = configService.getConfigOrThrow("ipify-public-ip");
  const ipOp = configService.getOperationOrThrow(ipConfig, "public-ip-lookup");
  const ipAdapter = registry.resolveAdapterOrThrow("ipify", "public-ip-lookup");
  assert.ok(ipAdapter instanceof IpifyAdapter);
  const ipExec = await ipAdapter.execute(
    {
      requestId: "req_ip",
      catalogSlug: ipConfig.catalogSlug,
      operation: "public-ip-lookup",
      parameters: ipOp.validateParams({}),
      sanitizedHeaders: {},
      consent: { allowPaidProvider: false },
    },
    {
      requestId: "req_ip",
      config: ipConfig,
      operationConfig: ipOp,
      resolvedSecret: null,
      safeFetchOptions: {
        dnsLookup: PUBLIC_DNS,
        fetchImpl: async () =>
          new Response(JSON.stringify({ ip: "203.0.113.10" }), {
            status: 200,
            headers: { "content-type": "application/json" },
          }),
      },
    }
  );
  assert.equal(ipExec.normalizedData.egressIp, "203.0.113.10");

  // 5. OpenWeatherMap secret injection & missing credential handling
  const owConfig = configService.getConfigOrThrow("openweathermap-current-weather");
  const owOp = configService.getOperationOrThrow(owConfig, "current-weather-by-city");
  const owAdapter = registry.resolveAdapterOrThrow(
    "openweathermap",
    "current-weather-by-city"
  );
  assert.ok(owAdapter instanceof OpenWeatherAdapter);

  let capturedUrl = "";
  const owExec = await owAdapter.execute(
    {
      requestId: "req_ow",
      catalogSlug: owConfig.catalogSlug,
      operation: "current-weather-by-city",
      parameters: owOp.validateParams({ city: "London" }),
      sanitizedHeaders: {},
      consent: { allowPaidProvider: false },
    },
    {
      requestId: "req_ow",
      config: owConfig,
      operationConfig: owOp,
      resolvedSecret: configService.resolveCredentialOrThrow(owConfig),
      safeFetchOptions: {
        dnsLookup: PUBLIC_DNS,
        fetchImpl: async (input) => {
          capturedUrl = String(input);
          return new Response(
            JSON.stringify({
              name: "London",
              sys: { country: "GB" },
              main: { temp: 11.4, humidity: 78 },
            }),
            { status: 200, headers: { "content-type": "application/json" } }
          );
        },
      },
    }
  );
  assert.ok(capturedUrl.includes("appid=owm-secret-xyz-123"));
  assert.equal(owExec.normalizedData.location, "London");

  const unconfigured = new ProviderConfigurationService(() => null);
  assert.throws(
    () => unconfigured.resolveCredentialOrThrow(owConfig),
    (err: { code?: string }) => err.code === "PROVIDER_NOT_CONFIGURED"
  );

  // 6. Malformed JSON & Unsupported Operations & Strict Parameter validation
  await assert.rejects(
    () =>
      ipAdapter.execute(
        {
          requestId: "req_badjson",
          catalogSlug: ipConfig.catalogSlug,
          operation: "public-ip-lookup",
          parameters: {},
          sanitizedHeaders: {},
          consent: { allowPaidProvider: false },
        },
        {
          requestId: "req_badjson",
          config: ipConfig,
          operationConfig: ipOp,
          resolvedSecret: null,
          safeFetchOptions: {
            dnsLookup: PUBLIC_DNS,
            fetchImpl: async () =>
              new Response("{not-json", {
                status: 200,
                headers: { "content-type": "application/json" },
              }),
          },
        }
      ),
    (err: { code?: string }) => err.code === "PROVIDER_INVALID_RESPONSE"
  );

  assert.throws(
    () => omOp.validateParams({ latitude: 20, longitude: 30, extraHack: "bad" }),
    (err: { code?: string }) => err.code === "INVALID_PARAMETERS"
  );

  assert.throws(
    () => registry.resolveAdapterOrThrow("open-meteo", "unknown-operation"),
    (err: { code?: string }) => err.code === "UNSUPPORTED_OPERATION"
  );
});
