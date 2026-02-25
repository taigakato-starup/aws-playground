import * as cdk from 'aws-cdk-lib';
import * as events from 'aws-cdk-lib/aws-events';
import * as targets from 'aws-cdk-lib/aws-events-targets';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as sqs from 'aws-cdk-lib/aws-sqs';
import { Construct } from 'constructs';
import { EnvConfig, EnvironmentId } from '../config/env';

export interface Example15EventBridgePipelineProps extends cdk.StackProps {
  envConfig: EnvConfig;
  environment: EnvironmentId;
}

/**
 * 例15: イベント駆動パイプライン — EventBridge + 複数 Lambda
 */
export class Example15EventBridgePipelineStack extends cdk.Stack {
  public readonly bus: events.EventBus;

  constructor(scope: Construct, id: string, props: Example15EventBridgePipelineProps) {
    super(scope, id, props);
    const { envConfig } = props;

    this.bus = new events.EventBus(this, 'Bus', {
      eventBusName: `${envConfig.prefix}-example15`,
    });

    const handler1 = new lambda.Function(this, 'Handler1', {
      functionName: `${envConfig.prefix}-example15-handler1`,
      runtime: lambda.Runtime.NODEJS_20_X,
      handler: 'index.handler',
      code: lambda.Code.fromInline(`
exports.handler = async (event) => { console.log('Handler1', JSON.stringify(event)); return {}; };
      `),
    });

    const handler2 = new lambda.Function(this, 'Handler2', {
      functionName: `${envConfig.prefix}-example15-handler2`,
      runtime: lambda.Runtime.NODEJS_20_X,
      handler: 'index.handler',
      code: lambda.Code.fromInline(`
exports.handler = async (event) => { console.log('Handler2', JSON.stringify(event)); return {}; };
      `),
    });

    new events.Rule(this, 'RuleOrder', {
      eventBus: this.bus,
      ruleName: `${envConfig.prefix}-example15-order`,
      eventPattern: {
        source: ['playground.example15'],
        detailType: ['OrderCreated'],
      },
      targets: [
        new targets.LambdaFunction(handler1),
        new targets.LambdaFunction(handler2),
      ],
    });

    new cdk.CfnOutput(this, 'EventBusName', { value: this.bus.eventBusName });
  }
}
