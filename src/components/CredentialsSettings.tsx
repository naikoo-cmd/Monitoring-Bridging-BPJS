import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { Settings, KeyRound, Shield, Save, Eye, EyeOff, Trash2, CheckCircle2, Globe } from "lucide-react";

export interface Credentials {
  consId: string;
  userKey: string;
  secretKey: string;
  baseUrl?: string;
}

interface CredentialsSettingsProps {
  triggerClassName?: string;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  onCredentialsSaved?: (credentials: Credentials) => void;
  onCredentialsCleared?: () => void;
}

export default function CredentialsSettings({
  triggerClassName,
  open: externalOpen,
  onOpenChange: externalOnOpenChange,
  onCredentialsSaved,
  onCredentialsCleared,
}: CredentialsSettingsProps) {
  const [credentials, setCredentials] = useState<Credentials>({
    consId: "",
    userKey: "",
    secretKey: "",
    baseUrl: "",
  });
  const [showConsId, setShowConsId] = useState(false);
  const [showUserKey, setShowUserKey] = useState(false);
  const [showSecretKey, setShowSecretKey] = useState(false);
  const [isConnected, setIsConnected] = useState(false);
  const [internalOpen, setInternalOpen] = useState(false);

  const isControlled = externalOpen !== undefined;
  const isOpen = isControlled ? externalOpen : internalOpen;
  const setIsOpen = (val: boolean) => {
    if (isControlled) {
      externalOnOpenChange?.(val);
    } else {
      setInternalOpen(val);
    }
  };

  const { toast } = useToast();

  useEffect(() => {
    const savedCredentials = localStorage.getItem("bpjs_credentials");
    if (savedCredentials) {
      try {
        const parsed = JSON.parse(savedCredentials);
        setCredentials(parsed);
        setIsConnected(!!parsed.consId && !!parsed.userKey && !!parsed.secretKey);
      } catch (error) {
        console.error("Error parsing saved credentials:", error);
      }
    } else {
      setIsConnected(false);
    }
  }, [isOpen]);

  const handleInputChange = (field: keyof Credentials, value: string) => {
    setCredentials((prev) => ({ ...prev, [field]: value }));
  };

  const handleSave = () => {
    if (!credentials.consId?.trim() || !credentials.userKey?.trim() || !credentials.secretKey?.trim()) {
      toast({
        title: "Perhatian",
        description: "Semua field kredensial (Cons ID, User Key, Secret Key) wajib diisi untuk mengaktifkan pemantauan.",
        variant: "destructive",
      });
      return;
    }

    try {
      localStorage.setItem("bpjs_credentials", JSON.stringify(credentials));
      setIsConnected(true);
      onCredentialsSaved?.(credentials);
      toast({
        title: "Kredensial Berhasil Disimpan",
        description: "Aplikasi sekarang aktif dan siap melakukan monitoring langsung ke server BPJS.",
      });
      setIsOpen(false);
    } catch {
      toast({
        title: "Error",
        description: "Gagal menyimpan credentials ke localStorage browser.",
        variant: "destructive",
      });
    }
  };

  const handleClear = () => {
    localStorage.removeItem("bpjs_credentials");
    setCredentials({ consId: "", userKey: "", secretKey: "", baseUrl: "" });
    setIsConnected(false);
    onCredentialsCleared?.();
    toast({
      title: "Kredensial Dihapus",
      description: "Aplikasi kembali ke mode siaga (standby) hingga kredensial baru dimasukkan.",
    });
    setIsOpen(false);
  };

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className={`h-9 px-3 border-border/80 bg-background/80 hover:bg-muted/60 transition-all text-xs font-medium rounded-lg flex items-center gap-2 ${triggerClassName || ""}`}
        >
          <Settings className="h-3.5 w-3.5 text-muted-foreground" />
          <span>Pengaturan Kredensial</span>
          {isConnected ? (
            <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" title="Kredensial Aktif" />
          ) : (
            <span className="h-2 w-2 rounded-full bg-amber-500" title="Kredensial Belum Terisi" />
          )}
        </Button>
      </DialogTrigger>

      <DialogContent className="sm:max-w-[620px] bg-card border-border shadow-2xl p-6 rounded-2xl">
        <DialogHeader className="space-y-1.5 pb-3 border-b border-border/60">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-primary/10 border border-primary/20 text-primary">
                <Shield className="h-5 w-5" />
              </div>
              <div>
                <DialogTitle className="text-lg font-bold text-foreground">
                  Kredensial BPJS Bridging
                </DialogTitle>
                <DialogDescription className="text-xs text-muted-foreground">
                  Masukkan Cons ID, User Key, &amp; Secret Key resmi dari BPJS Kesehatan
                </DialogDescription>
              </div>
            </div>

            {isConnected ? (
              <Badge variant="outline" className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30 text-xs flex items-center gap-1 font-medium">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Aktif
              </Badge>
            ) : (
              <Badge variant="outline" className="bg-amber-500/10 text-amber-500 border-amber-500/30 text-xs">
                Belum Terisi
              </Badge>
            )}
          </div>
        </DialogHeader>

        <div className="space-y-4 pt-3">
          {/* Consumer ID */}
          <div className="space-y-1.5">
            <Label htmlFor="consId" className="text-xs font-semibold flex items-center gap-1.5">
              <KeyRound className="h-3.5 w-3.5 text-primary" />
              Consumer ID (Cons ID) *
            </Label>
            <div className="relative">
              <Input
                id="consId"
                type={showConsId ? "text" : "password"}
                value={credentials.consId}
                onChange={(e) => handleInputChange("consId", e.target.value)}
                placeholder="Masukkan Cons ID resmi"
                className="font-mono text-xs pr-10 h-9"
              />
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="absolute right-1 top-1 h-7 w-7 p-0 text-muted-foreground"
                onClick={() => setShowConsId(!showConsId)}
              >
                {showConsId ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              </Button>
            </div>
          </div>

          {/* User Key */}
          <div className="space-y-1.5">
            <Label htmlFor="userKey" className="text-xs font-semibold flex items-center gap-1.5">
              <KeyRound className="h-3.5 w-3.5 text-teal-500" />
              User Key *
            </Label>
            <div className="relative">
              <Input
                id="userKey"
                type={showUserKey ? "text" : "password"}
                value={credentials.userKey}
                onChange={(e) => handleInputChange("userKey", e.target.value)}
                placeholder="Masukkan User Key V-Claim / Antrean"
                className="font-mono text-xs pr-10 h-9"
              />
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="absolute right-1 top-1 h-7 w-7 p-0 text-muted-foreground"
                onClick={() => setShowUserKey(!showUserKey)}
              >
                {showUserKey ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              </Button>
            </div>
          </div>

          {/* Secret Key */}
          <div className="space-y-1.5">
            <Label htmlFor="secretKey" className="text-xs font-semibold flex items-center gap-1.5">
              <Shield className="h-3.5 w-3.5 text-emerald-500" />
              Secret Key (Untuk Signature HMAC-SHA256) *
            </Label>
            <div className="relative">
              <Input
                id="secretKey"
                type={showSecretKey ? "text" : "password"}
                value={credentials.secretKey}
                onChange={(e) => handleInputChange("secretKey", e.target.value)}
                placeholder="Masukkan Secret Key"
                className="font-mono text-xs pr-10 h-9"
              />
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="absolute right-1 top-1 h-7 w-7 p-0 text-muted-foreground"
                onClick={() => setShowSecretKey(!showSecretKey)}
              >
                {showSecretKey ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              </Button>
            </div>
          </div>

          {/* Optional Proxy Base URL */}
          <div className="space-y-1.5">
            <Label htmlFor="baseUrl" className="text-xs font-semibold flex items-center gap-1.5 text-muted-foreground">
              <Globe className="h-3.5 w-3.5" />
              Custom Proxy / Base URL (Opsional)
            </Label>
            <Input
              id="baseUrl"
              type="text"
              value={credentials.baseUrl || ""}
              onChange={(e) => handleInputChange("baseUrl", e.target.value)}
              placeholder="Kosongkan untuk default (/bpjs-api proxy)"
              className="font-mono text-xs h-9"
            />
            <p className="text-[10px] text-muted-foreground">
              Default menggunakan proxy lokal Vite (<code>/bpjs-api</code>) agar terhindar dari pemblokiran CORS oleh server BPJS.
            </p>
          </div>

          {/* Security notice */}
          <div className="p-3 rounded-xl bg-muted/40 border border-border/70 text-[11px] text-muted-foreground space-y-1 leading-relaxed">
            <div className="font-semibold text-foreground flex items-center gap-1.5">
              <Shield className="h-3 w-3 text-emerald-500" />
              Kerahasiaan Kredensial
            </div>
            <p>
              Data disimpan sepenuhnya di penyimpanan lokal (<code>localStorage</code>) browser Anda. Aplikasi tidak akan melakukan request apapun sebelum ketiga kredensial di atas terisi lengkap.
            </p>
          </div>

          {/* Actions */}
          <div className="flex items-center justify-between gap-2 pt-2 border-t border-border/60">
            {isConnected ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleClear}
                className="text-xs text-rose-500 hover:text-rose-600 hover:bg-rose-500/10 flex items-center gap-1"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Hapus &amp; Reset</span>
              </Button>
            ) : <div />}

            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsOpen(false)}
                className="text-xs"
              >
                Tutup
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={handleSave}
                className="bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-xs flex items-center gap-1.5 shadow-sm"
              >
                <Save className="h-3.5 w-3.5" />
                <span>Simpan &amp; Mulai Monitoring</span>
              </Button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
