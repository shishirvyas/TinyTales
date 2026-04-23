export type AppEnvironment = "development" | "test" | "production";

export interface HealthcheckResult {
  service: string;
  status: "ok" | "degraded";
  timestamp: string;
}

export const createHealthcheckResult = (
  service: string,
  status: HealthcheckResult["status"],
): HealthcheckResult => ({
  service,
  status,
  timestamp: new Date().toISOString(),
});
