export interface ProviderCredentialGuide {
  providerSlug: string;
  officialSignupUrl: string | null;
  keyAcquisitionInstructions: string;
  pricingUnit: string | null;
  paidPlanSummary: string | null;
  commercialUseAllowed: boolean | null;
  sdkSupport: string[];
}

export const VERIFIED_PROVIDER_GUIDES: Record<string, ProviderCredentialGuide> = {
  "open-meteo": {
    providerSlug: "open-meteo",
    officialSignupUrl: "https://open-meteo.com/en/docs",
    keyAcquisitionInstructions:
      "No registration or API key required for non-commercial usage (attribution CC-BY 4.0). Commercial deployments require a customer-api subscription.",
    pricingUnit: "per_month",
    paidPlanSummary: "Commercial API plans available via Open-Meteo customer portal.",
    commercialUseAllowed: false,
    sdkSupport: ["REST / HTTP", "TypeScript (official openmeteo)", "Python"],
  },
  openweathermap: {
    providerSlug: "openweathermap",
    officialSignupUrl: "https://home.openweathermap.org/users/sign_up",
    keyAcquisitionInstructions:
      "Create an OpenWeatherMap account, navigate to My API Keys in your dashboard, and generate an appid key (activation may take a few minutes).",
    pricingUnit: "per_month",
    paidPlanSummary: "Startup ($40/mo), Developer, Professional, and Enterprise tiers.",
    commercialUseAllowed: null,
    sdkSupport: ["REST / HTTP"],
  },
  "nws-weather": {
    providerSlug: "nws-weather",
    officialSignupUrl: "https://www.weather.gov/documentation/services-web-api",
    keyAcquisitionInstructions:
      "No API key or account signup required. Include a unique User-Agent identifying your app and contact email.",
    pricingUnit: null,
    paidPlanSummary: null,
    commercialUseAllowed: true,
    sdkSupport: ["REST / HTTP"],
  },
  frankfurter: {
    providerSlug: "frankfurter",
    officialSignupUrl: "https://frankfurter.dev/",
    keyAcquisitionInstructions:
      "No API key or registration required. Publicly accessible ECB reference rates API.",
    pricingUnit: null,
    paidPlanSummary: null,
    commercialUseAllowed: true,
    sdkSupport: ["REST / HTTP"],
  },
  "rest-countries": {
    providerSlug: "rest-countries",
    officialSignupUrl: "https://restcountries.com/",
    keyAcquisitionInstructions:
      "No API key or registration required. Public community dataset endpoint.",
    pricingUnit: null,
    paidPlanSummary: null,
    commercialUseAllowed: true,
    sdkSupport: ["REST / HTTP"],
  },
  ipify: {
    providerSlug: "ipify",
    officialSignupUrl: "https://www.ipify.org/",
    keyAcquisitionInstructions:
      "No API key required for standard public IPv4/IPv6 lookup on api.ipify.org.",
    pricingUnit: null,
    paidPlanSummary: "Separate GeoIP product uses paid subscription keys.",
    commercialUseAllowed: true,
    sdkSupport: ["REST / HTTP"],
  },
  "osm-nominatim": {
    providerSlug: "osm-nominatim",
    officialSignupUrl: "https://operations.osmfoundation.org/policies/nominatim/",
    keyAcquisitionInstructions:
      "No API key issued. Identify your app using a descriptive User-Agent header and keep traffic within 1 request/second.",
    pricingUnit: null,
    paidPlanSummary: null,
    commercialUseAllowed: null,
    sdkSupport: ["REST / HTTP"],
  },
  "spaceflight-news-api": {
    providerSlug: "spaceflight-news-api",
    officialSignupUrl: "https://api.spaceflightnewsapi.net/v4/docs/",
    keyAcquisitionInstructions:
      "No API key required. Respect non-abusive community request limits.",
    pricingUnit: null,
    paidPlanSummary: null,
    commercialUseAllowed: null,
    sdkSupport: ["REST / HTTP"],
  },
  "hacker-news": {
    providerSlug: "hacker-news",
    officialSignupUrl: "https://github.com/HackerNews/API",
    keyAcquisitionInstructions:
      "No API key required. Public read-only Firebase JSON endpoints.",
    pricingUnit: null,
    paidPlanSummary: null,
    commercialUseAllowed: null,
    sdkSupport: ["REST / HTTP"],
  },
  "world-bank": {
    providerSlug: "world-bank",
    officialSignupUrl: "https://datahelpdesk.worldbank.org/knowledgebase/topics/125589",
    keyAcquisitionInstructions:
      "No API key required for public World Bank open datasets.",
    pricingUnit: null,
    paidPlanSummary: null,
    commercialUseAllowed: true,
    sdkSupport: ["REST / HTTP", "Python (wbgapi)"],
  },
  openai: {
    providerSlug: "openai",
    officialSignupUrl: "https://platform.openai.com/signup",
    keyAcquisitionInstructions:
      "Sign up at platform.openai.com, add billing credits, and create a Project Secret Key under Dashboard -> API Keys.",
    pricingUnit: "per_1m_tokens",
    paidPlanSummary: "Usage-based per-token billing varying by model tier.",
    commercialUseAllowed: true,
    sdkSupport: ["Node.js / TypeScript", "Python", ".NET", "Go", "Java"],
  },
  "hugging-face": {
    providerSlug: "hugging-face",
    officialSignupUrl: "https://huggingface.co/join",
    keyAcquisitionInstructions:
      "Create a Hugging Face account and generate a fine-grained User Access Token under Settings -> Access Tokens.",
    pricingUnit: "per_request_or_compute",
    paidPlanSummary: "PRO ($9/mo) & pay-as-you-go pass-through inference billing.",
    commercialUseAllowed: true,
    sdkSupport: ["Node.js (@huggingface/inference)", "Python (huggingface_hub)"],
  },
  github: {
    providerSlug: "github",
    officialSignupUrl: "https://github.com/signup",
    keyAcquisitionInstructions:
      "Create a GitHub account, go to Settings -> Developer settings -> Personal access tokens, and mint a fine-grained read token.",
    pricingUnit: "per_seat_or_plan",
    paidPlanSummary: "GitHub Free (5,000 req/hr authenticated), Team, and Enterprise plans.",
    commercialUseAllowed: true,
    sdkSupport: ["Octokit (JS/TS, .NET, Ruby)", "Go (go-github)"],
  },
  resend: {
    providerSlug: "resend",
    officialSignupUrl: "https://resend.com/signup",
    keyAcquisitionInstructions:
      "Register at resend.com, verify a sending domain, and create an API key under API Keys -> Create API Key.",
    pricingUnit: "per_month",
    paidPlanSummary: "Free (3,000 emails/mo), Pro ($20/mo+), Scale plans.",
    commercialUseAllowed: true,
    sdkSupport: ["Node.js", "Python", "Go", "Ruby", "PHP", "Rust", "Java"],
  },
  stripe: {
    providerSlug: "stripe",
    officialSignupUrl: "https://dashboard.stripe.com/register",
    keyAcquisitionInstructions:
      "Register a Stripe account, navigate to Developers -> API keys, and create a restricted or secret key.",
    pricingUnit: "per_transaction",
    paidPlanSummary: "Pay-as-you-go percentage + fixed fee per successful transaction.",
    commercialUseAllowed: true,
    sdkSupport: ["Node.js", "Python", "Go", "Ruby", "Java", ".NET", "PHP"],
  },
  deepl: {
    providerSlug: "deepl",
    officialSignupUrl: "https://www.deepl.com/pro-api",
    keyAcquisitionInstructions:
      "Sign up for DeepL API Free or API Pro and copy your Authentication Key from Account -> API Keys.",
    pricingUnit: "per_character",
    paidPlanSummary: "DeepL API Pro monthly subscription + per-million-character usage.",
    commercialUseAllowed: true,
    sdkSupport: ["Node.js", "Python", "Java", ".NET", "Go", "PHP"],
  },
  coingecko: {
    providerSlug: "coingecko",
    officialSignupUrl: "https://www.coingecko.com/en/developers/dashboard",
    keyAcquisitionInstructions:
      "Sign up on CoinGecko Developer Dashboard and create a Demo API key (header: x-cg-demo-api-key).",
    pricingUnit: "per_month",
    paidPlanSummary: "Paid monthly Analyst, Lite, Pro, and Enterprise tiers.",
    commercialUseAllowed: null,
    sdkSupport: ["REST / HTTP"],
  },
};

export function getProviderCredentialGuide(
  providerSlug: string
): ProviderCredentialGuide | null {
  return VERIFIED_PROVIDER_GUIDES[providerSlug] ?? null;
}
