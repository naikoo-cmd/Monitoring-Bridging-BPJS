import { useState, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import {
  Activity,
  TrendingUp,
  Clock,
  Pause,
  Play,
  RefreshCw,
  BarChart3,
  ListTree,
  ShieldCheck,
  Zap,
  AlertTriangle,
  ServerOff,
  Trash2,
} from "lucide-react";

export interface PingDataPoint {
  id: string;
  time: string;
  fullTime: string;
  value: number; // response time in ms
  status: "connected" | "degraded" | "disconnected";
  statusCode: number;
  endpointName?: string;
  endpointPath?: string;
}

interface RealtimeApiMonitorProps {
  data: PingDataPoint[];
  isPaused: boolean;
  hasCredentials?: boolean;
  onTogglePause: () => void;
  onManualPing: () => void;
  onClearHistory?: () => void;
  isLoadingPing?: boolean;
}

export default function RealtimeApiMonitor({
  data,
  isPaused,
  hasCredentials = true,
  onTogglePause,
  onManualPing,
  onClearHistory,
  isLoadingPing = false,
}: RealtimeApiMonitorProps) {
  const [activeTab, setActiveTab] = useState<"history-bars" | "latency-bars" | "stream-log">("history-bars");
  const [hoveredPoint, setHoveredPoint] = useState<PingDataPoint | null>(null);

  // Compute metrics
  const stats = useMemo(() => {
    if (data.length === 0) {
      return { avg: 0, min: 0, max: 0, p95: 0, uptime: 0, errorCount: 0, current: 0 };
    }
    const values = data.map((d) => d.value);
    const sorted = [...values].sort((a, b) => a - b);
    const avg = Math.round(values.reduce((acc, v) => acc + v, 0) / values.length);
    const min = Math.min(...values);
    const max = Math.max(...values);
    const p95Index = Math.floor(values.length * 0.95);
    const p95 = sorted[p95Index] || max;
    const errors = data.filter((d) => d.status === "disconnected" || d.statusCode >= 400).length;
    const uptime = Number(((1 - errors / data.length) * 100).toFixed(2));
    const current = data[data.length - 1]?.value || 0;

    return { avg, min, max, p95, uptime, errorCount: errors, current };
  }, [data]);

  // Color helper based on latency and status
  const getBarColor = (point: PingDataPoint) => {
    if (point.status === "disconnected" || point.statusCode >= 400) {
      return "bg-rose-500 hover:bg-rose-400 shadow-rose-500/50";
    }
    if (point.value < 600) {
      return "bg-emerald-500 hover:bg-emerald-400 shadow-emerald-500/50";
    }
    if (point.value < 1000) {
      return "bg-teal-500 hover:bg-teal-400 shadow-teal-500/50";
    }
    if (point.value < 1500) {
      return "bg-amber-500 hover:bg-amber-400 shadow-amber-500/50";
    }
    return "bg-rose-500 hover:bg-rose-400 shadow-rose-500/50";
  };

  const getStatusLabel = (point: PingDataPoint) => {
    if (point.status === "disconnected" || point.statusCode >= 400) {
      return `Error (${point.statusCode})`;
    }
    if (point.value < 600) return "Optimal (<600ms)";
    if (point.value < 1000) return "Normal (<1000ms)";
    if (point.value < 1500) return "Degraded";
    return "Critical (>1500ms)";
  };

  const maxVal = Math.max(...data.map((d) => d.value), 2000);

  return (
    <Card className="shadow-elegant border-border/80 bg-card/90 backdrop-blur-md overflow-hidden transition-all duration-300 hover:border-primary/40">
      {/* Header */}
      <CardHeader className="p-4 sm:p-6 border-b border-border/60 bg-muted/20">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3">
            <div className="relative p-2.5 rounded-xl bg-primary/10 border border-primary/20 text-primary">
              <Activity className="h-6 w-6" />
              {hasCredentials && data.length > 0 && !isPaused && (
                <span className="absolute -top-1 -right-1 flex h-3 w-3">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500"></span>
                </span>
              )}
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <CardTitle className="text-lg sm:text-xl font-bold tracking-tight text-foreground flex items-center gap-2">
                  Real-time API Monitor
                </CardTitle>
                {hasCredentials && data.length > 0 ? (
                  <Badge variant="outline" className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30 text-xs px-2 py-0.5 font-medium flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                    Live History Stream
                  </Badge>
                ) : (
                  <Badge variant="outline" className="bg-amber-500/10 text-amber-500 border-amber-500/30 text-xs px-2 py-0.5 font-medium">
                    Standby (Menunggu Kredensial)
                  </Badge>
                )}
                {isPaused && hasCredentials && (
                  <Badge variant="outline" className="bg-amber-500/10 text-amber-500 border-amber-500/30 text-xs">
                    Paused
                  </Badge>
                )}
              </div>
              <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
                {hasCredentials
                  ? "Pemantauan latensi dan status ketersediaan endpoint BPJS Kesehatan secara nyata"
                  : "Aplikasi dalam status siaga. Masukkan kredensial BPJS untuk mengaktifkan pemantauan."}
              </p>
            </div>
          </div>

          {/* Quick Actions & Tabs */}
          <div className="flex items-center gap-2 flex-wrap self-end lg:self-auto">
            {/* View Switcher */}
            <div className="flex items-center bg-muted/60 p-1 rounded-lg border border-border/70 text-xs font-medium">
              <button
                onClick={() => setActiveTab("history-bars")}
                className={`px-3 py-1.5 rounded-md transition-all flex items-center gap-1.5 ${
                  activeTab === "history-bars"
                    ? "bg-background text-foreground shadow-sm font-semibold"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <BarChart3 className="h-3.5 w-3.5" />
                <span>Bar History</span>
              </button>
              <button
                onClick={() => setActiveTab("latency-bars")}
                className={`px-3 py-1.5 rounded-md transition-all flex items-center gap-1.5 ${
                  activeTab === "latency-bars"
                    ? "bg-background text-foreground shadow-sm font-semibold"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <TrendingUp className="h-3.5 w-3.5" />
                <span>Latensi Vertikal</span>
              </button>
              <button
                onClick={() => setActiveTab("stream-log")}
                className={`px-3 py-1.5 rounded-md transition-all flex items-center gap-1.5 ${
                  activeTab === "stream-log"
                    ? "bg-background text-foreground shadow-sm font-semibold"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <ListTree className="h-3.5 w-3.5" />
                <span>Log Feed</span>
              </button>
            </div>

            {/* Pause/Play Button */}
            {hasCredentials && (
              <Button
                variant="outline"
                size="sm"
                onClick={onTogglePause}
                className="h-8 px-2.5 text-xs border-border/80 hover:bg-muted/60"
              >
                {isPaused ? <Play className="h-3.5 w-3.5 mr-1 text-emerald-500" /> : <Pause className="h-3.5 w-3.5 mr-1" />}
                {isPaused ? "Resume" : "Pause"}
              </Button>
            )}

            {/* Clear History Button */}
            {onClearHistory && data.length > 0 && (
              <Button
                variant="ghost"
                size="sm"
                onClick={onClearHistory}
                className="h-8 px-2 text-xs text-muted-foreground hover:text-rose-500 hover:bg-rose-500/10"
                title="Bersihkan riwayat monitoring yang tersimpan"
              >
                <Trash2 className="h-3.5 w-3.5 sm:mr-1" />
                <span className="hidden sm:inline">Reset</span>
              </Button>
            )}

            {/* Manual Ping */}
            <Button
              variant="default"
              size="sm"
              onClick={onManualPing}
              disabled={isLoadingPing || !hasCredentials}
              className="h-8 px-3 text-xs bg-primary hover:bg-primary/90 text-primary-foreground font-semibold shadow-sm disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 mr-1.5 ${isLoadingPing ? "animate-spin" : ""}`} />
              Ping Now
            </Button>
          </div>
        </div>
      </CardHeader>

      <CardContent className="p-4 sm:p-6 space-y-6">
        {/* KPI Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <div className="p-3 rounded-xl bg-muted/30 border border-border/60 hover:bg-muted/50 transition-colors">
            <div className="text-[11px] text-muted-foreground flex items-center gap-1 font-medium">
              <Zap className="h-3 w-3 text-emerald-500" />
              Latensi Terkini
            </div>
            <div className="text-xl font-bold font-mono text-foreground mt-1">
              {data.length > 0 ? (
                <>
                  {stats.current} <span className="text-xs text-muted-foreground font-normal">ms</span>
                </>
              ) : (
                <span className="text-muted-foreground text-sm font-normal">—</span>
              )}
            </div>
          </div>

          <div className="p-3 rounded-xl bg-muted/30 border border-border/60 hover:bg-muted/50 transition-colors">
            <div className="text-[11px] text-muted-foreground flex items-center gap-1 font-medium">
              <TrendingUp className="h-3 w-3 text-primary" />
              Rata-rata (Avg)
            </div>
            <div className="text-xl font-bold font-mono text-foreground mt-1">
              {data.length > 0 ? (
                <>
                  {stats.avg} <span className="text-xs text-muted-foreground font-normal">ms</span>
                </>
              ) : (
                <span className="text-muted-foreground text-sm font-normal">—</span>
              )}
            </div>
          </div>

          <div className="p-3 rounded-xl bg-muted/30 border border-border/60 hover:bg-muted/50 transition-colors">
            <div className="text-[11px] text-muted-foreground flex items-center gap-1 font-medium">
              <Clock className="h-3 w-3 text-blue-500" />
              P95 Latensi
            </div>
            <div className="text-xl font-bold font-mono text-foreground mt-1">
              {data.length > 0 ? (
                <>
                  {stats.p95} <span className="text-xs text-muted-foreground font-normal">ms</span>
                </>
              ) : (
                <span className="text-muted-foreground text-sm font-normal">—</span>
              )}
            </div>
          </div>

          <div className="p-3 rounded-xl bg-muted/30 border border-border/60 hover:bg-muted/50 transition-colors">
            <div className="text-[11px] text-muted-foreground flex items-center gap-1 font-medium">
              <ShieldCheck className="h-3 w-3 text-emerald-500" />
              Uptime Session
            </div>
            <div className="text-xl font-bold font-mono text-emerald-600 dark:text-emerald-400 mt-1">
              {data.length > 0 ? `${stats.uptime}%` : <span className="text-muted-foreground text-sm font-normal">—</span>}
            </div>
          </div>

          <div className="p-3 rounded-xl bg-muted/30 border border-border/60 hover:bg-muted/50 transition-colors">
            <div className="text-[11px] text-muted-foreground flex items-center gap-1 font-medium">
              <Activity className="h-3 w-3 text-teal-500" />
              Min / Max
            </div>
            <div className="text-xs font-bold font-mono text-foreground mt-2">
              {data.length > 0 ? (
                <>
                  <span className="text-emerald-500">{stats.min}ms</span> / <span className="text-amber-500">{stats.max}ms</span>
                </>
              ) : (
                <span className="text-muted-foreground font-normal">—</span>
              )}
            </div>
          </div>

          <div className="p-3 rounded-xl bg-muted/30 border border-border/60 hover:bg-muted/50 transition-colors">
            <div className="text-[11px] text-muted-foreground flex items-center gap-1 font-medium">
              <AlertTriangle className="h-3 w-3 text-rose-500" />
              Status Jaringan
            </div>
            <div className="text-xs font-bold font-mono mt-2">
              {data.length === 0 ? (
                <span className="text-muted-foreground font-normal">Belum ada data</span>
              ) : stats.errorCount === 0 ? (
                <span className="text-emerald-500 flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full bg-emerald-500"></span> 100% Sehat
                </span>
              ) : (
                <span className="text-rose-500 flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full bg-rose-500"></span> {stats.errorCount} Error
                </span>
              )}
            </div>
          </div>
        </div>

        {/* TAB 1: REAL-TIME STATUS BAR HISTORY */}
        {activeTab === "history-bars" && (
          <div className="space-y-4">
            <div className="flex items-center justify-between text-xs text-muted-foreground pb-1">
              <span className="font-semibold text-foreground flex items-center gap-2">
                Real-Time Bar History ({data.length} pings)
                {data.length > 0 && (
                  <span className="text-muted-foreground font-normal hidden sm:inline">
                    — Arahkan kursor pada bar untuk melihat detail latensi &amp; endpoint
                  </span>
                )}
              </span>
              {data.length > 0 && (
                <span className="font-mono text-[11px] text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse"></span>
                  Uptime: {stats.uptime}%
                </span>
              )}
            </div>

            {/* The History Bar Container */}
            <div className="p-4 rounded-xl bg-muted/20 border border-border/70 relative min-h-[90px] flex flex-col justify-center overflow-visible">
              {/* Realtime sweep beam animation */}
              {hasCredentials && data.length > 0 && !isPaused && (
                <div className="absolute inset-0 live-sweep rounded-xl pointer-events-none" />
              )}

              {data.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-4 text-center relative z-10">
                  <ServerOff className="h-7 w-7 text-muted-foreground/60 mb-2" />
                  <p className="text-xs font-medium text-foreground">
                    Belum Ada Data Riwayat Monitoring
                  </p>
                  <p className="text-[11px] text-muted-foreground mt-0.5">
                    {hasCredentials
                      ? "Tekan tombol 'Ping Now' atau 'Test Semua' untuk mulai merekam performa API BPJS."
                      : "Aplikasi dalam status siaga. Masukkan kredensial BPJS di menu Pengaturan untuk memulai pemantauan."}
                  </p>
                </div>
              ) : (
                <>
                  <TooltipProvider delayDuration={0}>
                    <div className="flex items-center gap-1 sm:gap-1.5 h-16 w-full select-none relative z-10">
                      {data.map((point, index) => {
                        const isLast = index === data.length - 1;
                        return (
                          <Tooltip key={point.id}>
                            <TooltipTrigger asChild>
                              <div
                                onMouseEnter={() => setHoveredPoint(point)}
                                onMouseLeave={() => setHoveredPoint(null)}
                                className={`flex-1 h-full rounded-md transition-all duration-300 cursor-pointer relative group flex items-end justify-center ${getBarColor(
                                  point
                                )} hover:scale-y-110 hover:brightness-125 hover:z-20`}
                              >
                                <div
                                  className="w-full bg-black/20 rounded-t-sm transition-all duration-300"
                                  style={{
                                    height: `${Math.max(
                                      15,
                                      Math.min(100, 100 - (point.value / maxVal) * 80)
                                    )}%`,
                                  }}
                                />
                                {isLast && !isPaused && (
                                  <span className="absolute -top-2 left-1/2 -translate-x-1/2 flex h-3 w-3 pointer-events-none z-30">
                                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                                    <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500 shadow-[0_0_8px_#10b981]"></span>
                                  </span>
                                )}
                              </div>
                            </TooltipTrigger>
                            <TooltipContent
                              side="top"
                              align="center"
                              sideOffset={14}
                              avoidCollisions={true}
                              collisionPadding={16}
                              className="p-3 bg-slate-900/95 backdrop-blur-md text-slate-100 border border-slate-700/80 shadow-2xl rounded-xl z-[9999] pointer-events-none animate-in fade-in-0 zoom-in-95 duration-150"
                            >
                              <div className="space-y-1 font-sans text-xs">
                                <div className="flex items-center justify-between gap-4 border-b border-slate-700/80 pb-1.5">
                                  <span className="font-semibold text-emerald-400">
                                    {point.endpointName || "BPJS Bridging"}
                                  </span>
                                  <span className="font-mono text-slate-400 text-[11px]">
                                    {point.time}
                                  </span>
                                </div>
                                <div className="pt-1 flex items-center justify-between gap-4">
                                  <span className="text-slate-400">Latensi:</span>
                                  <span className="font-mono font-bold text-sm text-white">
                                    {point.value} ms
                                  </span>
                                </div>
                                <div className="flex items-center justify-between gap-4">
                                  <span className="text-slate-400">Status:</span>
                                  <span
                                    className={`font-semibold ${
                                      point.statusCode < 400 ? "text-emerald-400" : "text-rose-400"
                                    }`}
                                  >
                                    {point.statusCode}{" "}
                                    {point.statusCode === 200 ? "OK" : "Error"}
                                  </span>
                                </div>
                                <div className="text-[11px] text-slate-400 pt-0.5 max-w-[200px] truncate font-mono">
                                  {point.endpointPath || "/referensi/..."}
                                </div>
                              </div>
                            </TooltipContent>
                          </Tooltip>
                        );
                      })}
                    </div>
                  </TooltipProvider>

                  {/* Timeline markers */}
                  <div className="flex items-center justify-between text-[11px] text-muted-foreground mt-3 font-mono">
                    <span>← {data[0]?.time} (Awal)</span>
                    <span className="text-center font-sans font-medium text-muted-foreground">
                      {hoveredPoint ? (
                        <span className="text-foreground">
                          Poin Terpilih:{" "}
                          <strong className="text-primary">{hoveredPoint.value}ms</strong> (
                          {hoveredPoint.time}) — {hoveredPoint.endpointName}
                        </span>
                      ) : (
                        <span>Real-Time Polling Stream</span>
                      )}
                    </span>
                    <span className="text-emerald-600 dark:text-emerald-400 flex items-center gap-1 font-semibold">
                      Sekarang ({data[data.length - 1]?.time || "Live"}) →
                    </span>
                  </div>
                </>
              )}
            </div>

            {/* Legend */}
            <div className="flex items-center justify-between flex-wrap gap-3 pt-1 text-xs">
              <div className="flex items-center gap-4 flex-wrap">
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500"></span>
                  <span className="text-muted-foreground">&lt; 600ms (Optimal)</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-teal-500"></span>
                  <span className="text-muted-foreground">600 - 1000ms (Normal)</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-amber-500"></span>
                  <span className="text-muted-foreground">1000 - 1500ms (Degraded)</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-rose-500"></span>
                  <span className="text-muted-foreground">&gt; 1500ms / Error</span>
                </div>
              </div>

              <div className="text-[11px] text-muted-foreground font-mono">
                Total Pings: <strong>{data.length}</strong>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: VERTICAL LATENCY BARS */}
        {activeTab === "latency-bars" && (
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Distribusi Tinggi Latensi per Ping (ms)</span>
              <span className="font-mono">Skala Maks: {maxVal} ms</span>
            </div>

            {data.length === 0 ? (
              <div className="p-8 text-center text-xs text-muted-foreground border rounded-xl bg-muted/10">
                Belum ada data latensi untuk ditampilkan.
              </div>
            ) : (
              <div className="h-44 w-full p-4 rounded-xl bg-muted/20 border border-border/70 flex items-end gap-1 overflow-x-auto relative">
                <div
                  className="absolute left-0 right-0 border-t border-dashed border-amber-500/40 flex items-center justify-end pr-2 text-[10px] font-mono text-amber-500 z-10 pointer-events-none"
                  style={{ bottom: `${Math.min(90, (1000 / maxVal) * 100)}%` }}
                >
                  Threshold 1000ms
                </div>

                {data.map((point) => {
                  const heightPercent = Math.max(8, Math.min(100, (point.value / maxVal) * 100));
                  return (
                    <div
                      key={point.id}
                      title={`${point.time}: ${point.value}ms (${point.endpointName || "API"})`}
                      className="flex-1 flex flex-col items-center justify-end group cursor-pointer h-full"
                    >
                      <div
                        className={`w-full rounded-t-sm transition-all duration-200 group-hover:brightness-125 ${getBarColor(
                          point
                        )}`}
                        style={{ height: `${heightPercent}%` }}
                      />
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: STREAM LOG TABLE */}
        {activeTab === "stream-log" && (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Live Telemetry Event Log ({data.length} Panggilan)</span>
              {data.length > 0 && <span className="font-mono text-emerald-500">Live Recording</span>}
            </div>

            {data.length === 0 ? (
              <div className="p-8 text-center text-xs text-muted-foreground border rounded-xl bg-muted/10">
                Belum ada log pemanggilan API.
              </div>
            ) : (
              <div className="rounded-xl border border-border/70 overflow-hidden bg-muted/10 max-h-56 overflow-y-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-muted/50 text-muted-foreground font-medium border-b border-border/60">
                    <tr>
                      <th className="py-2 px-3">Waktu</th>
                      <th className="py-2 px-3">Endpoint</th>
                      <th className="py-2 px-3">Status</th>
                      <th className="py-2 px-3">Latensi</th>
                      <th className="py-2 px-3">Kondisi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/40 font-mono">
                    {data
                      .slice(-10)
                      .reverse()
                      .map((item) => (
                        <tr key={item.id} className="hover:bg-muted/40 transition-colors">
                          <td className="py-2 px-3 text-muted-foreground">{item.time}</td>
                          <td className="py-2 px-3 font-sans font-medium text-foreground">
                            {item.endpointName || "BPJS Bridging"}
                            <span className="block text-[10px] text-muted-foreground font-mono truncate max-w-[220px]">
                              {item.endpointPath || "/referensi"}
                            </span>
                          </td>
                          <td className="py-2 px-3">
                            <Badge
                              variant="outline"
                              className={
                                item.statusCode < 400
                                  ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30 text-[10px]"
                                  : "bg-rose-500/10 text-rose-500 border-rose-500/30 text-[10px]"
                              }
                            >
                              {item.statusCode} {item.statusCode === 200 ? "OK" : "ERR"}
                            </Badge>
                          </td>
                          <td className="py-2 px-3 font-bold text-foreground">{item.value} ms</td>
                          <td className="py-2 px-3 font-sans">
                            <span
                              className={`inline-block px-2 py-0.5 rounded text-[10px] font-medium ${
                                item.value < 600
                                  ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                                  : item.value < 1000
                                  ? "bg-teal-500/10 text-teal-600 dark:text-teal-400"
                                  : item.value < 1500
                                  ? "bg-amber-500/10 text-amber-600 dark:text-amber-400"
                                  : "bg-rose-500/10 text-rose-600 dark:text-rose-400"
                              }`}
                            >
                              {getStatusLabel(item)}
                            </span>
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
