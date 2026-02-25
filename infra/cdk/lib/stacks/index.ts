import { Construct } from 'constructs';
import { EnvConfig, EnvironmentId, ExampleId } from '../config/env';
import { Example01StaticLandingStack } from './example-01-static-landing';
import { Example02SpaStack } from './example-02-spa';
import { Example03AssetsStack } from './example-03-assets';
import { Example04ContactFormStack } from './example-04-contact-form';
import { Example05TodoCrudStack } from './example-05-todo-crud';
import { Example06CognitoDashboardStack } from './example-06-cognito-dashboard';
import { Example07S3PresignedStack } from './example-07-s3-presigned';
import { Example08MailQueueStack } from './example-08-mail-queue';
import { Example09ImageResizeStack } from './example-09-image-resize';
import { Example10CacheApiStack } from './example-10-cache-api';
import { Example11SseRealtimeStack } from './example-11-sse-realtime';
import { Example12CsvBatchStack } from './example-12-csv-batch';
import { Example13StepFunctionsWorkflowStack } from './example-13-stepfunctions-workflow';
import { Example14EcsBatchStack } from './example-14-ecs-batch';
import { Example15EventBridgePipelineStack } from './example-15-eventbridge-pipeline';
import { Example16KinesisStreamStack } from './example-16-kinesis-stream';

const stackConstructors = {
  1: Example01StaticLandingStack,
  2: Example02SpaStack,
  3: Example03AssetsStack,
  4: Example04ContactFormStack,
  5: Example05TodoCrudStack,
  6: Example06CognitoDashboardStack,
  7: Example07S3PresignedStack,
  8: Example08MailQueueStack,
  9: Example09ImageResizeStack,
  10: Example10CacheApiStack,
  11: Example11SseRealtimeStack,
  12: Example12CsvBatchStack,
  13: Example13StepFunctionsWorkflowStack,
  14: Example14EcsBatchStack,
  15: Example15EventBridgePipelineStack,
  16: Example16KinesisStreamStack,
} as const;

export interface CreateStackProps {
  scope: Construct;
  envConfig: EnvConfig;
  environment: EnvironmentId;
  exampleId: ExampleId;
  stackId: string;
  env: { account?: string; region?: string };
}

export function createExampleStack(props: CreateStackProps): void {
  const { scope, envConfig, environment, exampleId, stackId, env } = props;
  const Ctor = stackConstructors[exampleId];
  if (!Ctor) return;
  new Ctor(scope, stackId, {
    envConfig,
    environment,
    env,
  } as any);
}

export { stackConstructors };
