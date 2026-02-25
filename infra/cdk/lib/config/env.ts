/**
 * 環境別パラメータ（dev / staging / prod）
 */
export type EnvironmentId = 'dev' | 'staging' | 'prod';

export interface EnvConfig {
  vpcCidr: string;
  /** スタック名・リソース名のプレフィックス用 */
  prefix: string;
}

export const envConfig: Record<EnvironmentId, EnvConfig> = {
  dev: {
    vpcCidr: '10.0.0.0/16',
    prefix: 'playground-dev',
  },
  staging: {
    vpcCidr: '10.1.0.0/16',
    prefix: 'playground-staging',
  },
  prod: {
    vpcCidr: '10.2.0.0/16',
    prefix: 'playground-prod',
  },
};

export const EXAMPLE_IDS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16] as const;
export type ExampleId = (typeof EXAMPLE_IDS)[number];

export function isExampleId(n: number): n is ExampleId {
  return n >= 1 && n <= 16;
}
