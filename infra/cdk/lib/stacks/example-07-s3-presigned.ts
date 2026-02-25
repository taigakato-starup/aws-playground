import * as cdk from 'aws-cdk-lib';
import * as apigateway from 'aws-cdk-lib/aws-apigateway';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as s3 from 'aws-cdk-lib/aws-s3';
import { Construct } from 'constructs';
import { EnvConfig, EnvironmentId } from '../config/env';

export interface Example07S3PresignedProps extends cdk.StackProps {
  envConfig: EnvConfig;
  environment: EnvironmentId;
}

/**
 * 例7: S3 プリ署名 URL アップロード — API Gateway + Lambda（署名発行）+ S3
 */
export class Example07S3PresignedStack extends cdk.Stack {
  public readonly bucket: s3.Bucket;
  public readonly api: apigateway.RestApi;

  constructor(scope: Construct, id: string, props: Example07S3PresignedProps) {
    super(scope, id, props);
    const { envConfig } = props;

    this.bucket = new s3.Bucket(this, 'UploadBucket', {
      bucketName: `${envConfig.prefix}-example07-uploads`,
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      encryption: s3.BucketEncryption.S3_MANAGED,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
      autoDeleteObjects: true,
      cors: [
        { allowedMethods: [s3.HttpMethods.GET, s3.HttpMethods.PUT, s3.HttpMethods.POST], allowedOrigins: ['*'], allowedHeaders: ['*'] },
      ],
    });

    const signFn = new lambda.Function(this, 'SignFn', {
      functionName: `${envConfig.prefix}-example07-sign`,
      runtime: lambda.Runtime.NODEJS_20_X,
      handler: 'index.handler',
      code: lambda.Code.fromInline(`
const AWS = require('aws-sdk');
const s3 = new AWS.S3();
exports.handler = async (event) => {
  const key = (event.queryStringParameters && event.queryStringParameters.key) ? event.queryStringParameters.key : 'uploads/' + Date.now() + '.bin';
  const url = s3.getSignedUrl('putObject', { Bucket: process.env.BUCKET_NAME, Key: key, Expires: 3600 });
  return {
    statusCode: 200,
    headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' },
    body: JSON.stringify({ uploadUrl: url, key })
  };
};
      `),
      environment: { BUCKET_NAME: this.bucket.bucketName },
    });
    this.bucket.grantPut(signFn);

    this.api = new apigateway.RestApi(this, 'Api', {
      restApiName: `${envConfig.prefix}-example07-presigned`,
      defaultCorsPreflightOptions: {
        allowOrigins: apigateway.Cors.ALL_ORIGINS,
        allowMethods: apigateway.Cors.ALL_METHODS,
        allowHeaders: ['Content-Type'],
      },
    });
    this.api.root.addMethod('GET', new apigateway.LambdaIntegration(signFn));

    new cdk.CfnOutput(this, 'BucketName', { value: this.bucket.bucketName });
    new cdk.CfnOutput(this, 'ApiUrl', { value: this.api.url });
  }
}
