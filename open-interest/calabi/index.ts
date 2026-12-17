import { FetchOptions, SimpleAdapter } from "../../adapters/types";
import { CHAIN } from "../../helpers/chains";
import fetchURL from "../../utils/fetchURL";

const DAILY_STATS_URL = "https://api.calabi.xyz/v1/stats/daily";
const MARKETS_URL = "https://api.calabi.xyz/v1/markets";

interface DailyStatsDay {
  startTime: number;
  openInterestNotional: string | null;
}

interface DailyStatsResponse {
  days: DailyStatsDay[];
}

interface MarketState {
  openInterestNotional: string;
}

interface MarketsResponse {
  markets: MarketState[];
}

const fetch = async (options: FetchOptions) => {
  const startMs = options.startOfDay * 1000;
  const response: DailyStatsResponse = await fetchURL(
    `${DAILY_STATS_URL}?startTime=${startMs}&endTime=${startMs}&limit=1`
  );
  if (!Array.isArray(response?.days)) {
    throw new Error(`Calabi: invalid /v1/stats/daily response for ${options.dateString}`);
  }

  const day = response.days.find((d) => d.startTime === startMs);
  if (day?.openInterestNotional !== null && day?.openInterestNotional !== undefined) {
    const openInterestAtEnd = Number(day.openInterestNotional);
    if (!Number.isFinite(openInterestAtEnd)) {
      throw new Error(
        `Calabi: non-numeric openInterestNotional ${day.openInterestNotional} for ${options.dateString}`
      );
    }
    return { openInterestAtEnd };
  }

  // Fallback for the current still-open UTC day before the 00:00 UTC snapshot is written.
  const todayStartOfDay = Math.floor(Date.now() / 86_400_000) * 86_400;
  if (options.startOfDay >= todayStartOfDay) {
    const live: MarketsResponse = await fetchURL(MARKETS_URL);
    if (!Array.isArray(live?.markets)) {
      throw new Error("Calabi: invalid /v1/markets response");
    }
    // GET /v1/markets reports two-sided OI (long + short), so divide by 2.
    const twoSidedOi = live.markets.reduce(
      (acc, market) => acc + Number(market.openInterestNotional || 0),
      0
    );
    return { openInterestAtEnd: twoSidedOi / 2 };
  }

  throw new Error(`Calabi: no closing open interest snapshot for ${options.dateString}`);
};

const adapter: SimpleAdapter = {
  version: 1, // API serves end-of-day UTC closing OI snapshots
  fetch,
  chains: [CHAIN.CALABI],
  start: "2026-11-21",
  methodology: {
    openInterestAtEnd:
      "Single-sided USD notional open interest across all Calabi perpetual markets at the end of each UTC day.",
  },
};

export default adapter;