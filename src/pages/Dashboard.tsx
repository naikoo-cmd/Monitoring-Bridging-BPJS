import { useState, useEffect, useMemo, useCallback } from "react";
import { useToast } from "@/hooks/use-toast";
import RealtimeApiMonitor, { PingDataPoint } from "@/components/RealtimeApiMonitor";
import ApiEndpointCard from "@/components/ApiEndpointCard";
import CredentialsSettings, { Credentials } from "@/components/CredentialsSettings";
import EndpointDetailModal from "@/components/EndpointDetailModal";
import ThemeToggle from "@/components/ThemeToggle";
import { executeBpjsApi } from "@/utils/bpjsApi";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Activity,
  ShieldCheck,
  Zap,
  Search,
  RefreshCw,
  LayoutGrid,
  Table as TableIcon,
  Layers,
  Sparkles,
  Server,
  ExternalLink,
  Radio,
  KeyRound,
  ShieldAlert,
} from "lucide-react";

export interface EndpointHistoryPoint {
  value: number;
  status: "connected" | "disconnected" | "checking" | "degraded";
  time?: string;
}

export interface ApiEndpoint {
  id: string;
  name: string;
  endpoint: string;
  description: string;
  status: "connected" | "disconnected" | "checking";
  responseTime?: number;
  lastUpdate?: Date;
  isActive: boolean;
  category?: "peserta" | "referensi" | "pelayanan";
  history?: EndpointHistoryPoint[];
}

const INITIAL_ENDPOINTS: ApiEndpoint[] = [
  {
    id: "peserta",
    name: "Get Peserta",
    endpoint: "/Peserta/nokartu/{cardNumber}/tglSEP/{date}",
    description: "Data identitas & kepesertaan BPJS berdasarkan nomor kartu",
    status: "disconnected",
    isActive: true,
    category: "peserta",
    history: [],
  },
  {
    id: "poli",
    name: "Get Poli",
    endpoint: "/referensi/poli/GIG",
    description: "Daftar referensi poli rumah sakit & fasilitas kesehatan",
    status: "disconnected",
    isActive: true,
    category: "referensi",
    history: [],
  },
  {
    id: "dokter",
    name: "Get Dokter",
    endpoint: "/referensi/dokter/1",
    description: "Referensi dokter spesialis & praktisi BPJS",
    status: "disconnected",
    isActive: true,
    category: "referensi",
    history: [],
  },
  {
    id: "status-pulang",
    name: "Get Status Pulang",
    endpoint: "/referensi/carakeluar",
    description: "Referensi cara keluar & status kepulangan pasien",
    status: "disconnected",
    isActive: true,
    category: "referensi",
    history: [],
  },
  {
    id: "diagnosa",
    name: "Get Diagnosa",
    endpoint: "/referensi/diagnosa/A00",
    description: "Pencarian data referensi diagnosa ICD-10",
    status: "disconnected",
    isActive: true,
    category: "referensi",
    history: [],
  },
  {
    id: "obat",
    name: "Get Obat PRB",
    endpoint: "/referensi/obatprb/paracetamol",
    description: "Referensi data obat Program Rujuk Balik (PRB)",
    status: "disconnected",
    isActive: true,
    category: "referensi",
    history: [],
  },
  {
    id: "riwayat",
    name: "Get Riwayat Kunjungan",
    endpoint: "/monitoring/HistoriPelayanan/NoKartu/{cardNumber}/tglMulai/{startDate}/tglAkhir/{endDate}",
    description: "Riwayat histori pelayanan & klaim SEP peserta",
    status: "disconnected",
    isActive: true,
    category: "pelayanan",
    history: [],
  },
  {
    id: "rujukan",
    name: "Get Rujukan",
    endpoint: "/Rujukan/{cardNumber}",
    description: "Data rujukan faskes tingkat pertama & lanjutan",
    status: "disconnected",
    isActive: true,
    category: "pelayanan",
    history: [],
  },
];

const STORAGE_KEYS = {
  HISTORY: "bpjs_monitor_history",
  ENDPOINTS: "bpjs_monitor_endpoints",
  INTERVAL: "bpjs_monitor_interval",
};

const Dashboard = () => {
  // Load endpoints from localStorage if available, merging with INITIAL_ENDPOINTS
  const [endpoints, setEndpoints] = useState<ApiEndpoint[]>(() => {
    if (typeof window === "undefined") return INITIAL_ENDPOINTS;
    const saved = localStorage.getItem(STORAGE_KEYS.ENDPOINTS);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return INITIAL_ENDPOINTS.map((init) => {
            const found = parsed.find((p: ApiEndpoint) => p.id === init.id);
            if (found) {
              return {
                ...init,
                ...found,
                lastUpdate: found.lastUpdate ? new Date(found.lastUpdate) : undefined,
              };
            }
            return init;
          });
        }
      } catch {
        return INITIAL_ENDPOINTS;
      }
    }
    return INITIAL_ENDPOINTS;
  });

  // Load history data points from localStorage
  const [historyData, setHistoryData] = useState<PingDataPoint[]>(() => {
    if (typeof window === "undefined") return [];
    const saved = localStorage.getItem(STORAGE_KEYS.HISTORY);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      } catch {
        return [];
      }
    }
    return [];
  });

  const [isPaused, setIsPaused] = useState(false);

  // Load autoInterval from localStorage (defaults to 10s)
  const [autoInterval, setAutoInterval] = useState<number>(() => {
    if (typeof window === "undefined") return 10;
    const saved = localStorage.getItem(STORAGE_KEYS.INTERVAL);
    if (saved !== null) {
      const parsed = Number(saved);
      return isNaN(parsed) ? 10 : parsed;
    }
    return 10;
  });

  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "connected" | "issues">("all");
  const [categoryFilter, setCategoryFilter] = useState<"all" | "peserta" | "referensi" | "pelayanan">("all");
  const [viewMode, setViewMode] = useState<"grid" | "table">("grid");
  const [isCheckingAll, setIsCheckingAll] = useState(false);
  const [selectedEndpoint, setSelectedEndpoint] = useState<ApiEndpoint | null>(null);
  const [isCredentialsModalOpen, setIsCredentialsModalOpen] = useState(false);

  const [hasCredentials, setHasCredentials] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    const saved = localStorage.getItem("bpjs_credentials");
    if (!saved) return false;
    try {
      const parsed = JSON.parse(saved);
      return Boolean(parsed.consId && parsed.userKey && parsed.secretKey);
    } catch {
      return false;
    }
  });

  const { toast } = useToast();

  // Persist historyData to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.HISTORY, JSON.stringify(historyData));
    } catch {
      // ignore storage quota error
    }
  }, [historyData]);

  // Persist endpoints to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.ENDPOINTS, JSON.stringify(endpoints));
    } catch {
      // ignore storage quota error
    }
  }, [endpoints]);

  // Persist autoInterval preference
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.INTERVAL, autoInterval.toString());
    } catch {
      // ignore
    }
  }, [autoInterval]);

  // Clear persisted history data
  const handleClearHistory = useCallback(() => {
    localStorage.removeItem(STORAGE_KEYS.HISTORY);
    localStorage.removeItem(STORAGE_KEYS.ENDPOINTS);
    setHistoryData([]);
    setEndpoints(INITIAL_ENDPOINTS);
    toast({
      title: "Riwayat Direset",
      description: "Seluruh data riwayat pengujian berhasil dibersihkan.",
    });
  }, [toast]);

  // Load and sync credentials status from localStorage
  const checkCredentials = useCallback(() => {
    const saved = localStorage.getItem("bpjs_credentials");
    if (!saved) {
      setHasCredentials(false);
      return null;
    }
    try {
      const parsed: Credentials = JSON.parse(saved);
      const valid = Boolean(parsed.consId?.trim() && parsed.userKey?.trim() && parsed.secretKey?.trim());
      setHasCredentials(valid);
      return valid ? parsed : null;
    } catch {
      setHasCredentials(false);
      return null;
    }
  }, []);

  // When credentials are cleared, reset state to idle
  const handleCredentialsCleared = useCallback(() => {
    setHasCredentials(false);
    handleClearHistory();
  }, [handleClearHistory]);

  // Real execution of a single endpoint check
  const handleCheckConnection = useCallback(
    async (
      endpointId: string,
      customParams?: Record<string, string>,
      isSilent = false
    ) => {
      const credentials = checkCredentials();

      if (!credentials) {
        if (!isSilent) {
          toast({
            title: "Kredensial Belum Terisi",
            description: "Silakan masukkan Cons ID, User Key, dan Secret Key terlebih dahulu.",
            variant: "destructive",
          });
        }
        setIsCredentialsModalOpen(true);
        return null;
      }

      setEndpoints((prev) =>
        prev.map((ep) => (ep.id === endpointId ? { ...ep, status: "checking" } : ep))
      );

      const targetEndpoint = endpoints.find((e) => e.id === endpointId);

      try {
        // Execute REAL HTTP request to BPJS endpoint
        const result = await executeBpjsApi(credentials, endpointId, customParams);

        const now = new Date();
        const timeStr = now.toLocaleTimeString("id-ID", {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        });

        const isSuccess = result.statusCode >= 200 && result.statusCode < 300;
        const statusType = isSuccess ? "connected" : "disconnected";

        // Update endpoint state with real data
        setEndpoints((prev) =>
          prev.map((ep) => {
            if (ep.id === endpointId) {
              const currentHistory = ep.history || [];
              const newPointHistory: EndpointHistoryPoint = {
                value: result.duration,
                status: statusType,
                time: timeStr,
              };
              return {
                ...ep,
                status: statusType,
                responseTime: result.duration,
                lastUpdate: now,
                history: [...currentHistory, newPointHistory].slice(-15),
              };
            }
            return ep;
          })
        );

        // Append to real-time status bar history
        setHistoryData((prev) => {
          const newPoint: PingDataPoint = {
            id: `real-${Date.now()}-${endpointId}`,
            time: timeStr,
            fullTime: now.toISOString(),
            value: result.duration,
            status: isSuccess ? (result.duration > 1200 ? "degraded" : "connected") : "disconnected",
            statusCode: result.statusCode,
            endpointName: targetEndpoint?.name || "BPJS API",
            endpointPath: result.endpointUrl,
          };
          return [...prev, newPoint].slice(-60);
        });

        // Only show toast notifications for manual user actions, NOT for background auto-check
        if (!isSilent) {
          if (isSuccess) {
            toast({
              title: "Panggilan API Berhasil",
              description: `${targetEndpoint?.name} merespons dalam ${result.duration}ms (HTTP ${result.statusCode})`,
            });
          } else {
            toast({
              title: `Panggilan API Gagal (HTTP ${result.statusCode})`,
              description: result.error || "Server BPJS mengembalikan kode error",
              variant: "destructive",
            });
          }
        }

        return result.data;
      } catch (err: unknown) {
        const errorMsg = err instanceof Error ? err.message : "Gagal terhubung ke endpoint";
        setEndpoints((prev) =>
          prev.map((ep) => (ep.id === endpointId ? { ...ep, status: "disconnected" } : ep))
        );
        if (!isSilent) {
          toast({
            title: "Koneksi Gagal",
            description: errorMsg,
            variant: "destructive",
          });
        }
        return null;
      }
    },
    [checkCredentials, endpoints, toast]
  );

  // Check all endpoints sequentially or concurrently
  const handleCheckAll = async () => {
    const credentials = checkCredentials();
    if (!credentials) {
      toast({
        title: "Kredensial Belum Terisi",
        description: "Masukkan kredensial BPJS terlebih dahulu untuk menguji semua endpoint.",
        variant: "destructive",
      });
      setIsCredentialsModalOpen(true);
      return;
    }

    setIsCheckingAll(true);
    toast({
      title: "Menguji Seluruh Endpoint",
      description: `Mengirimkan permintaan nyata ke ${endpoints.length} endpoint BPJS...`,
    });

    try {
      for (const ep of endpoints) {
        await handleCheckConnection(ep.id, undefined, true);
      }
      toast({
        title: "Pemeriksaan Selesai",
        description: "Semua endpoint BPJS telah diperiksa.",
      });
    } finally {
      setIsCheckingAll(false);
    }
  };

  // Auto-check periodic interval (only runs if credentials exist, not paused, and autoInterval > 0)
  useEffect(() => {
    if (!hasCredentials || isPaused || autoInterval === 0) return;

    const interval = setInterval(() => {
      // Pick next endpoint to check periodically silently (without toast notification)
      const randomIdx = Math.floor(Math.random() * endpoints.length);
      const ep = endpoints[randomIdx];
      if (ep) {
        handleCheckConnection(ep.id, undefined, true);
      }
    }, autoInterval * 1000);

    return () => clearInterval(interval);
  }, [hasCredentials, isPaused, autoInterval, endpoints, handleCheckConnection]);

  // Filter endpoints
  const filteredEndpoints = useMemo(() => {
    return endpoints.filter((ep) => {
      const matchSearch =
        ep.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        ep.endpoint.toLowerCase().includes(searchTerm.toLowerCase()) ||
        ep.description.toLowerCase().includes(searchTerm.toLowerCase());

      const matchStatus =
        statusFilter === "all" ||
        (statusFilter === "connected" && ep.status === "connected") ||
        (statusFilter === "issues" && ep.status !== "connected");

      const matchCategory = categoryFilter === "all" || ep.category === categoryFilter;

      return matchSearch && matchStatus && matchCategory;
    });
  }, [endpoints, searchTerm, statusFilter, categoryFilter]);

  // Metrics computation
  const connectedEndpoints = endpoints.filter((e) => e.status === "connected");
  const connectedCount = connectedEndpoints.length;
  const isAllOperational = hasCredentials && connectedCount === endpoints.length && endpoints.length > 0;
  const validTimes = connectedEndpoints.map((e) => e.responseTime || 0).filter((t) => t > 0);
  const avgResponseTime =
    validTimes.length > 0 ? Math.round(validTimes.reduce((acc, t) => acc + t, 0) / validTimes.length) : 0;
  const fastestEndpoint = [...connectedEndpoints].sort((a, b) => (a.responseTime || 9999) - (b.responseTime || 9999))[0];

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col relative selection:bg-primary/20 selection:text-primary">
      {/* Background radial glow effect */}
      <div className="absolute inset-0 pointer-events-none radial-mesh z-0" />

      {/* Top Navbar Header */}
      <header className="sticky top-0 z-40 w-full border-b border-border/80 bg-background/80 backdrop-blur-xl">
        <div className="container mx-auto px-4 sm:px-6 h-16 sm:h-20 flex items-center justify-between gap-4">
          {/* Logo & Brand */}
          <div className="flex items-center gap-3">
            <div className="relative p-2 rounded-xl bg-muted/60 border border-border/80 shadow-sm flex items-center justify-center">
              <img src="/favicon.svg" alt="BPJS Bridging Monitor Logo" className="h-7 w-7 object-contain" />
              {hasCredentials && (
                <span className="absolute -bottom-0.5 -right-0.5 flex h-2.5 w-2.5">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
                </span>
              )}
            </div>

            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-extrabold text-base sm:text-lg tracking-tight text-foreground">
                  BPJS Bridging Monitor
                </span>
                <Badge variant="outline" className="hidden sm:inline-flex bg-primary/10 text-primary border-primary/30 text-[10px] font-mono px-2 py-0.5">
                  v2.4 Live
                </Badge>
              </div>
              <p className="text-xs text-muted-foreground hidden sm:block">
                Real-Time Health, Latency History &amp; Uptime Monitor
              </p>
            </div>
          </div>

          {/* Header Controls */}
          <div className="flex items-center gap-2 sm:gap-3">
            {/* Operational Banner Pill */}
            <div
              className={`hidden lg:flex items-center gap-2 px-3 py-1.5 rounded-full border text-xs font-semibold ${
                !hasCredentials
                  ? "bg-amber-500/10 text-amber-500 border-amber-500/30"
                  : isAllOperational
                  ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30"
                  : "bg-muted text-muted-foreground border-border/80"
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  !hasCredentials
                    ? "bg-amber-500"
                    : isAllOperational
                    ? "bg-emerald-500 animate-pulse"
                    : "bg-muted-foreground"
                }`}
              />
              <span>
                {!hasCredentials
                  ? "Kredensial Belum Diisi"
                  : isAllOperational
                  ? "Semua Endpoint Terhubung"
                  : `${connectedCount}/${endpoints.length} Endpoint Aktif`}
              </span>
            </div>

            {/* Test All Button */}
            <Button
              variant="outline"
              size="sm"
              disabled={isCheckingAll}
              onClick={handleCheckAll}
              className="h-9 px-3 border-border/80 bg-background/80 hover:bg-muted/60 transition-all text-xs font-semibold rounded-lg flex items-center gap-1.5 shadow-sm"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isCheckingAll ? "animate-spin text-primary" : ""}`} />
              <span className="hidden sm:inline">Test Semua</span>
            </Button>

            {/* Credentials Dialog */}
            <CredentialsSettings
              open={isCredentialsModalOpen}
              onOpenChange={setIsCredentialsModalOpen}
              onCredentialsSaved={() => {
                setHasCredentials(true);
                toast({
                  title: "Monitoring Aktif",
                  description: "Kredensial valid tersimpan. Anda sekarang dapat memulai pengujian.",
                });
              }}
              onCredentialsCleared={handleCredentialsCleared}
            />

            {/* Theme Toggle */}
            <ThemeToggle />
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="container mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-8 flex-1 relative z-10 max-w-7xl">
        {/* STANDBY ALERT BANNER (If credentials are not filled) */}
        {!hasCredentials && (
          <div className="p-5 rounded-2xl bg-gradient-to-r from-amber-500/10 via-amber-500/5 to-transparent border border-amber-500/30 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 animate-fade-in">
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-xl bg-amber-500/10 text-amber-500 border border-amber-500/20 shrink-0">
                <KeyRound className="h-6 w-6" />
              </div>
              <div>
                <h3 className="font-bold text-foreground text-sm sm:text-base flex items-center gap-2">
                  Kredensial API BPJS Belum Diisi
                  <Badge variant="outline" className="bg-amber-500/10 text-amber-500 border-amber-500/30 text-[10px]">
                    Status: Standby
                  </Badge>
                </h3>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Aplikasi tidak akan melakukan pemantauan sebelum kredensial diisi. Masukkan Cons ID, User Key, dan Secret Key untuk mengaktifkan pemantauan real-time langsung ke BPJS.
                </p>
              </div>
            </div>
            <Button
              onClick={() => setIsCredentialsModalOpen(true)}
              className="bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-xs shrink-0 shadow-sm"
            >
              Masukkan Kredensial
            </Button>
          </div>
        )}

        {/* EXECUTIVE KPI DASHBOARD STATS */}
        <section className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {/* Uptime */}
          <div className="p-4 sm:p-5 rounded-2xl bg-card/80 border border-border/80 backdrop-blur-md shadow-sm hover:border-primary/40 transition-all">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-muted-foreground">Ketersediaan Sistem</span>
              <div className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-500">
                <ShieldCheck className="h-4 w-4" />
              </div>
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-2xl sm:text-3xl font-extrabold font-mono tracking-tight text-foreground">
                {hasCredentials && endpoints.length > 0
                  ? `${((connectedCount / endpoints.length) * 100).toFixed(0)}%`
                  : "—"}
              </span>
              {hasCredentials && connectedCount > 0 && (
                <Badge variant="outline" className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30 text-[10px]">
                  Real SLA
                </Badge>
              )}
            </div>
            <p className="text-[11px] text-muted-foreground mt-1">
              {hasCredentials ? `${connectedCount} dari ${endpoints.length} endpoint aktif` : "Menunggu kredensial"}
            </p>
          </div>

          {/* Average Latency */}
          <div className="p-4 sm:p-5 rounded-2xl bg-card/80 border border-border/80 backdrop-blur-md shadow-sm hover:border-primary/40 transition-all">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-muted-foreground">Rata-rata Latensi</span>
              <div className="p-1.5 rounded-lg bg-primary/10 text-primary">
                <Zap className="h-4 w-4" />
              </div>
            </div>
            <div className="mt-2 flex items-baseline gap-1.5">
              <span className="text-2xl sm:text-3xl font-extrabold font-mono tracking-tight text-foreground">
                {avgResponseTime > 0 ? avgResponseTime : "—"}
              </span>
              {avgResponseTime > 0 && <span className="text-xs text-muted-foreground font-mono">ms</span>}
            </div>
            <p className="text-[11px] text-muted-foreground mt-1">
              Threshold BPJS: &lt; 1500ms
            </p>
          </div>

          {/* Fastest Endpoint */}
          <div className="p-4 sm:p-5 rounded-2xl bg-card/80 border border-border/80 backdrop-blur-md shadow-sm hover:border-primary/40 transition-all">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-muted-foreground">Endpoint Tercepat</span>
              <div className="p-1.5 rounded-lg bg-teal-500/10 text-teal-500">
                <Sparkles className="h-4 w-4" />
              </div>
            </div>
            <div className="mt-2 flex items-baseline gap-1.5">
              <span className="text-2xl sm:text-3xl font-extrabold font-mono tracking-tight text-emerald-600 dark:text-emerald-400">
                {fastestEndpoint?.responseTime ? fastestEndpoint.responseTime : "—"}
              </span>
              {fastestEndpoint?.responseTime && <span className="text-xs text-muted-foreground font-mono">ms</span>}
            </div>
            <p className="text-[11px] text-muted-foreground mt-1 truncate">
              {fastestEndpoint?.name || "Belum ada pengujian"}
            </p>
          </div>

          {/* Polling Engine */}
          <div className="p-4 sm:p-5 rounded-2xl bg-card/80 border border-border/80 backdrop-blur-md shadow-sm hover:border-primary/40 transition-all">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-muted-foreground">Status Engine</span>
              <div className="p-1.5 rounded-lg bg-sky-500/10 text-sky-500">
                <Radio className={`h-4 w-4 ${hasCredentials && !isPaused ? "text-sky-500 animate-pulse" : "text-muted-foreground"}`} />
              </div>
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-xl sm:text-2xl font-bold font-mono tracking-tight text-foreground">
                {!hasCredentials
                  ? "Standby"
                  : isPaused
                  ? "Paused"
                  : autoInterval === 0
                  ? "Manual"
                  : `Aktif (${autoInterval}s)`}
              </span>
            </div>
            <div className="flex items-center gap-2 mt-1">
              <span className="text-[11px] text-muted-foreground">Auto-Check:</span>
              <select
                disabled={!hasCredentials}
                value={autoInterval}
                onChange={(e) => setAutoInterval(Number(e.target.value))}
                className="bg-muted text-[11px] rounded px-1.5 py-0.5 border border-border/70 text-foreground font-mono disabled:opacity-50"
              >
                <option value={5}>5 detik</option>
                <option value={10}>10 detik</option>
                <option value={30}>30 detik</option>
                <option value={60}>60 detik</option>
                <option value={0}>Mati (Off)</option>
              </select>
            </div>
          </div>
        </section>

        {/* REALTIME API MONITOR WITH BAR REAL TIME HISTORY */}
        <section className="space-y-3">
          <RealtimeApiMonitor
            data={historyData}
            isPaused={isPaused}
            hasCredentials={hasCredentials}
            onTogglePause={() => setIsPaused(!isPaused)}
            onClearHistory={handleClearHistory}
            onManualPing={() => {
              if (!hasCredentials) {
                toast({
                  title: "Kredensial Diperlukan",
                  description: "Masukkan kredensial BPJS untuk melakukan ping.",
                  variant: "destructive",
                });
                setIsCredentialsModalOpen(true);
                return;
              }
              const rand = endpoints[Math.floor(Math.random() * endpoints.length)];
              handleCheckConnection(rand.id);
            }}
          />
        </section>

        {/* ENDPOINTS SECTION WITH SEARCH, FILTERS & GRID */}
        <section className="space-y-5 pt-2">
          {/* Section Bar */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border/60 pb-4">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg sm:text-xl font-bold tracking-tight text-foreground">
                  Katalog Endpoint Bridging BPJS
                </h2>
                <Badge variant="outline" className="bg-muted text-muted-foreground text-xs font-mono">
                  {filteredEndpoints.length} of {endpoints.length}
                </Badge>
              </div>
              <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
                Setiap endpoint dilengkapi dengan status bar riwayat latensi real-time
              </p>
            </div>

            {/* Controls */}
            <div className="flex items-center gap-2.5 flex-wrap">
              {/* Search input */}
              <div className="relative w-full sm:w-64">
                <Search className="h-3.5 w-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <Input
                  type="text"
                  placeholder="Cari nama atau route..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-9 h-9 text-xs bg-card border-border/80 font-medium"
                />
              </div>

              {/* Status Filter */}
              <div className="flex items-center bg-muted/60 p-1 rounded-lg border border-border/70 text-xs">
                <button
                  onClick={() => setStatusFilter("all")}
                  className={`px-2.5 py-1 rounded-md transition-all ${
                    statusFilter === "all" ? "bg-background font-semibold text-foreground shadow-sm" : "text-muted-foreground"
                  }`}
                >
                  Semua
                </button>
                <button
                  onClick={() => setStatusFilter("connected")}
                  className={`px-2.5 py-1 rounded-md transition-all ${
                    statusFilter === "connected" ? "bg-background font-semibold text-emerald-600 dark:text-emerald-400 shadow-sm" : "text-muted-foreground"
                  }`}
                >
                  Online
                </button>
                <button
                  onClick={() => setStatusFilter("issues")}
                  className={`px-2.5 py-1 rounded-md transition-all ${
                    statusFilter === "issues" ? "bg-background font-semibold text-rose-500 shadow-sm" : "text-muted-foreground"
                  }`}
                >
                  Masalah
                </button>
              </div>

              {/* View Switcher */}
              <div className="hidden sm:flex items-center bg-muted/60 p-1 rounded-lg border border-border/70">
                <button
                  onClick={() => setViewMode("grid")}
                  className={`p-1.5 rounded-md transition-all ${
                    viewMode === "grid" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
                  }`}
                  title="Tampilan Grid Kartu"
                >
                  <LayoutGrid className="h-3.5 w-3.5" />
                </button>
                <button
                  onClick={() => setViewMode("table")}
                  className={`p-1.5 rounded-md transition-all ${
                    viewMode === "table" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
                  }`}
                  title="Tampilan Tabel Kompak"
                >
                  <TableIcon className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* Category Filter Pills */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs">
            <span className="text-muted-foreground font-medium shrink-0 flex items-center gap-1">
              <Layers className="h-3 w-3" /> Kategori:
            </span>
            <button
              onClick={() => setCategoryFilter("all")}
              className={`px-3 py-1 rounded-full text-xs font-medium transition-all ${
                categoryFilter === "all"
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "bg-muted/70 text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
            >
              Semua Modul ({endpoints.length})
            </button>
            <button
              onClick={() => setCategoryFilter("peserta")}
              className={`px-3 py-1 rounded-full text-xs font-medium transition-all ${
                categoryFilter === "peserta"
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "bg-muted/70 text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
            >
              Kepesertaan BPJS (1)
            </button>
            <button
              onClick={() => setCategoryFilter("referensi")}
              className={`px-3 py-1 rounded-full text-xs font-medium transition-all ${
                categoryFilter === "referensi"
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "bg-muted/70 text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
            >
              Master Referensi (5)
            </button>
            <button
              onClick={() => setCategoryFilter("pelayanan")}
              className={`px-3 py-1 rounded-full text-xs font-medium transition-all ${
                categoryFilter === "pelayanan"
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "bg-muted/70 text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
            >
              Pelayanan &amp; Rujukan (2)
            </button>
          </div>

          {/* Endpoints Display (Grid or Table) */}
          {filteredEndpoints.length === 0 ? (
            <div className="p-12 text-center rounded-2xl border border-dashed border-border/80 bg-muted/20">
              <Server className="h-10 w-10 mx-auto text-muted-foreground opacity-60 mb-3" />
              <h3 className="font-bold text-foreground text-base">Tidak ada endpoint yang cocok</h3>
              <p className="text-xs text-muted-foreground mt-1">
                Silakan sesuaikan kata kunci pencarian atau filter status.
              </p>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setSearchTerm("");
                  setStatusFilter("all");
                  setCategoryFilter("all");
                }}
                className="mt-4 text-xs"
              >
                Reset Filter
              </Button>
            </div>
          ) : viewMode === "grid" ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
              {filteredEndpoints.map((endpoint) => (
                <ApiEndpointCard
                  key={endpoint.id}
                  endpoint={endpoint}
                  onCheckConnection={handleCheckConnection}
                  onOpenDetails={(ep) => setSelectedEndpoint(ep)}
                />
              ))}
            </div>
          ) : (
            /* Table View */
            <div className="rounded-2xl border border-border/80 overflow-hidden bg-card shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-muted/50 border-b border-border/70 text-muted-foreground font-semibold">
                    <tr>
                      <th className="py-3 px-4">Endpoint</th>
                      <th className="py-3 px-4">Route URL</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4">Latensi</th>
                      <th className="py-3 px-4">Riwayat Bar</th>
                      <th className="py-3 px-4 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60">
                    {filteredEndpoints.map((endpoint) => (
                      <tr key={endpoint.id} className="hover:bg-muted/30 transition-colors">
                        <td className="py-3 px-4">
                          <span className="font-bold text-foreground block">{endpoint.name}</span>
                          <span className="text-[11px] text-muted-foreground">{endpoint.description}</span>
                        </td>
                        <td className="py-3 px-4 font-mono text-[11px] text-muted-foreground">
                          {endpoint.endpoint}
                        </td>
                        <td className="py-3 px-4">
                          <Badge
                            variant="outline"
                            className={
                              endpoint.status === "connected"
                                ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30 text-[10px]"
                                : endpoint.status === "checking"
                                ? "bg-sky-500/10 text-sky-500 border-sky-500/30 text-[10px]"
                                : "bg-muted text-muted-foreground border-border text-[10px]"
                            }
                          >
                            {endpoint.status === "connected"
                              ? "Connected"
                              : endpoint.status === "checking"
                              ? "Testing..."
                              : "Idle"}
                          </Badge>
                        </td>
                        <td className="py-3 px-4 font-mono font-bold text-foreground">
                          {endpoint.responseTime ? `${endpoint.responseTime} ms` : "—"}
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-0.5 h-4 w-28">
                            {(endpoint.history || []).length === 0 ? (
                              <span className="text-[10px] text-muted-foreground font-sans">Belum ada ping</span>
                            ) : (
                              (endpoint.history || []).slice(-10).map((h, i) => (
                                <div
                                  key={i}
                                  className={`flex-1 h-full rounded-xs ${
                                    h.status === "disconnected"
                                      ? "bg-rose-500"
                                      : h.value > 1000
                                      ? "bg-amber-500"
                                      : "bg-emerald-500"
                                  }`}
                                />
                              ))
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setSelectedEndpoint(endpoint)}
                              className="h-7 px-2 text-xs"
                            >
                              Detail
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleCheckConnection(endpoint.id)}
                              className="h-7 px-2 text-xs"
                            >
                              Ping
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
      </main>

      {/* Interactive Endpoint Detail Modal */}
      <EndpointDetailModal
        endpoint={selectedEndpoint}
        isOpen={!!selectedEndpoint}
        onClose={() => setSelectedEndpoint(null)}
        onExecuteTest={(endpointId, params) => handleCheckConnection(endpointId, params)}
      />

      {/* FOOTER WITH NICO & NICOARAMY.COM ATTRIBUTION */}
      <footer className="border-t border-border/80 bg-card/60 backdrop-blur-md mt-16 relative z-10">
        <div className="container mx-auto px-4 sm:px-6 py-8">
          <div className="flex flex-col md:flex-row items-center justify-between gap-6">
            {/* Left info & brand */}
            <div className="space-y-1.5 text-center md:text-left">
              <div className="flex items-center justify-center md:justify-start gap-2 text-foreground font-bold text-sm">
                <Activity className="h-4 w-4 text-primary" />
                <span>BPJS Bridging Monitor (BBM)</span>
                <span className="text-muted-foreground font-normal">| Versi Real-time 2.4</span>
              </div>
              <p className="text-xs text-muted-foreground">
                Platform monitoring performa, uptime &amp; latensi real-time bridging BPJS Kesehatan Indonesia.
              </p>
            </div>

            {/* Author Credit - Only once in footer */}
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <span>Dibuat oleh</span>
              <a
                href="https://nicoaramy.com"
                target="_blank"
                rel="noreferrer"
                className="font-semibold text-foreground hover:text-primary transition-colors underline decoration-primary/40 underline-offset-4 flex items-center gap-1"
              >
                Nico (nicoaramy.com)
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-border/40 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-muted-foreground">
            <span>&copy; {new Date().getFullYear()} BPJS Bridging Monitor. Seluruh hak cipta dilindungi.</span>
            <div className="flex items-center gap-4">
              <span>Penyimpanan Kredensial: Browser Vault (localStorage)</span>
              <span className={`flex items-center gap-1 ${hasCredentials ? "text-emerald-500" : "text-amber-500"}`}>
                <span className={`h-1.5 w-1.5 rounded-full ${hasCredentials ? "bg-emerald-500" : "bg-amber-500"}`}></span>
                {hasCredentials ? "Monitoring Siap" : "Standby (Menunggu Kredensial)"}
              </span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default Dashboard;
