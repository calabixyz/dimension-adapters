import { FetchOptions, FetchResultVolume, SimpleAdapter } from "../../adapters/types";
import { CHAIN } from "../../helpers/chains";
import fetchURL from "../../utils/fetchURL";

const DAILY_STATS_URL = "https://api.calabi.xyz/v1/stats/daily";

interface DailyStatsDay {
  startTime: number;
  endTime: number;
  volume: string;
  tradeCount: number;
  openInterestNotional: string | null;
}

interface DailyStatsResponse {
  days: DailyStatsDay[];
}

const fetch = async (options: FetchOptions): Promise<FetchResultVolume> => {
  const startMs = options.startOfDay * 1000;
  const response: DailyStatsResponse = await fetchURL(
    `${DAILY_STATS_URL}?startTime=${startMs}&endTime=${startMs}&limit=1`
  );
  if (!Array.isArray(response?.days)) {
    throw new Error(`Calabi: invalid /v1/stats/daily response for ${options.dateString}`);
  }
  const day = response.days.find((d) => d.startTime === startMs);
  if (!day) {
    return { dailyVolume: 0 };
  }
  const dailyVolume = Number(day.volume);
  if (!Number.isFinite(dailyVolume)) {
    throw new Error(`Calabi: non-numeric volume ${day.volume} for ${options.dateString}`);
  }
  return { dailyVolume };
};

const adapter: SimpleAdapter = {
  version: 1, // API serves fixed UTC-day aggregates
  fetch,
  chains: [CHAIN.CALABI],
  start: "2026-11-21",
};

export default adapter;