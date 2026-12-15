import { BarChart, KaiChartsProvider, LineChart, RankingList, RingChart } from 'kai-charts-react';
import { CITIZENS_BY_STATE, LINE_SAMPLE, PROCEDURES_BY_DAY, RINGS } from './sample-data';

/** The same small dashboard, to compare themes («Temas» block). */
export function ThemeSample() {
  return (
    <div className="stack theme-sample">
      <BarChart
        categories={PROCEDURES_BY_DAY.categories}
        series={PROCEDURES_BY_DAY.series}
        height={200}
        label="Trámites por día"
      />
      <LineChart
        categories={LINE_SAMPLE.categories}
        series={LINE_SAMPLE.series}
        height={200}
        label="Tendencia"
      />
      <RankingList items={CITIZENS_BY_STATE} limit={4} label="Ciudadanos por estado" />
      <RingChart items={RINGS} centerLabel="Avance" centerValue="72%" size={150} />
    </div>
  );
}

/** The same dashboard under `<KaiChartsProvider config={{ theme: 'soft' }}>`. */
export function SoftThemeSample() {
  return (
    <KaiChartsProvider config={{ theme: 'soft' }}>
      <ThemeSample />
    </KaiChartsProvider>
  );
}
