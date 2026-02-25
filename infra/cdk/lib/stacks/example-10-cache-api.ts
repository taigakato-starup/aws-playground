import * as cdk from 'aws-cdk-lib';
import * as apigateway from 'aws-cdk-lib/aws-apigateway';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as ec2 from 'aws-cdk-lib/aws-ec2';
import * as elasticache from 'aws-cdk-lib/aws-elasticache';
import * as rds from 'aws-cdk-lib/aws-rds';
import { Construct } from 'constructs';
import { EnvConfig, EnvironmentId } from '../config/env';

export interface Example10CacheApiProps extends cdk.StackProps {
  envConfig: EnvConfig;
  environment: EnvironmentId;
}

/**
 * 例10: キャッシュ付き API — API Gateway + Lambda + ElastiCache(Redis) + RDS
 * 練習用に RDS は省略し、Lambda + ElastiCache のみの最小構成も可能にする
 */
export class Example10CacheApiStack extends cdk.Stack {
  public readonly api: apigateway.RestApi;

  constructor(scope: Construct, id: string, props: Example10CacheApiProps) {
    super(scope, id, props);
    const { envConfig } = props;

    const vpc = new ec2.Vpc(this, 'Vpc', {
      vpcName: `${envConfig.prefix}-example10`,
      maxAzs: 2,
      natGateways: 0,
    });

    const cacheSg = new ec2.SecurityGroup(this, 'CacheSg', {
      vpc,
      description: 'ElastiCache Redis',
    });
    const lambdaSg = new ec2.SecurityGroup(this, 'LambdaSg', {
      vpc,
      description: 'Lambda in VPC',
    });
    cacheSg.connections.allowFrom(lambdaSg, ec2.Port.tcp(6379));

    const subnetGroup = new elasticache.CfnSubnetGroup(this, 'SubnetGroup', {
      description: 'Redis subnet group',
      subnetIds: vpc.privateSubnets.map((s) => s.subnetId),
    });

    const redis = new elasticache.CfnCacheCluster(this, 'Redis', {
      cacheNodeType: 'cache.t3.micro',
      engine: 'redis',
      numCacheNodes: 1,
      cacheSubnetGroupName: subnetGroup.ref,
      vpcSecurityGroupIds: [cacheSg.securityGroupId],
    });
    redis.addDependency(subnetGroup);

    const apiFn = new lambda.Function(this, 'ApiFn', {
      functionName: `${envConfig.prefix}-example10-cache-api`,
      runtime: lambda.Runtime.NODEJS_20_X,
      handler: 'index.handler',
      code: lambda.Code.fromInline(`
exports.handler = async () => {
  // Redis は VPC 内のため、Lambda を VPC に置く必要あり。練習用にキャッシュ未接続のレスポンスを返す。
  return {
    statusCode: 200,
    headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' },
    body: JSON.stringify({ message: 'Cache API', cache: 'configure Redis endpoint in env' })
  };
};
      `),
      vpc,
      vpcSubnets: { subnets: vpc.privateSubnets },
      securityGroups: [lambdaSg],
      environment: {
        REDIS_ENDPOINT: redis.attrRedisEndpointAddress || '',
      },
    });

    this.api = new apigateway.RestApi(this, 'Api', {
      restApiName: `${envConfig.prefix}-example10-cache`,
      defaultCorsPreflightOptions: {
        allowOrigins: apigateway.Cors.ALL_ORIGINS,
        allowMethods: apigateway.Cors.ALL_METHODS,
        allowHeaders: ['Content-Type'],
      },
    });
    this.api.root.addMethod('GET', new apigateway.LambdaIntegration(apiFn));

    new cdk.CfnOutput(this, 'ApiUrl', { value: this.api.url });
    new cdk.CfnOutput(this, 'RedisAddress', { value: redis.attrRedisEndpointAddress || 'N/A' });
  }
}
