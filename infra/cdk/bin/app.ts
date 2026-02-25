#!/usr/bin/env node
import 'source-map-support/register';
import * as cdk from 'aws-cdk-lib';
import { createExampleStack } from '../lib/stacks';
import { envConfig, isExampleId, type EnvironmentId, type ExampleId } from '../lib/config/env';

const app = new cdk.App();

const exampleNum = parseInt(app.node.tryGetContext('example') ?? '1', 10);
const environment = (app.node.tryGetContext('environment') ?? 'dev') as EnvironmentId;

if (!isExampleId(exampleNum)) {
  throw new Error(`Invalid example: ${exampleNum}. Use 1-16.`);
}

const envConfigForEnv = envConfig[environment];
const stackId = `Playground-Example${String(exampleNum).padStart(2, '0')}-${environment}`;

createExampleStack({
  scope: app,
  envConfig: envConfigForEnv,
  environment,
  exampleId: exampleNum as ExampleId,
  stackId,
  env: {
    account: process.env.CDK_DEFAULT_ACCOUNT,
    region: process.env.CDK_DEFAULT_REGION,
  },
});
