import { addDays, daysBetween, toDateString } from "@/lib/dates";

const MAX_SAMPLES = 7;

function strideFor(from: Date, to: Date, maxSamples: number): number {
  return Math.max(1, Math.ceil((daysBetween(from, to) + 1) / maxSamples));
}

/**
 * Escolhe até `maxSamples` datas espaçadas no período. A cada ciclo a escolha
 * anda um dia, então depois de alguns ciclos todas as datas foram consultadas.
 */
export function sampleDates(
  from: Date,
  to: Date,
  maxSamples = MAX_SAMPLES,
  cycle = 0
): string[] {
  const lastDay = daysBetween(from, to);
  const stride = strideFor(from, to, maxSamples);
  const dates: string[] = [];
  for (let day = cycle % stride; day <= lastDay; day += stride) {
    dates.push(toDateString(addDays(from, day)));
  }
  return dates;
}

export function sampleRoundTripPairs(
  outFrom: Date,
  outTo: Date,
  retFrom: Date,
  retTo: Date,
  maxPerLeg = 3,
  cycle = 0
): Array<{ outboundDate: string; returnDate: string }> {
  // A volta só anda quando a ida completa uma volta inteira; assim todas as
  // combinações de ida e volta são consultadas em algum ciclo.
  const returnCycle = Math.floor(cycle / strideFor(outFrom, outTo, maxPerLeg));
  const outDates = sampleDates(outFrom, outTo, maxPerLeg, cycle);
  const retDates = sampleDates(retFrom, retTo, maxPerLeg, returnCycle);

  return outDates.flatMap((outboundDate) =>
    retDates
      .filter((returnDate) => returnDate >= outboundDate)
      .map((returnDate) => ({ outboundDate, returnDate }))
  );
}
