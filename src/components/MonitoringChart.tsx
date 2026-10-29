import RealtimeApiMonitor, { PingDataPoint } from "./RealtimeApiMonitor";

interface MonitoringChartProps {
  data: Array<{ time: string; value: number }>;
}

export default function MonitoringChart({ data }: MonitoringChartProps) {
  // Map old data shape to PingDataPoint
  const formattedData: PingDataPoint[] = data.map((d, i) => ({
    id: `point-${i}-${d.time}`,
    time: d.time,
    fullTime: d.time,
    value: d.value,
    status: d.value > 1500 ? "disconnected" : d.value > 1000 ? "degraded" : "connected",
    statusCode: d.value > 1500 ? 500 : 200,
    endpointName: "BPJS Bridging API",
    endpointPath: "/referensi",
  }));

  return (
    <RealtimeApiMonitor
      data={formattedData}
      isPaused={false}
      onTogglePause={() => {}}
      onManualPing={() => {}}
    />
  );
}
