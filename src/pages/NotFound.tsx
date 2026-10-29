import { useLocation } from "react-router-dom";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { ShieldAlert, Home, ExternalLink } from "lucide-react";

const NotFound = () => {
  const location = useLocation();

  useEffect(() => {
    console.error(
      "404 Error: User attempted to access non-existent route:",
      location.pathname
    );
  }, [location.pathname]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-background text-foreground p-4 relative">
      <div className="text-center max-w-md p-8 rounded-2xl border border-border/80 bg-card/80 backdrop-blur-md shadow-2xl space-y-4">
        <div className="p-3 w-16 h-16 rounded-2xl bg-rose-500/10 text-rose-500 mx-auto flex items-center justify-center">
          <ShieldAlert className="h-8 w-8" />
        </div>
        <h1 className="text-4xl font-extrabold font-mono tracking-tight text-foreground">404</h1>
        <p className="text-base text-muted-foreground">
          Halaman yang Anda tuju tidak ditemukan atau telah dipindahkan.
        </p>
        <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
          <Button asChild className="w-full sm:w-auto bg-primary hover:bg-primary/90 text-primary-foreground">
            <a href="/" className="flex items-center gap-2">
              <Home className="h-4 w-4" />
              Kembali ke Dashboard
            </a>
          </Button>
          <Button variant="outline" asChild className="w-full sm:w-auto border-border">
            <a href="https://nicoaramy.com" target="_blank" rel="noreferrer" className="flex items-center gap-1.5 text-xs">
              <span>nicoaramy.com</span>
              <ExternalLink className="h-3 w-3" />
            </a>
          </Button>
        </div>
      </div>
    </div>
  );
};

export default NotFound;
