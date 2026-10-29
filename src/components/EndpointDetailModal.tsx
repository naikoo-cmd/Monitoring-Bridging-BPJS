import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Check, Copy, Play, CheckCircle, AlertCircle, Clock, Server, FileJson } from "lucide-react";
import type { ApiEndpoint } from "@/pages/Dashboard";

interface EndpointDetailModalProps {
  endpoint: ApiEndpoint | null;
  isOpen: boolean;
  onClose: () => void;
  onExecuteTest: (endpointId: string, customParams?: Record<string, string>) => Promise<unknown>;
}

export default function EndpointDetailModal({
  endpoint,
  isOpen,
  onClose,
  onExecuteTest,
}: EndpointDetailModalProps) {
  const [copied, setCopied] = useState(false);
  const [isExecuting, setIsExecuting] = useState(false);
  const [testResult, setTestResult] = useState<{
    status: "idle" | "success" | "error";
    duration?: number;
    response?: unknown;
    errorMsg?: string;
  }>({ status: "idle" });

  const [cardNumber, setCardNumber] = useState("0000000000001");
  const [serviceDate, setServiceDate] = useState(new Date().toISOString().split("T")[0]);

  if (!endpoint) return null;

  const handleCopyEndpoint = () => {
    navigator.clipboard.writeText(endpoint.endpoint);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleRunTest = async () => {
    setIsExecuting(true);
    setTestResult({ status: "idle" });
    const startTime = Date.now();
    try {
      const res = await onExecuteTest(endpoint.id, { cardNumber, serviceDate });
      const duration = Date.now() - startTime;
      setTestResult({
        status: "success",
        duration,
        response: res,
      });
    } catch (err: unknown) {
      const duration = Date.now() - startTime;
      const errorMsg = err instanceof Error ? err.message : "Gagal menghubungi endpoint BPJS Kesehatan";
      setTestResult({
        status: "error",
        duration,
        errorMsg,
      });
    } finally {
      setIsExecuting(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-[700px] max-h-[90vh] overflow-y-auto bg-card border-border shadow-2xl p-6">
        <DialogHeader className="space-y-2 pb-3 border-b border-border/60">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2">
              <Badge variant="outline" className="bg-primary/10 text-primary border-primary/30 font-mono text-xs">
                GET
              </Badge>
              <DialogTitle className="text-xl font-bold">{endpoint.name}</DialogTitle>
            </div>
            <Badge
              variant="outline"
              className={
                endpoint.status === "connected"
                  ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30"
                  : "bg-rose-500/10 text-rose-500 border-rose-500/30"
              }
            >
              {endpoint.status === "connected" ? "Operational" : "Disconnected"}
            </Badge>
          </div>
          <DialogDescription className="text-xs sm:text-sm text-muted-foreground">
            {endpoint.description}
          </DialogDescription>
        </DialogHeader>

        {/* Endpoint path box */}
        <div className="p-3 rounded-lg bg-muted/40 border border-border/80 flex items-center justify-between gap-3">
          <code className="text-xs font-mono text-foreground break-all">{endpoint.endpoint}</code>
          <Button
            variant="ghost"
            size="sm"
            onClick={handleCopyEndpoint}
            className="h-7 px-2 text-xs flex items-center gap-1 shrink-0"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copied ? "Tersalin" : "Salin"}</span>
          </Button>
        </div>

        <Tabs defaultValue="tester" className="w-full pt-2">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="tester">Interactive Tester</TabsTrigger>
            <TabsTrigger value="headers">Bridging Headers</TabsTrigger>
          </TabsList>

          <TabsContent value="tester" className="space-y-4 pt-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="card-input" className="text-xs font-medium">Nomor Kartu BPJS</Label>
                <Input
                  id="card-input"
                  value={cardNumber}
                  onChange={(e) => setCardNumber(e.target.value)}
                  placeholder="0000000000001"
                  className="font-mono text-xs h-9"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="date-input" className="text-xs font-medium">Tanggal Layanan</Label>
                <Input
                  id="date-input"
                  type="date"
                  value={serviceDate}
                  onChange={(e) => setServiceDate(e.target.value)}
                  className="font-mono text-xs h-9"
                />
              </div>
            </div>

            <Button
              onClick={handleRunTest}
              disabled={isExecuting}
              className="w-full bg-primary hover:bg-primary/90 text-primary-foreground font-semibold flex items-center justify-center gap-2"
            >
              <Play className={`h-4 w-4 ${isExecuting ? "animate-spin" : ""}`} />
              {isExecuting ? "Menguji Koneksi Endpoint..." : "Jalankan Tes Permintaan (Live Call)"}
            </Button>

            {/* Test result display */}
            {testResult.status !== "idle" && (
              <div className="space-y-2 pt-2 animate-fade-in">
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-1.5 font-medium">
                    {testResult.status === "success" ? (
                      <CheckCircle className="h-4 w-4 text-emerald-500" />
                    ) : (
                      <AlertCircle className="h-4 w-4 text-rose-500" />
                    )}
                    <span>
                      {testResult.status === "success" ? "Permintaan Berhasil" : "Permintaan Gagal"}
                    </span>
                  </div>
                  {testResult.duration && (
                    <div className="flex items-center gap-1 font-mono text-muted-foreground">
                      <Clock className="h-3 w-3" />
                      {testResult.duration}ms
                    </div>
                  )}
                </div>

                <div className="p-3 rounded-lg bg-slate-950 text-slate-100 font-mono text-xs max-h-48 overflow-y-auto border border-slate-800">
                  <pre className="whitespace-pre-wrap">
                    {testResult.status === "success"
                      ? JSON.stringify(testResult.response, null, 2)
                      : testResult.errorMsg}
                  </pre>
                </div>
              </div>
            )}
          </TabsContent>

          <TabsContent value="headers" className="space-y-3 pt-3">
            <div className="text-xs text-muted-foreground">
              Header autentikasi standar yang diproses untuk setiap permintaan bridging BPJS:
            </div>
            <div className="rounded-lg border border-border/80 overflow-hidden text-xs">
              <table className="w-full">
                <thead className="bg-muted/50 border-b border-border/70 text-left">
                  <tr>
                    <th className="p-2.5 font-medium text-muted-foreground">Header Key</th>
                    <th className="p-2.5 font-medium text-muted-foreground">Deskripsi / Format</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/50 font-mono">
                  <tr>
                    <td className="p-2.5 font-bold text-primary">X-cons-id</td>
                    <td className="p-2.5 text-muted-foreground">Consumer ID dari BPJS Kesehatan</td>
                  </tr>
                  <tr>
                    <td className="p-2.5 font-bold text-primary">X-timestamp</td>
                    <td className="p-2.5 text-muted-foreground">Unix Timestamp (UTC seconds)</td>
                  </tr>
                  <tr>
                    <td className="p-2.5 font-bold text-primary">X-signature</td>
                    <td className="p-2.5 text-muted-foreground">HMAC-SHA256(consId + &amp; + timestamp, secretKey)</td>
                  </tr>
                  <tr>
                    <td className="p-2.5 font-bold text-primary">user_key</td>
                    <td className="p-2.5 text-muted-foreground">User Key aplikasi V-Claim / Trust Mark</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
