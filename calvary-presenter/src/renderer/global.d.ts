import type { OperatorApi, OutputApi } from '@shared/api';

declare global {
  interface Window {
    calvary?: OperatorApi;
    calvaryOutput?: OutputApi;
  }
}

export {};
