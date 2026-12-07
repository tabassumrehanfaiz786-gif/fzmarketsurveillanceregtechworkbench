import { describe, expect, it } from "vitest";
import {
  ABUSE_TYPOLOGIES,
  assessAbuseTypologies,
  createSurveillanceMetrics,
  deriveCrossVenueReadings,
  quoteTradeActivityProxy,
  type SurveillanceMetrics,
} from "./surveillance-engines";

const base: SurveillanceMetrics = {
  quotePackets: 0,
  tradePrints: 0,
  ratio: null,
  vpin: null,
  branching: null,
  return60sPct: null,
  spotPerpBasisBps: null,
  referenceDeviationPct: null,
  coinbaseDeviationPct: null,
  spreadExpansionRatio: null,
};

describe("market surveillance engines", () => {
  it("keeps the complete ten-typology legal taxonomy", () => {
    expect(ABUSE_TYPOLOGIES).toHaveLength(10);
  });

  it("calculates a rolling depth-message-to-print proxy without calling it exchange OTR", () => {
    const activity = quoteTradeActivityProxy([1000, 2000, 3000], [1000], 3000, 5000);
    expect(activity).toEqual({ quotePackets: 3, tradePrints: 1, ratio: 3 });
    expect(quoteTradeActivityProxy([1000], [], 1000).ratio).toBeNull();
    expect(quoteTradeActivityProxy([], [1000], 1000).ratio).toBeNull();
  });

  it("detects only the >50:1 prototype quote-activity proxy threshold", () => {
    const cases = assessAbuseTypologies({ ...base, quotePackets: 51, tradePrints: 1, ratio: 51 });
    expect(cases.find((item) => item.id === "quote-stuffing")?.status).toBe("triggered");
    const atLimit = assessAbuseTypologies({ ...base, quotePackets: 50, tradePrints: 1, ratio: 50 });
    expect(atLimit.find((item) => item.id === "quote-stuffing")?.status).toBe("clear");
  });

  it("flags clustered prints with a concurrent market move as an indicator, not proof", () => {
    const items = assessAbuseTypologies({ ...base, branching: 0.85, return60sPct: 0.01 });
    expect(items.find((item) => item.id === "momentum-ignition")?.status).toBe("triggered");
  });

  it("keeps VPIN as context rather than a front-running finding", () => {
    const items = assessAbuseTypologies({ ...base, vpin: 0.6 });
    expect(items.find((item) => item.id === "front-running")?.status).toBe("context_only");
  });

  it("applies the 3.5% spot/perpetual reference collar as a price-dislocation indicator", () => {
    const items = assessAbuseTypologies({ ...base, referenceDeviationPct: 3.5 });
    expect(items.find((item) => item.id === "oracle-collateral")?.status).toBe("triggered");
  });

  it("does not infer identity-dependent typologies from anonymous feeds", () => {
    const items = assessAbuseTypologies({ ...base, ratio: 100, branching: 0.9, vpin: 0.8, return60sPct: 1 });
    for (const id of ["spoofing-layering", "wash-trading", "marking-close", "squeeze-corner", "latency-arbitrage"] as const) {
      expect(items.find((item) => item.id === id)?.status).toBe("unavailable");
    }
  });

  it("derives basis, collar deviation, return, and spread expansion from live history", () => {
    const readings = deriveCrossVenueReadings([
      { time: 0, spotMid: 100, spotSpreadBps: 2, perpMid: 100, perpSpreadBps: 2, coinbaseMid: 100 },
      { time: 15_000, spotMid: 100, spotSpreadBps: 2, perpMid: 100.1, perpSpreadBps: 2, coinbaseMid: 100 },
      { time: 30_000, spotMid: 100, spotSpreadBps: 2, perpMid: 100.2, perpSpreadBps: 2, coinbaseMid: 100 },
      { time: 60_000, spotMid: 101, spotSpreadBps: 4, perpMid: 101.2, perpSpreadBps: 3, coinbaseMid: 101 },
    ], 60_000);
    expect(readings.return60sPct).toBeCloseTo(1);
    expect(readings.spotPerpBasisBps).toBeCloseTo(19.8, 1);
    expect(readings.referenceDeviationPct).toBeCloseTo(0.198, 2);
    expect(readings.coinbaseDeviationPct).toBe(0);
    expect(readings.spreadExpansionRatio).toBeCloseTo(2);
  });

  it("assembles a full metric snapshot without inventing unavailable observations", () => {
    const metrics = createSurveillanceMetrics({ activity: { quotePackets: 0, tradePrints: 0, ratio: null }, vpin: null, branching: null, history: [], now: 1 });
    expect(metrics.referenceDeviationPct).toBeNull();
    expect(metrics.ratio).toBeNull();
  });
});