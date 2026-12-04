import mongoose from "mongoose";

let connectingPromise = null;
let retryTimer = null;
let retryDelayMs = 5000;
let listenersAttached = false;

const MAX_RETRY_DELAY_MS = 30000;

const attachConnectionListeners = () => {
  if (listenersAttached) return;
  listenersAttached = true;

  mongoose.connection.on("connected", () => {
    retryDelayMs = 5000;
    if (retryTimer) {
      clearTimeout(retryTimer);
      retryTimer = null;
    }
  });

  mongoose.connection.on("disconnected", () => {
    console.warn("⚠️ MongoDB disconnected. Scheduling reconnect...");
    scheduleReconnect();
  });

  mongoose.connection.on("error", (err) => {
    console.error("❌ MongoDB runtime error:", err.message);
  });
};

const scheduleReconnect = () => {
  if (retryTimer || mongoose.connection.readyState === 1 || !process.env.MONGO_URI) {
    return;
  }

  const delay = retryDelayMs;
  retryDelayMs = Math.min(retryDelayMs * 2, MAX_RETRY_DELAY_MS);

  retryTimer = setTimeout(() => {
    retryTimer = null;
    connectDB();
  }, delay);

  // Don't keep test/CLI scripts alive purely for a reconnect timer
  if (typeof retryTimer.unref === "function") {
    retryTimer.unref();
  }
};

const diagnoseConnectionFailure = (error) => {
  const msg = String(error?.message || "");
  const serverReasons = [];
  if (error?.reason?.servers) {
    for (const [host, desc] of error.reason.servers) {
      if (desc?.error?.message) {
        serverReasons.push(`${host}: ${desc.error.message}`);
      }
    }
  }

  console.error("❌ MongoDB Connection Warning:", msg);
  if (serverReasons.length > 0) {
    console.error("   Details:", serverReasons[0]);
  }
  if (/certificate|TLS|SSL/i.test(msg + " " + serverReasons.join(" "))) {
    console.error("   Hint: TLS certificate verification failed. Ensure Node has system CAs (Node 22.15+/24 or --use-system-ca).");
  } else if (/querySrv|ENOTFOUND|ECONNREFUSED/i.test(msg)) {
    console.error("   Hint: DNS SRV lookup failed. Check internet connectivity or DNS settings.");
  }
};

const connectDB = async () => {
  const mongoUri = process.env.MONGO_URI;
  if (!mongoUri) {
    console.warn("⚠️ MONGO_URI is not defined in environment variables. Database connection skipped.");
    return false;
  }

  attachConnectionListeners();

  if (mongoose.connection.readyState === 1) {
    return true;
  }

  if (connectingPromise) {
    return connectingPromise;
  }

  connectingPromise = (async () => {
    try {
      const conn = await mongoose.connect(mongoUri, {
        serverSelectionTimeoutMS: 20000,
        connectTimeoutMS: 15000,
        socketTimeoutMS: 45000,
        family: 4,
      });

      retryDelayMs = 5000;
      console.log(`✅ MongoDB Connected: ${conn.connection.host}`);
      return true;
    } catch (error) {
      diagnoseConnectionFailure(error);
      scheduleReconnect();
      return false;
    } finally {
      connectingPromise = null;
    }
  })();

  return connectingPromise;
};

export const ensureDBConnection = async () => {
  if (mongoose.connection.readyState === 1) {
    return true;
  }
  return connectDB();
};

export default connectDB;
