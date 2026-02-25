import * as cdk from 'aws-cdk-lib';
import * as apigateway from 'aws-cdk-lib/aws-apigateway';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as cognito from 'aws-cdk-lib/aws-cognito';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as cloudfront from 'aws-cdk-lib/aws-cloudfront';
import * as origins from 'aws-cdk-lib/aws-cloudfront-origins';
import { Construct } from 'constructs';
import { EnvConfig, EnvironmentId } from '../config/env';

export interface Example06CognitoDashboardProps extends cdk.StackProps {
  envConfig: EnvConfig;
  environment: EnvironmentId;
}

/**
 * 例6: 認証付きダッシュボード — Cognito User Pools + API Gateway (Lambda Authorizer) + Lambda
 */
export class Example06CognitoDashboardStack extends cdk.Stack {
  public readonly userPool: cognito.UserPool;
  public readonly api: apigateway.RestApi;

  constructor(scope: Construct, id: string, props: Example06CognitoDashboardProps) {
    super(scope, id, props);
    const { envConfig } = props;

    this.userPool = new cognito.UserPool(this, 'UserPool', {
      userPoolName: `${envConfig.prefix}-example06`,
      selfSignUpEnabled: true,
      signInAliases: { email: true },
      autoVerify: { email: true },
      removalPolicy: cdk.RemovalPolicy.DESTROY,
    });
    const userPoolClient = this.userPool.addClient('WebClient', {
      authFlows: { userPassword: true, userSrp: true },
    });

    const authorizerFn = new lambda.Function(this, 'AuthorizerFn', {
      functionName: `${envConfig.prefix}-example06-authorizer`,
      runtime: lambda.Runtime.NODEJS_20_X,
      handler: 'index.handler',
      code: lambda.Code.fromInline(`
exports.handler = async (event) => {
  const token = event.authorizationToken;
  if (!token || !token.startsWith('Bearer ')) {
    throw new Error('Unauthorized');
  }
  return { principalId: 'user', policyDocument: event.methodArn ? { Version: '2012-10-17', Statement: [{ Action: 'execute-api:Invoke', Effect: 'Allow', Resource: event.methodArn }] } : {} };
};
      `),
    });

    const dashboardFn = new lambda.Function(this, 'DashboardFn', {
      functionName: `${envConfig.prefix}-example06-dashboard`,
      runtime: lambda.Runtime.NODEJS_20_X,
      handler: 'index.handler',
      code: lambda.Code.fromInline(`
exports.handler = async () => ({
  statusCode: 200,
  headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' },
  body: JSON.stringify({ message: 'Dashboard data' })
});
      `),
    });

    this.api = new apigateway.RestApi(this, 'Api', {
      restApiName: `${envConfig.prefix}-example06-dashboard-api`,
      defaultCorsPreflightOptions: {
        allowOrigins: apigateway.Cors.ALL_ORIGINS,
        allowMethods: apigateway.Cors.ALL_METHODS,
        allowHeaders: ['Content-Type', 'Authorization'],
      },
    });
    const auth = new apigateway.RequestAuthorizer(this, 'Auth', {
      handler: authorizerFn,
      identitySources: [apigateway.IdentitySource.header('Authorization')],
    });
    this.api.root.addMethod('GET', new apigateway.LambdaIntegration(dashboardFn), { authorizer: auth });

    const frontBucket = new s3.Bucket(this, 'FrontBucket', {
      bucketName: `${envConfig.prefix}-example06-dashboard-web`,
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
      autoDeleteObjects: true,
    });
    new cloudfront.Distribution(this, 'Distribution', {
      defaultBehavior: {
        origin: origins.S3BucketOrigin.withBucketDefaults(frontBucket),
        viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
      },
      defaultRootObject: 'index.html',
      errorResponses: [
        { httpStatus: 404, responseHttpStatus: 200, responsePagePath: '/index.html' },
      ],
    });

    new cdk.CfnOutput(this, 'UserPoolId', { value: this.userPool.userPoolId });
    new cdk.CfnOutput(this, 'UserPoolClientId', { value: userPoolClient.userPoolClientId });
    new cdk.CfnOutput(this, 'ApiUrl', { value: this.api.url });
  }
}
