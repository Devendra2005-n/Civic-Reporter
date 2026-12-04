import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";
import dns from "dns";
import tls from "tls";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load backend/.env before any route, model, or service reads process.env
dotenv.config({ path: path.resolve(__dirname, "..", ".env") });
dotenv.config();

// Merge OS system root CAs (fixes "unable to verify the first certificate" on Windows without disabling TLS verification)
try {
  if (typeof tls.getCACertificates === "function" && typeof tls.setDefaultCACertificates === "function") {
    const mergedCAs = new Set([
      ...tls.getCACertificates("default"),
      ...tls.getCACertificates("system"),
    ]);
    tls.setDefaultCACertificates([...mergedCAs]);
  }
} catch (e) {
  console.warn("System CA setup skipped:", e.message);
}

// Guard DNS override so SRV lookups succeed even when local ISP/Windows DNS refuses _mongodb._tcp SRV queries
try {
  if (process.env.NODE_ENV !== "production") {
    dns.setServers(["1.1.1.1", "8.8.8.8"]);
  }
} catch (e) {
  console.warn("DNS override skipped:", e.message);
}
