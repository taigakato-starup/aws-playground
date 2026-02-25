import * as cdk from 'aws-cdk-lib';
import * as kinesis from 'aws-cdk-lib/aws-kinesis';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as lambdaEventSources from 'aws-cdk-lib/aws-lambda-event-sources';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import { Construct } from 'constructs';
import { EnvConfig, EnvironmentId } from '../config/env';

export interface Example16KinesisStreamProps extends cdk.StackProps {
  envConfig: EnvConfig;
  environment: EnvironmentId;
}

/**
 * 例16: ストリーム処理 — Kinesis Data Streams + Lambda + DynamoDB（集計結果）
 */
export class Example16KinesisStreamStack extends cdk.Stack {
  public readonly stream: kinesis.Stream;

  constructor(scope: Construct, id: string, props: Example16KinesisStreamProps) {
    super(scope, id, props);
    const { envConfig } = props;

    this.stream = new kinesis.Stream(this, 'Stream', {
      streamName: `${envConfig.prefix}-example16`,
      shardCount: 1,
      retentionPeriod: cdk.Duration.hours(24),
    });

    const resultTable = new dynamodb.Table(this, 'ResultTable', {
      tableName: `${envConfig.prefix}-example16-counts`,
      partitionKey: { name: 'key', type: dynamodb.AttributeType.STRING },
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
    });

    const processorFn = new lambda.Function(this, 'ProcessorFn', {
      functionName: `${envConfig.prefix}-example16-processor`,
      runtime: lambda.Runtime.NODEJS_20_X,
      handler: 'index.handler',
      code: lambda.Code.fromInline(`
exports.handler = async (event) => {
  for (const record of event.Records || []) {
    const payload = Buffer.from(record.kinesis.data, 'base64').toString();
    console.log('Kinesis record:', payload);
  }
  return {};
};
      `),
      environment: { RESULT_TABLE: resultTable.tableName },
    });
    this.stream.grantRead(processorFn);
    resultTable.grantReadWriteData(processorFn);
    processorFn.addEventSource(
      new lambdaEventSources.KinesisEventSource(this.stream, {
        batchSize: 100,
        startingPosition: lambda.StartingPosition.LATEST,
      })
    );

    new cdk.CfnOutput(this, 'StreamName', { value: this.stream.streamName });
    new cdk.CfnOutput(this, 'ResultTableName', { value: resultTable.tableName });
  }
}
