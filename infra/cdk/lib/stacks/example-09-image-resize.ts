import * as cdk from 'aws-cdk-lib';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as s3n from 'aws-cdk-lib/aws-s3-notifications';
import { Construct } from 'constructs';
import { EnvConfig, EnvironmentId } from '../config/env';

export interface Example09ImageResizeProps extends cdk.StackProps {
  envConfig: EnvConfig;
  environment: EnvironmentId;
}

/**
 * 例9: 画像リサイズパイプライン — S3 イベント → Lambda
 */
export class Example09ImageResizeStack extends cdk.Stack {
  public readonly sourceBucket: s3.Bucket;
  public readonly outputBucket: s3.Bucket;

  constructor(scope: Construct, id: string, props: Example09ImageResizeProps) {
    super(scope, id, props);
    const { envConfig } = props;

    this.sourceBucket = new s3.Bucket(this, 'SourceBucket', {
      bucketName: `${envConfig.prefix}-example09-source`,
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
      autoDeleteObjects: true,
    });

    this.outputBucket = new s3.Bucket(this, 'OutputBucket', {
      bucketName: `${envConfig.prefix}-example09-output`,
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
      autoDeleteObjects: true,
    });

    const resizeFn = new lambda.Function(this, 'ResizeFn', {
      functionName: `${envConfig.prefix}-example09-resize`,
      runtime: lambda.Runtime.NODEJS_20_X,
      handler: 'index.handler',
      code: lambda.Code.fromInline(`
exports.handler = async (event) => {
  for (const record of event.Records || []) {
    const bucket = record.s3.bucket.name;
    const key = decodeURIComponent(record.s3.object.key.replace(/\\+/g, ' '));
    console.log('Resize:', bucket, key, '-> output bucket');
    // 実装: getObject → リサイズ(sharp等) → putObject to output bucket
  }
  return {};
};
      `),
      environment: {
        OUTPUT_BUCKET: this.outputBucket.bucketName,
      },
    });
    this.sourceBucket.grantRead(resizeFn);
    this.outputBucket.grantWrite(resizeFn);

    this.sourceBucket.addEventNotification(
      s3.EventType.OBJECT_CREATED,
      new s3n.LambdaDestination(resizeFn),
      { prefix: 'uploads/' }
    );

    new cdk.CfnOutput(this, 'SourceBucketName', { value: this.sourceBucket.bucketName });
    new cdk.CfnOutput(this, 'OutputBucketName', { value: this.outputBucket.bucketName });
  }
}
