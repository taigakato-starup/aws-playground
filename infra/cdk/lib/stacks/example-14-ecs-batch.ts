import * as cdk from 'aws-cdk-lib';
import * as ec2 from 'aws-cdk-lib/aws-ec2';
import * as ecs from 'aws-cdk-lib/aws-ecs';
import * as sqs from 'aws-cdk-lib/aws-sqs';
import * as iam from 'aws-cdk-lib/aws-iam';
import { Construct } from 'constructs';
import { EnvConfig, EnvironmentId } from '../config/env';

export interface Example14EcsBatchProps extends cdk.StackProps {
  envConfig: EnvConfig;
  environment: EnvironmentId;
}

/**
 * 例14: ECS バッチジョブ（並列タスク）— ECS Fargate + SQS
 */
export class Example14EcsBatchStack extends cdk.Stack {
  public readonly queue: sqs.Queue;
  public readonly cluster: ecs.Cluster;

  constructor(scope: Construct, id: string, props: Example14EcsBatchProps) {
    super(scope, id, props);
    const { envConfig } = props;

    const vpc = new ec2.Vpc(this, 'Vpc', {
      vpcName: `${envConfig.prefix}-example14`,
      maxAzs: 2,
      natGateways: 0,
    });

    this.queue = new sqs.Queue(this, 'JobQueue', {
      queueName: `${envConfig.prefix}-example14-jobs`,
      visibilityTimeout: cdk.Duration.minutes(5),
      removalPolicy: cdk.RemovalPolicy.DESTROY,
    });

    this.cluster = new ecs.Cluster(this, 'Cluster', {
      clusterName: `${envConfig.prefix}-example14`,
      vpc,
    });

    const taskDef = new ecs.FargateTaskDefinition(this, 'TaskDef', {
      memoryLimitMiB: 512,
      cpu: 256,
      runtimePlatform: {
        cpuArchitecture: ecs.CpuArchitecture.X86_64,
        operatingSystemFamily: ecs.OperatingSystemFamily.LINUX,
      },
    });
    taskDef.addContainer('worker', {
      image: ecs.ContainerImage.fromRegistry('public.ecr.aws/docker/library/busybox:latest'),
      command: ['sh', '-c', 'echo "Batch job"; sleep 10'],
      logging: ecs.LogDrivers.awsLogs({ streamPrefix: 'example14' }),
    });
    taskDef.taskRole.addToPrincipalPolicy(
      new iam.PolicyStatement({
        actions: ['sqs:ReceiveMessage', 'sqs:DeleteMessage', 'sqs:GetQueueAttributes'],
        resources: [this.queue.queueArn],
      })
    );

    new cdk.CfnOutput(this, 'QueueUrl', { value: this.queue.queueUrl });
    new cdk.CfnOutput(this, 'ClusterName', { value: this.cluster.clusterName });
    new cdk.CfnOutput(this, 'TaskDefinitionArn', { value: taskDef.taskDefinitionArn });
  }
}
