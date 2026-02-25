import * as cdk from 'aws-cdk-lib';
import * as apigateway from 'aws-cdk-lib/aws-apigateway';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as ses from 'aws-cdk-lib/aws-ses';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import { Construct } from 'constructs';
import { EnvConfig, EnvironmentId } from '../config/env';

export interface Example04ContactFormProps extends cdk.StackProps {
  envConfig: EnvConfig;
  environment: EnvironmentId;
}

/**
 * 例4: お問い合わせフォーム + メール送信 — API Gateway + Lambda + SES
 */
export class Example04ContactFormStack extends cdk.Stack {
  public readonly api: apigateway.RestApi;

  constructor(scope: Construct, id: string, props: Example04ContactFormProps) {
    super(scope, id, props);
    const { envConfig } = props;

    const logTable = new dynamodb.Table(this, 'LogTable', {
      tableName: `${envConfig.prefix}-example04-contact-log`,
      partitionKey: { name: 'id', type: dynamodb.AttributeType.STRING },
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
    });

    const sendMailFn = new lambda.Function(this, 'SendMailFn', {
      functionName: `${envConfig.prefix}-example04-send-mail`,
      runtime: lambda.Runtime.NODEJS_20_X,
      handler: 'index.handler',
      code: lambda.Code.fromInline(`
exports.handler = async (event) => {
  const body = JSON.parse(event.body || '{}');
  // SES 送信は SDK で実装。ここではログのみ。
  console.log('Contact form:', body);
  return {
    statusCode: 200,
    headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' },
    body: JSON.stringify({ message: 'Received' })
  };
};
      `),
      environment: {
        LOG_TABLE_NAME: logTable.tableName,
      },
    });
    logTable.grantReadWriteData(sendMailFn);

    this.api = new apigateway.RestApi(this, 'Api', {
      restApiName: `${envConfig.prefix}-example04-contact`,
      defaultCorsPreflightOptions: {
        allowOrigins: apigateway.Cors.ALL_ORIGINS,
        allowMethods: apigateway.Cors.ALL_METHODS,
        allowHeaders: ['Content-Type'],
      },
    });
    this.api.root.addMethod('POST', new apigateway.LambdaIntegration(sendMailFn));

    new cdk.CfnOutput(this, 'ApiUrl', { value: this.api.url });
    new cdk.CfnOutput(this, 'LogTableName', { value: logTable.tableName });
  }
}
