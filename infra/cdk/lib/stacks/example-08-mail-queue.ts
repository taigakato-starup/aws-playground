import * as cdk from 'aws-cdk-lib';
import * as apigateway from 'aws-cdk-lib/aws-apigateway';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as sqs from 'aws-cdk-lib/aws-sqs';
import * as lambdaEventSources from 'aws-cdk-lib/aws-lambda-event-sources';
import { Construct } from 'constructs';
import { EnvConfig, EnvironmentId } from '../config/env';

export interface Example08MailQueueProps extends cdk.StackProps {
  envConfig: EnvConfig;
  environment: EnvironmentId;
}

/**
 * 例8: メール送信キュー — API → SQS → Lambda(Consumer) → SES
 */
export class Example08MailQueueStack extends cdk.Stack {
  public readonly queue: sqs.Queue;
  public readonly api: apigateway.RestApi;

  constructor(scope: Construct, id: string, props: Example08MailQueueProps) {
    super(scope, id, props);
    const { envConfig } = props;

    const dlq = new sqs.Queue(this, 'DLQ', {
      queueName: `${envConfig.prefix}-example08-mail-dlq`,
      retentionPeriod: cdk.Duration.days(14),
      removalPolicy: cdk.RemovalPolicy.DESTROY,
    });

    this.queue = new sqs.Queue(this, 'MailQueue', {
      queueName: `${envConfig.prefix}-example08-mail`,
      visibilityTimeout: cdk.Duration.seconds(60),
      deadLetterQueue: { queue: dlq, maxReceiveCount: 3 },
      removalPolicy: cdk.RemovalPolicy.DESTROY,
    });

    const producerFn = new lambda.Function(this, 'ProducerFn', {
      functionName: `${envConfig.prefix}-example08-producer`,
      runtime: lambda.Runtime.NODEJS_20_X,
      handler: 'index.handler',
      code: lambda.Code.fromInline(`
const AWS = require('aws-sdk');
const sqs = new AWS.SQS();
exports.handler = async (event) => {
  const body = JSON.parse(event.body || '{}');
  await sqs.sendMessage({
    QueueUrl: process.env.QUEUE_URL,
    MessageBody: JSON.stringify({ to: body.to, subject: body.subject, text: body.text })
  }).promise();
  return {
    statusCode: 202,
    headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' },
    body: JSON.stringify({ message: 'Queued' })
  };
};
      `),
      environment: { QUEUE_URL: this.queue.queueUrl },
    });
    this.queue.grantSendMessages(producerFn);

    const consumerFn = new lambda.Function(this, 'ConsumerFn', {
      functionName: `${envConfig.prefix}-example08-consumer`,
      runtime: lambda.Runtime.NODEJS_20_X,
      handler: 'index.handler',
      code: lambda.Code.fromInline(`
exports.handler = async (event) => {
  for (const record of event.Records || []) {
    const body = JSON.parse(record.body || '{}');
    console.log('Would send email:', body);
    // SES 送信はここで実装
  }
  return {};
};
      `),
    });
    consumerFn.addEventSource(new lambdaEventSources.SqsEventSource(this.queue, { batchSize: 10 }));

    this.api = new apigateway.RestApi(this, 'Api', {
      restApiName: `${envConfig.prefix}-example08-mail-queue`,
      defaultCorsPreflightOptions: {
        allowOrigins: apigateway.Cors.ALL_ORIGINS,
        allowMethods: apigateway.Cors.ALL_METHODS,
        allowHeaders: ['Content-Type'],
      },
    });
    this.api.root.addMethod('POST', new apigateway.LambdaIntegration(producerFn));

    new cdk.CfnOutput(this, 'QueueUrl', { value: this.queue.queueUrl });
    new cdk.CfnOutput(this, 'ApiUrl', { value: this.api.url });
  }
}
