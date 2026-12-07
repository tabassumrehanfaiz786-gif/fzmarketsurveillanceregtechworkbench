export type MarketPoint = {
  time: number;
  spotMid: number | null;
  spotSpreadBps: number | null;
  perpMid: number | null;
  perpSpreadBps: number | null;
  coinbaseMid: number | null;
};

export type QuoteActivity = {
  quotePackets: number;
  tradePrints: number;
  ratio: number | null;
};

export type SurveillanceMetrics = QuoteActivity & {
  vpin: number | null;
  branching: number | null;
  return60sPct: number | null;
  spotPerpBasisBps: number | null;
  referenceDeviationPct: number | null;
  coinbaseDeviationPct: number | null;
  spreadExpansionRatio: number | null;
};

export type AssessmentStatus = "triggered" | "watch" | "context_only" | "unavailable" | "clear";

export type AbuseTypologyId =
  | "spoofing-layering"
  | "quote-stuffing"
  | "wash-trading"
  | "momentum-ignition"
  | "marking-close"
  | "ramping"
  | "squeeze-corner"
  | "front-running"
  | "latency-arbitrage"
  | "oracle-collateral";

export const ABUSE_TYPOLOGIES: {
  id: AbuseTypologyId;
  label: string;
  legalBasis: string;
  needs: string;
}[] = [
  { id: "spoofing-layering", label: "Spoofing & layering", legalBasis: "UK MAR Article 12; Annex I indicators", needs: "Order-level submissions, cancellations, executions, and reliable participant linkage." },
  { id: "quote-stuffing", label: "Quote stuffing", legalBasis: "UK MAR Article 12; MiFID II RTS 6 control context", needs: "Order-level message and execution records; this screen shows only public depth-message activity." },
  { id: "wash-trading", label: "Wash trading", legalBasis: "UK MAR Article 12; Annex I indicators", needs: "Participant/account linkage to establish common beneficial control." },
  { id: "momentum-ignition", label: "Momentum ignition / cascade", legalBasis: "UK MAR Article 12; Annex I indicators", needs: "Price movement and clustered public prints; neither establishes intent or manipulation." },
  { id: "marking-close", label: "Marking the close", legalBasis: "UK MAR Article 12; Annex I indicators", needs: "A defined closing auction, order-level activity, and relevant instrument/venue context." },
  { id: "ramping", label: "Ramping / pump-and-dump", legalBasis: "UK MAR Article 12; Annex I indicators", needs: "Price/volume context plus evidence of coordinated activity and intent." },
  { id: "squeeze-corner", label: "Abusive squeeze / corner", legalBasis: "UK MAR Article 12; Annex I indicators", needs: "Position concentration, deliverable supply, and participant-level holdings." },
  { id: "front-running", label: "Front-running / informed-flow concern", legalBasis: "UK MAR Articles 8 and 14 where inside information is involved", needs: "Identity, information access, order chronology, and evidence connecting the events." },
  { id: "latency-arbitrage", label: "Latency-arbitrage pattern", legalBasis: "MiFID II Article 27 best-execution context; not market abuse by itself", needs: "Synchronized venue clocks, order/ execution timestamps, and comparable market-data feeds." },
  { id: "oracle-collateral", label: "Oracle / collateral price dislocation", legalBasis: "Market-manipulation and cryptoasset-market integrity context; scope depends on the instrument", needs: "An actual oracle, collateral positions, and venue-specific evidence; this screen uses spot/perpetual prices only." },
];

export type TypologyAssessment = {
  id: AbuseTypologyId;
  label: string;
  legalBasis: string;
  needs: string;
  status: AssessmentStatus;
  score: number | null;
  explanation: string;
};

export function quoteTradeActivityProxy(
  quoteTimes: number[],
  tradeTimes: number[],
  now: number,
  windowMs = 60_000,
): QuoteActivity {
  const start = now - windowMs;
  const quotePackets = quoteTimes.filter((time) => time >= start && time <= now).length;
  const tradePrints = tradeTimes.filter((time) => time >= start && time <= now).length;
  return { quotePackets, tradePrints, ratio: quotePackets > 0 && tradePrints > 0 ? quotePackets / tradePrints : null };
}

function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const ordered = [...values].sort((a, b) => a - b);
  const middle = Math.floor(ordered.length / 2);
  const low = ordered[middle - 1];
  const high = ordered[middle];
  if (high === undefined) return null;
  return low === undefined ? high : (low + high) / 2;
}

export function deriveCrossVenueReadings(history: MarketPoint[], now: number): Pick<SurveillanceMetrics, "return60sPct" | "spotPerpBasisBps" | "referenceDeviationPct" | "coinbaseDeviationPct" | "spreadExpansionRatio"> {
  const recent = history.filter((point) => point.time >= now - 60_000 && point.time <= now);
  const firstSpot = recent.find((point) => point.spotMid != null && point.time <= now - 30_000)?.spotMid ?? null;
  const lastSpot = [...recent].reverse().find((point) => point.spotMid != null)?.spotMid ?? null;
  const current = [...recent].reverse().find((point) => point.spotMid != null && point.perpMid != null);
  const currentCoinbase = [...recent].reverse().find((point) => point.spotMid != null && point.coinbaseMid != null);
  const baseline = median(recent.slice(0, -1).map((point) => point.spotSpreadBps).filter((value): value is number => value != null && value > 0));
  const currentSpread = [...recent].reverse().find((point) => point.spotSpreadBps != null && point.spotSpreadBps > 0)?.spotSpreadBps ?? null;
  const spotPerpBasisBps = current?.spotMid && current.perpMid
    ? ((current.perpMid - current.spotMid) / current.spotMid) * 10_000
    : null;
  const referenceDeviationPct = current?.spotMid && current.perpMid
    ? (Math.abs(current.perpMid - current.spotMid) / current.spotMid) * 100
    : null;
  const coinbaseDeviationPct = currentCoinbase?.spotMid && currentCoinbase.coinbaseMid
    ? (Math.abs(currentCoinbase.coinbaseMid - currentCoinbase.spotMid) / currentCoinbase.spotMid) * 100
    : null;

  return {
    return60sPct: firstSpot && lastSpot ? ((lastSpot - firstSpot) / firstSpot) * 100 : null,
    spotPerpBasisBps,
    referenceDeviationPct,
    coinbaseDeviationPct,
    spreadExpansionRatio: baseline && currentSpread ? currentSpread / baseline : null,
  };
}

export function createSurveillanceMetrics(input: {
  activity: QuoteActivity;
  vpin: number | null;
  branching: number | null;
  history: MarketPoint[];
  now: number;
}): SurveillanceMetrics {
  return {
    ...input.activity,
    vpin: input.vpin,
    branching: input.branching,
    ...deriveCrossVenueReadings(input.history, input.now),
  };
}

export function assessAbuseTypologies(metrics: SurveillanceMetrics): TypologyAssessment[] {
  const statusById: Record<AbuseTypologyId, Omit<TypologyAssessment, "id" | "label" | "legalBasis" | "needs">> = {
    "spoofing-layering": { status: "unavailable", score: null, explanation: "Not assessable from anonymous aggregate depth and public trades." },
    "quote-stuffing": metrics.ratio == null
      ? { status: "unavailable", score: null, explanation: "Insufficient public quote-packet and trade-print observations for a ratio." }
      : metrics.ratio > 50
        ? { status: "triggered", score: Math.min(1, metrics.ratio / 100), explanation: `Public depth-message / trade-print proxy is ${metrics.ratio.toFixed(1)}:1 (>50:1 research threshold); this is not exchange OTR.` }
        : { status: "clear", score: null, explanation: `Proxy is ${metrics.ratio.toFixed(1)}:1; no prototype threshold crossed. This is not exchange OTR.` },
    "wash-trading": { status: "unavailable", score: null, explanation: "Public feeds do not expose beneficial-owner or account linkage." },
    "momentum-ignition": metrics.branching == null || metrics.return60sPct == null
      ? { status: "unavailable", score: null, explanation: "Waiting for a rolling Hawkes estimate and one-minute spot-price context." }
      : metrics.branching >= 0.85 && Math.abs(metrics.return60sPct) > 0
        ? { status: "triggered", score: Math.min(1, metrics.branching), explanation: `Clustered prints (n=${metrics.branching.toFixed(2)}) coincide with a ${metrics.return60sPct.toFixed(3)}% one-minute move; not evidence of intent.` }
        : metrics.branching >= 0.4
          ? { status: "watch", score: metrics.branching, explanation: `Elevated event clustering (n=${metrics.branching.toFixed(2)}); price/intent confirmation is not established.` }
          : { status: "clear", score: null, explanation: "No elevated event-clustering indicator in the current window." },
    "marking-close": { status: "unavailable", score: null, explanation: "No defined closing-auction window or order-level records are available for this 24/7 crypto feed." },
    ramping: metrics.vpin == null || metrics.return60sPct == null
      ? { status: "unavailable", score: null, explanation: "Waiting for flow-toxicity and price context; these alone would not establish ramping." }
      : metrics.vpin > 0.5 && Math.abs(metrics.return60sPct) > 0
        ? { status: "context_only", score: Math.min(1, metrics.vpin), explanation: `VPIN ${metrics.vpin.toFixed(2)} and a ${metrics.return60sPct.toFixed(3)}% move are contextual indicators only; coordination and intent are not observable.` }
        : { status: "clear", score: null, explanation: "No combined flow/price context indicator in the current window." },
    "squeeze-corner": { status: "unavailable", score: null, explanation: "Participant positions, concentration, and deliverable supply are not present in public trade feeds." },
    "front-running": metrics.vpin != null && metrics.vpin > 0.5
      ? { status: "context_only", score: Math.min(1, metrics.vpin), explanation: `VPIN ${metrics.vpin.toFixed(2)} indicates imbalanced flow only; it cannot identify insider dealing or front-running.` }
      : { status: "unavailable", score: null, explanation: "No identity, information-access, or order-chronology evidence is available." },
    "latency-arbitrage": { status: "unavailable", score: null, explanation: "Browser/public-feed timestamps are not synchronized execution records or co-located latency measurements." },
    "oracle-collateral": metrics.referenceDeviationPct == null
      ? { status: "unavailable", score: null, explanation: "Waiting for synchronized Binance spot and perpetual quotes." }
      : metrics.referenceDeviationPct >= 3.5
        ? { status: "triggered", score: Math.min(1, metrics.referenceDeviationPct / 7), explanation: `Spot/perpetual reference-price gap is ${metrics.referenceDeviationPct.toFixed(2)}% (3.5% research collar); no oracle or collateral data is available.` }
        : { status: "clear", score: null, explanation: `Spot/perpetual gap is ${metrics.referenceDeviationPct.toFixed(2)}%; the 3.5% research collar is not crossed.` },
  };

  return ABUSE_TYPOLOGIES.map((typology) => ({ ...typology, ...statusById[typology.id] }));
}