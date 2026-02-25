import * as cdk from 'aws-cdk-lib';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import * as stepfunctions from 'aws-cdk-lib/aws-stepfunctions';
import * as tasks from 'aws-cdk-lib/aws-stepfunctions-tasks';
import { Construct } from 'constructs';
import { EnvConfig, EnvironmentId } from '../config/env';

export interface Example12CsvBatchProps extends cdk.StackProps {
  envConfig: EnvConfig;
  environment: EnvironmentId;
}

/**
 * 例12: 大量 CSV 集計バッチ — S3 + Lambda 並列 + Step Functions + DynamoDB（集計結果）
 */
export class Example12CsvBatchStack extends cdk.Stack {
  public readonly bucket: s3.Bucket;
  public readonly stateMachine: stepfunctions.StateMachine;

  constructor(scope: Construct, id: string, props: Example12CsvBatchProps) {
    super(scope, id, props);
    const { envConfig } = props;

    this.bucket = new s3.Bucket(this, 'CsvBucket', {
      bucketName: `${envConfig.prefix}-example12-csv`,
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
      autoDeleteObjects: true,
    });

    const resultTable = new dynamodb.Table(this, 'ResultTable', {
      tableName: `${envConfig.prefix}-example12-results`,
      partitionKey: { name: 'jobId', type: dynamodb.AttributeType.STRING },
      sortKey: { name: 'partId', type: dynamodb.AttributeType.STRING },
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
    });

    const processPartFn = new lambda.Function(this, 'ProcessPartFn', {
      functionName: `${envConfig.prefix}-example12-process-part`,
      runtime: lambda.Runtime.NODEJS_20_X,
      handler: 'index.handler',
      code: lambda.Code.fromInline(`
exports.handler = async (event) => {
  const { jobId, partId, s3Bucket, s3Key } = event;
  console.log('Process part', jobId, partId, s3Bucket, s3Key);
  return { jobId, partId, count: 0 };
};
      `),
      environment: { RESULT_TABLE: resultTable.tableName },
    });
    this.bucket.grantRead(processPartFn);
    resultTable.grantReadWriteData(processPartFn);

    const processTask = new tasks.LambdaInvoke(this, 'ProcessPart', {
      lambdaFunction: processPartFn,
      payload: stepfunctions.TaskInput.fromObject({
        jobId: stepfunctions.JsonPath.stringAt('$.jobId'),
        partId: stepfunctions.JsonPath.stringAt('$.partId'),
        s3Bucket: this.bucket.bucketName,
        s3Key: stepfunctions.JsonPath.stringAt('$.s3Key'),
      }),
    });

    const definition = processTask;

    this.stateMachine = new stepfunctions.StateMachine(this, 'StateMachine', {
      stateMachineName: `${envConfig.prefix}-example12-csv-batch`,
      definition,
    });

    new cdk.CfnOutput(this, 'BucketName', { value: this.bucket.bucketName });
    new cdk.CfnOutput(this, 'StateMachineArn', { value: this.stateMachine.stateMachineArn });
  }
}
