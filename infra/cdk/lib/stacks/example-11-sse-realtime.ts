import * as cdk from 'aws-cdk-lib';
import * as apigateway from 'aws-cdk-lib/aws-apigateway';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import { Construct } from 'constructs';
import { EnvConfig, EnvironmentId } from '../config/env';

export interface Example11SseRealtimeProps extends cdk.StackProps {
  envConfig: EnvConfig;
  environment: EnvironmentId;
}

/**
 * 例11: SSE 簡易リアルタイム — API Gateway HTTP API + Lambda（短いストリームのイメージ）
 * 注: Lambda は長時間接続に不向きのため、ここでは「イベントを1回返す」形で構成
 */
export class Example11SseRealtimeStack extends cdk.Stack {
  public readonly apiUrl: string;

  constructor(scope: Construct, id: string, props: Example11SseRealtimeProps) {
    super(scope, id, props);
    const { envConfig } = props;

    const sseFn = new lambda.Function(this, 'SseFn', {
      functionName: `${envConfig.prefix}-example11-sse`,
      runtime: lambda.Runtime.NODEJS_20_X,
      handler: 'index.handler',
      code: lambda.Code.fromInline(`
exports.handler = async (event) => {
  const body = JSON.stringify({ time: new Date().toISOString(), event: 'tick' });
  return {
    statusCode: 200,
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Access-Control-Allow-Origin': '*'
    },
    body
  };
};
      `),
    });

    const api = new apigateway.RestApi(this, 'Api', {
      restApiName: `${envConfig.prefix}-example11-sse`,
      defaultCorsPreflightOptions: {
        allowOrigins: apigateway.Cors.ALL_ORIGINS,
        allowMethods: apigateway.Cors.ALL_METHODS,
        allowHeaders: ['Content-Type'],
      },
    });
    api.root.addMethod('GET', new apigateway.LambdaIntegration(sseFn));

    this.apiUrl = api.url;
    new cdk.CfnOutput(this, 'ApiUrl', { value: api.url });
  }
}
