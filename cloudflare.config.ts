import {bindings, type CloudflareConfig, type ConfigContext} from 'cf/config';

const accountId = 'd08d42f9b1e53cc1648cdc9c1eab5a0e';
const productionBackendOrigin = 'https://dsh-market-origin.feichuan.ltd';

export default ({mode}: ConfigContext) => {
  const production = mode === 'production';
  const preview = mode === 'preview';
  const backendOrigin =
    production || preview
      ? productionBackendOrigin
      : process.env.DSH_MARKET_BACKEND_ORIGIN || 'http://127.0.0.1:4311';

  return {
    accountId,
    worker: {
      name: preview ? 'dsh-market-frontend-preview' : 'dsh-market-frontend',
      compatibilityDate: '2026-12-06',
      entrypoint: './src/worker.ts',
      env: {
        BACKEND_ORIGIN: bindings.text(backendOrigin),
        ...(mode === 'development'
          ? {}
          : {
              CF_ACCESS_CLIENT_ID: bindings.secret(),
              CF_ACCESS_CLIENT_SECRET: bindings.secret(),
            }),
      },
      assets: {
        notFoundHandling: 'single-page-application',
        runWorkerFirst: [
          '/api/*',
          '/npm/*',
          ...(mode === 'development' ? [] : ['/assets/*']),
          '/marketplace.json',
          '/healthz',
          '/readyz',
          '/.*',
          '/*/.*',
        ],
      },
      // The production hostname is routed only after preview validation.
      // Preview versions are protected by a Worker-scoped Access policy.
      workersDev: false,
      previewUrls: preview,
      observability: {
        enabled: true,
        headSamplingRate: 0.1,
        redactQueryString: true,
        logs: {
          enabled: true,
          headSamplingRate: 0.1,
          invocationLogs: true,
          persist: true,
        },
        traces: {
          enabled: true,
          headSamplingRate: 0.1,
          persist: true,
        },
      },
    },
  } satisfies CloudflareConfig;
};
