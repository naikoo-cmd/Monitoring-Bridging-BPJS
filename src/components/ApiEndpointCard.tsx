import { useState } from "react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { 
  CheckCircle2, 
  XCircle, 
  Loader2, 
  Clock, 
  Copy, 
  Check, 
  Activity, 
  ExternalLink,
  Users,
  Building2,
  Stethoscope,
  LogOut,
  FileSpreadsheet,
  Pill,
  History,
  FileCheck2,
  Radio
} from "lucide-react";
import type { ApiEndpoint } from "@/pages/Dashboard";

interface ApiEndpointCardProps {
  endpoint: ApiEndpoint;
  onCheckConnection: (endpointId: string) => void;
  onOpenDetails?: (endpoint: ApiEndpoint) => void;
}

export default function ApiEndpointCard({ 
  endpoint, 
  onCheckConnection,
  onOpenDetails
}: ApiEndpointCardProps) {
  const [copied, setCopied] = useState(false);

  // Icon selector based on endpoint ID
  const getEndpointIcon = (id: string) => {
    switch (id) {
      case "peserta":
        return <Users className="h-4 w-4 text-emerald-500" />;
      case "poli":
        return <Building2 className="h-4 w-4 text-sky-500" />;
      case "dokter":
        return <Stethoscope className="h-4 w-4 text-teal-500" />;
      case "status-pulang":
        return <LogOut className="h-4 w-4 text-indigo-500" />;
      case "diagnosa":
        return <FileSpreadsheet className="h-4 w-4 text-violet-500" />;
      case "obat":
        return <Pill className="h-4 w-4 text-amber-500" />;
      case "riwayat":
        return <History className="h-4 w-4 text-cyan-500" />;
      case "rujukan":
        return <FileCheck2 className="h-4 w-4 text-blue-500" />;
      default:
        return <Activity className="h-4 w-4 text-primary" />;
    }
  };

  const handleCopy = (e: React.MouseEvent) => {
    e.stopPropagation();
    navigator.clipboard.writeText(endpoint.endpoint);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const getStatusBadge = () => {
    switch (endpoint.status) {
      case "connected":
        return (
          <Badge variant="outline" className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30 text-[11px] px-2 py-0.5 font-medium flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
            Connected
          </Badge>
        );
      case "checking":
        return (
          <Badge variant="outline" className="bg-sky-500/10 text-sky-500 border-sky-500/30 text-[11px] px-2 py-0.5 font-medium flex items-center gap-1">
            <Loader2 className="h-3 w-3 animate-spin" />
            Testing...
          </Badge>
        );
      case "disconnected":
      default:
        if (endpoint.lastUpdate) {
          return (
            <Badge variant="outline" className="bg-rose-500/10 text-rose-500 border-rose-500/30 text-[11px] px-2 py-0.5 font-medium flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-rose-500"></span>
              Error
            </Badge>
          );
        }
        return (
          <Badge variant="outline" className="bg-muted text-muted-foreground border-border text-[11px] px-2 py-0.5 font-medium">
            Idle
          </Badge>
        );
    }
  };

  const getLatencyBadgeColor = (ms?: number) => {
    if (!ms) return "text-muted-foreground";
    if (ms < 600) return "text-emerald-600 dark:text-emerald-400";
    if (ms < 1000) return "text-teal-600 dark:text-teal-400";
    if (ms < 1500) return "text-amber-600 dark:text-amber-400";
    return "text-rose-600 dark:text-rose-400";
  };

  // Real history only (no simulation fallback)
  const historyPoints = endpoint.history || [];

  return (
    <Card className="group relative border border-border/80 bg-card/80 hover:bg-card hover:border-primary/50 transition-all duration-200 shadow-sm hover:shadow-elegant rounded-xl flex flex-col justify-between overflow-hidden">
      {/* Top accent line */}
      <div 
        className={`h-1 w-full transition-colors ${
          endpoint.status === "connected" 
            ? "bg-gradient-to-r from-emerald-500 to-teal-400" 
            : endpoint.status === "checking" 
            ? "bg-gradient-to-r from-sky-500 to-indigo-500" 
            : endpoint.lastUpdate
            ? "bg-gradient-to-r from-rose-500 to-red-600"
            : "bg-muted"
        }`} 
      />

      <div>
        <CardHeader className="p-4 pb-2 space-y-2">
          {/* Title and Status */}
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-lg bg-muted/60 border border-border/80">
                {getEndpointIcon(endpoint.id)}
              </div>
              <div>
                <h3 className="font-bold text-sm sm:text-base text-foreground leading-snug">
                  {endpoint.name}
                </h3>
                <span className="text-[11px] text-muted-foreground font-mono">
                  ID: {endpoint.id}
                </span>
              </div>
            </div>
            {getStatusBadge()}
          </div>

          <p className="text-xs text-muted-foreground line-clamp-1">
            {endpoint.description}
          </p>

          {/* Endpoint Route bar with 1-click copy */}
          <div className="flex items-center justify-between gap-1.5 px-2.5 py-1.5 rounded-lg bg-muted/40 border border-border/60 text-xs">
            <span className="font-mono text-[10px] text-muted-foreground truncate select-all">
              {endpoint.endpoint}
            </span>
            <button
              onClick={handleCopy}
              className="p-1 hover:bg-background rounded text-muted-foreground hover:text-foreground transition-colors shrink-0"
              title="Salin route API"
            >
              {copied ? <Check className="h-3 w-3 text-emerald-500" /> : <Copy className="h-3 w-3" />}
            </button>
          </div>
        </CardHeader>

        {/* Mini Real-Time History Bar for this specific endpoint */}
        <CardContent className="p-4 pt-2 space-y-3">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px] text-muted-foreground">
              <span className="flex items-center gap-1 font-medium text-foreground/80">
                <Radio className={`h-3 w-3 ${historyPoints.length > 0 ? "text-primary animate-pulse" : "text-muted-foreground"}`} />
                Real-Time Bar History
              </span>
              <span className="font-mono text-[10px]">
                {historyPoints.length === 0
                  ? "Standby"
                  : endpoint.status === "connected"
                  ? "Active"
                  : "Issue Detected"}
              </span>
            </div>

            {/* Micro History Bars (Real intervals) */}
            {historyPoints.length === 0 ? (
              <div className="flex items-center justify-center h-7 px-2 rounded-md bg-muted/20 border border-border/50 text-[10px] text-muted-foreground font-mono">
                Belum ada data pengujian
              </div>
            ) : (
              <TooltipProvider delayDuration={50}>
                <div className="flex items-center gap-1 h-7 p-1 rounded-md bg-muted/30 border border-border/60">
                  {historyPoints.map((pt, idx) => {
                    const isCurrent = idx === historyPoints.length - 1;
                    const isError = pt.status === "disconnected";
                    let bg = "bg-emerald-500/80 hover:bg-emerald-400";
                    if (isError) bg = "bg-rose-500 hover:bg-rose-400";
                    else if (pt.value > 1200) bg = "bg-amber-500 hover:bg-amber-400";
                    else if (pt.value > 800) bg = "bg-teal-500 hover:bg-teal-400";

                    return (
                      <Tooltip key={idx}>
                        <TooltipTrigger asChild>
                          <div
                            className={`flex-1 h-full rounded-xs transition-all cursor-pointer ${bg} ${
                              isCurrent ? "ring-1 ring-primary brightness-125" : ""
                            }`}
                          />
                        </TooltipTrigger>
                        <TooltipContent side="top" sideOffset={8} avoidCollisions={true} className="text-[11px] p-2 bg-slate-900 text-slate-100 border-slate-700 shadow-xl rounded-lg pointer-events-none z-[9999]">
                          <div className="font-mono font-semibold">{pt.value} ms</div>
                          <div className="text-[10px] text-slate-400">{isError ? "Error" : "Connected"}</div>
                        </TooltipContent>
                      </Tooltip>
                    );
                  })}
                </div>
              </TooltipProvider>
            )}
          </div>

          {/* Current Response Time Metric */}
          <div className="flex items-end justify-between pt-1 border-t border-border/50">
            <div>
              <span className="text-[10px] text-muted-foreground uppercase tracking-wider block font-medium">
                Latensi Respon
              </span>
              <div className="flex items-baseline gap-1 mt-0.5">
                <span className={`text-xl sm:text-2xl font-bold font-mono tracking-tight ${getLatencyBadgeColor(endpoint.responseTime)}`}>
                  {endpoint.status === "disconnected" ? "—" : endpoint.responseTime || "--"}
                </span>
                <span className="text-xs text-muted-foreground font-mono">ms</span>
              </div>
            </div>

            <div className="text-right">
              <span className="text-[10px] text-muted-foreground block">Pemeriksaan</span>
              <span className="text-[11px] font-medium text-foreground/80 flex items-center justify-end gap-1 mt-0.5">
                <Clock className="h-3 w-3 text-muted-foreground" />
                {endpoint.lastUpdate ? "Baru saja" : "Belum diuji"}
              </span>
            </div>
          </div>
        </CardContent>
      </div>

      {/* Card Action Footer */}
      <div className="p-4 pt-0 grid grid-cols-2 gap-2 mt-auto">
        <Button
          variant="outline"
          size="sm"
          onClick={() => onOpenDetails?.(endpoint)}
          className="h-8 text-xs border-border hover:bg-muted/60 transition-colors flex items-center justify-center gap-1.5"
        >
          <ExternalLink className="h-3 w-3" />
          <span>Detail &amp; Coba</span>
        </Button>

        <Button
          variant="default"
          size="sm"
          disabled={endpoint.status === "checking"}
          onClick={async () => {
            try {
              await onCheckConnection(endpoint.id);
            } catch {
              // error handled inside dashboard
            }
          }}
          className="h-8 text-xs bg-primary hover:bg-primary/90 text-primary-foreground font-semibold transition-all flex items-center justify-center gap-1.5 shadow-sm"
        >
          {endpoint.status === "checking" ? (
            <Loader2 className="h-3 w-3 animate-spin" />
          ) : (
            <Activity className="h-3 w-3" />
          )}
          <span>{endpoint.status === "checking" ? "Menguji..." : "Ping Test"}</span>
        </Button>
      </div>
    </Card>
  );
}
