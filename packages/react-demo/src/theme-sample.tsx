import { BarChart, KaiChartsProvider, LineChart, RankingList, RingChart } from 'kai-charts-react';
import { CITIZENS_BY_STATE, LINE_SAMPLE, NO_DATA, PROCEDURES_BY_DAY, RINGS } from './sample-data';

/** The showcase switches, passed down so the samples react like every other card. */
export interface ThemeSampleProps {
  loading?: boolean;
  empty?: boolean;
  showTable?: boolean;
}

/** The same small dashboard, to compare themes («Temas» block). */
export function ThemeSample({
  loading = false,
  empty = false,
  showTable = false,
}: ThemeSampleProps) {
  return (
    <div className="stack theme-sample">
      <BarChart
        categories={PROCEDURES_BY_DAY.categories}
        series={empty ? NO_DATA : PROCEDURES_BY_DAY.series}
        height={200}
        label="Trámites por día"
        loading={loading}
        showTable={showTable}
      />
      <LineChart
        categories={LINE_SAMPLE.categories}
        series={empty ? NO_DATA : LINE_SAMPLE.series}
        height={200}
        label="Tendencia"
        loading={loading}
        showTable={showTable}
      />
      <RankingList
        items={empty ? [] : CITIZENS_BY_STATE}
        limit={4}
        label="Ciudadanos por estado"
        loading={loading}
      />
      <RingChart
        items={empty ? [] : RINGS}
        centerLabel="Avance"
        centerValue="72%"
        size={150}
        loading={loading}
      />
    </div>
  );
}

/** The same dashboard under `<KaiChartsProvider config={{ theme: 'soft' }}>`. */
export function SoftThemeSample(props: ThemeSampleProps) {
  return (
    <KaiChartsProvider config={{ theme: 'soft' }}>
      <ThemeSample {...props} />
    </KaiChartsProvider>
  );
}
