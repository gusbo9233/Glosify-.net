import { defineConfig } from 'orval'

export default defineConfig({
  browser: {
    input: process.env.GLOSIFY_SPEC ?? './openapi.json',
    output: {
      target: './src/api/generated/client.ts',
      client: 'fetch',
      mode: 'single',
      override: {
        mutator: { path: './src/api/request.ts', name: 'request' },
        fetch: { includeHttpResponseReturnType: false },
      },
    },
  },
})
