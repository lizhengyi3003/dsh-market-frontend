export interface Version {
  id: string;
  version: string;
  publishedAt: string;
  dshEngine: string | null;
  compatibility: 'compatible' | 'incompatible' | 'unknown';
  installSource: {
    type: 'npm' | 'git';
    registry?: string;
    url?: string;
    commit?: string;
    path?: string;
  };
  artifact?: {id: string; status: string} | null;
}
export interface Source {
  id: string;
  name: string;
  url: string;
  kind: string;
  enabled: boolean;
  maxEntries: number;
  lastSuccessfulAt: string | null;
  priority: number;
  _count?: {plugins: number};
  syncs?: SyncTask[];
}
export interface Plugin {
  id: string;
  title: string;
  packageName: string;
  description: string;
  tags: string[];
  author?: string;
  category?: string;
  homepage?: string;
  repository?: {url: string};
  source: Source;
  lastSyncedAt: string;
  latestVersion?: Version | null;
  versionCount: number;
  versions?: Version[];
}
export interface CatalogPage {
  items: Plugin[];
  total: number;
  page: number;
  pageSize: number;
  pages: number;
  dshVersion: string;
}
export interface Stats {
  plugins: number;
  versions: number;
  sources: number;
  lastSuccessfulAt: string | null;
  cachedBytes: string;
  cacheHits: number;
  dshVersion: string;
}
export interface SyncTask {
  id: string;
  sourceId: string;
  source: Source;
  status: string;
  mode: string;
  processed: number;
  total: number;
  added: number;
  updated: number;
  unchanged: number;
  removed: number;
  requestCount: number;
  receivedBytes: number;
  retries: number;
  cursor: number;
  error?: string;
  startedAt?: string;
  finishedAt?: string;
  createdAt: string;
  snapshot?: {
    sha256: string;
    originUrl: string;
    fetchedAt: string;
    byteSize: number;
  } | null;
}
export interface Artifact {
  id: string;
  versionId: string;
  status: string;
  expectedHash: string | null;
  actualHash: string | null;
  downloaded: string;
  size: string;
  hits: number;
  resumeCount: number;
  fallbackCount: number;
  error?: string;
  updatedAt: string;
  version: Version & {plugin: Plugin};
}
export interface CachePage {
  items: Artifact[];
  usedBytes: string;
  maxBytes: number;
}
export interface AgentRun {
  id: string;
  prompt: string;
  status: string;
  answer: string | null;
  error: string | null;
  model: string;
  webSearch: boolean;
  reasoningEffort: string;
  fast: boolean;
  serviceTier: string | null;
  sources: {title: string; url: string}[];
  createdAt: string;
  calls: {
    id: string;
    tool: string;
    arguments: unknown;
    result: unknown;
    durationMs: number;
  }[];
}
