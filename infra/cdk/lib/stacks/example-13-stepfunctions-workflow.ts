import * as cdk from 'aws-cdk-lib';
import * as stepfunctions from 'aws-cdk-lib/aws-stepfunctions';
import * as tasks from 'aws-cdk-lib/aws-stepfunctions-tasks';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as sns from 'aws-cdk-lib/aws-sns';
import { Construct } from 'constructs';
import { EnvConfig, EnvironmentId } from '../config/env';

export interface Example13StepFunctionsWorkflowProps extends cdk.StackProps {
  envConfig: EnvConfig;
  environment: EnvironmentId;
}

/**
 * 例13: Step Functions ワークフロー（承認付き）— 申請 → 承認待ち → 通知
 */
export class Example13StepFunctionsWorkflowStack extends cdk.Stack {
  public readonly stateMachine: stepfunctions.StateMachine;

  constructor(scope: Construct, id: string, props: Example13StepFunctionsWorkflowProps) {
    super(scope, id, props);
    const { envConfig } = props;

    const submitFn = new lambda.Function(this, 'SubmitFn', {
      functionName: `${envConfig.prefix}-example13-submit`,
      runtime: lambda.Runtime.NODEJS_20_X,
      handler: 'index.handler',
      code: lambda.Code.fromInline(`
exports.handler = async (event) => ({ requestId: event.requestId || 'req-' + Date.now(), status: 'pending' });
      `),
    });

    const notifyTopic = new sns.Topic(this, 'NotifyTopic', {
      topicName: `${envConfig.prefix}-example13-notify`,
    });

    const notifyTask = new tasks.SnsPublish(this, 'Notify', {
      topic: notifyTopic,
      message: stepfunctions.TaskInput.fromObject({
        message: 'Workflow step completed',
        requestId: stepfunctions.JsonPath.stringAt('$.submitResult.Payload.requestId'),
      }),
    });

    const submitTask = new tasks.LambdaInvoke(this, 'Submit', {
      lambdaFunction: submitFn,
      payload: stepfunctions.TaskInput.fromObject({
        requestId: stepfunctions.JsonPath.stringAt('$.requestId'),
      }),
      resultPath: '$.submitResult',
    });

    const pass = new stepfunctions.Pass(this, 'ApprovalWait', {
      result: { value: 'Human approval placeholder' },
    });

    const definition = submitTask.next(pass).next(notifyTask);

    this.stateMachine = new stepfunctions.StateMachine(this, 'StateMachine', {
      stateMachineName: `${envConfig.prefix}-example13-workflow`,
      definition,
    });

    new cdk.CfnOutput(this, 'StateMachineArn', { value: this.stateMachine.stateMachineArn });
    new cdk.CfnOutput(this, 'NotifyTopicArn', { value: notifyTopic.topicArn });
  }
}
