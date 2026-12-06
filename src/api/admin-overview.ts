export interface AdminOverview {
  generatedAt: string;
  windowStartedAt: string;
  catalog: {
    plugins: number;
    versions: number;
    sources: number;
    lastSuccessfulAt: string | null;
    dshVersion: string;
  };
  sources: null | {
    total: number;
    enabled: number;
    pending: number;
    items: {
      id: string;
      name: string;
      kind: string;
      enabled: boolean;
      plugins: number;
      lastSuccessfulAt: string | null;
      latestStatus: string | null;
    }[];
  };
  sync: null | {
    running: number;
    queued: number;
    succeeded24h: number;
    failed24h: number;
    interrupted24h: number;
    successRate24h: number | null;
    items: {
      id: string;
      sourceName: string;
      status: string;
      processed: number;
      total: number;
      createdAt: string;
      finishedAt: string | null;
    }[];
  };
  cache: null | {
    ready: number;
    failed: number;
    queued: number;
    downloading: number;
    usedBytes: string;
    maxBytes: number;
    hits: number;
  };
  users: null | {total: number; administrators: number; registered24h: number};
  audit: null | {
    items: {
      id: string;
      action: string;
      outcome: string;
      createdAt: string;
      actor: {email: string} | null;
    }[];
  };
}
