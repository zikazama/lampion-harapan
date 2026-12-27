import { MongoClient } from "mongodb";

// Koneksi MongoDB Atlas dengan cache global agar hemat koneksi di serverless.
// Env:
//   MONGODB_URI  connection string Atlas (wajib)
//   MONGODB_DB   nama database (opsional, default "lampion_harapan")

export class MongoNotConfiguredError extends Error {
  constructor() {
    super(
      "Database belum dikonfigurasi: set env MONGODB_URI (connection string MongoDB Atlas) " +
        "di .env.local untuk lokal, atau di Environment Variables untuk deploy (mis. Vercel). " +
        "Lihat .env.example dan bagian \"Setup MongoDB Atlas\" di README."
    );
    this.name = "MongoNotConfiguredError";
    this.code = "MONGODB_NOT_CONFIGURED";
  }
}

const DB_NAME = process.env.MONGODB_DB || "lampion_harapan";

let cached = globalThis.__lampionMongo;
if (!cached) {
  cached = globalThis.__lampionMongo = {
    client: null,
    promise: null,
    indexesPromise: null,
    reportsIndexesPromise: null,
    amensIndexesPromise: null,
    visitorsIndexesPromise: null,
  };
}

export async function getDb() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new MongoNotConfiguredError();

  if (!cached.promise) {
    const client = new MongoClient(uri, {
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 10000,
    });
    cached.promise = client.connect().then((connected) => {
      cached.client = connected;
      return connected;
    });
    cached.promise.catch(() => {
      cached.promise = null;
      cached.client = null;
    });
  }

  const client = await cached.promise;
  return client.db(DB_NAME);
}

export async function getWishesCollection() {
  const db = await getDb();
  const wishes = db.collection("wishes");
  if (!cached.indexesPromise) {
    cached.indexesPromise = (async () => {
      await wishes.createIndex({ code: 1 }, { unique: true });
      await wishes.createIndex({ createdAt: -1 });
      await wishes.createIndex({ lanternColor: 1, createdAt: -1 });
    })();
    cached.indexesPromise.catch(() => {
      cached.indexesPromise = null;
    });
  }
  await cached.indexesPromise;
  return wishes;
}

export async function getReportsCollection() {
  const db = await getDb();
  const reports = db.collection("reports");
  if (!cached.reportsIndexesPromise) {
    cached.reportsIndexesPromise = (async () => {
      await reports.createIndex({ code: 1, createdAt: -1 });
      await reports.createIndex({ reporterHash: 1, code: 1 });
    })();
    cached.reportsIndexesPromise.catch(() => {
      cached.reportsIndexesPromise = null;
    });
  }
  await cached.reportsIndexesPromise;
  return reports;
}

export async function getAmensCollection() {
  const db = await getDb();
  const amens = db.collection("amens");
  if (!cached.amensIndexesPromise) {
    cached.amensIndexesPromise = (async () => {
      await amens.createIndex({ code: 1, visitorHash: 1 }, { unique: true });
      await amens.createIndex({ visitorHash: 1, createdAt: -1 });
    })();
    cached.amensIndexesPromise.catch(() => {
      cached.amensIndexesPromise = null;
    });
  }
  await cached.amensIndexesPromise;
  return amens;
}

export async function getVisitorsCollection() {
  const db = await getDb();
  const visitors = db.collection("visitors");
  if (!cached.visitorsIndexesPromise) {
    cached.visitorsIndexesPromise = (async () => {
      await visitors.createIndex({ visitorHash: 1 }, { unique: true });
      await visitors.createIndex({ lastSeenAt: -1 });
    })();
    cached.visitorsIndexesPromise.catch(() => {
      cached.visitorsIndexesPromise = null;
    });
  }
  await cached.visitorsIndexesPromise;
  return visitors;
}

export function mongoErrorResponse(err) {
  if (err instanceof MongoNotConfiguredError || err?.code === "MONGODB_NOT_CONFIGURED") {
    return { status: 503, body: { error: err.message } };
  }
  if (err?.name?.startsWith?.("Mongo")) {
    console.error(
      "[mongodb]",
      err.name,
      String(err.message || "").replace(/mongodb(\+srv)?:\/\/[^\s"']+/gi, "mongodb://***")
    );
    return {
      status: 503,
      body: {
        error:
          "Tidak bisa terhubung ke MongoDB Atlas. Periksa MONGODB_URI, database user, " +
          "dan Network Access (IP allowlist) di Atlas.",
      },
    };
  }
  return null;
}
