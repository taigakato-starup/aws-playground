# GitHub Actions 用 IAM ポリシー（CI ユーザー）

`github-actions-aws-playground` など、CDK デプロイ専用の IAM ユーザーに付与するポリシー例です。  
**最小権限** を意識しつつ、CDK bootstrap とデプロイに必要な操作だけを許可します。

---

## 必須: SSM（CDK bootstrap バージョン確認）

CDK はデプロイ前に **bootstrap のバージョン** を SSM パラメータで確認します。  
これがないと次のエラーになります。

```
User: arn:aws:iam::***:user/github-actions-aws-playground is not authorized to perform: ssm:GetParameter on resource: arn:aws:ssm:***:***:parameter/cdk-bootstrap/hnb659fds/version
```

以下では **ssm:GetParameters** を CDK 用パラメータに限定して許可しています。

---

## iam:PassRole の制限（推奨）

`iam:PassRole` に `Resource: "*"` だけを付けると、「どのサービスにもロールを渡せる」となり過大な権限になります。  
IAM のベストプラクティスでは **iam:PassedToService** 条件で「渡してよいサービス」を列挙します。

このポリシーでは、CDK が実際にロールを渡す先（Lambda, ECS, API Gateway, EventBridge など）だけを許可しています。  
足りないサービスが出たら、その都度 `iam:PassedToService` の配列に追加してください。

---

## ポリシー JSON 全体（コピー用）

`ap-northeast-1` のみ許可する例です。リージョンは必要に応じて変更してください。

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "CDKBootstrapAndDeploy",
      "Effect": "Allow",
      "Action": [
        "cloudformation:*",
        "s3:GetObject",
        "s3:PutObject",
        "s3:ListBucket",
        "s3:DeleteObject",
        "s3:GetBucketLocation",
        "iam:CreateRole",
        "iam:DeleteRole",
        "iam:GetRole",
        "iam:AttachRolePolicy",
        "iam:DetachRolePolicy",
        "iam:PutRolePolicy",
        "iam:DeleteRolePolicy",
        "sts:GetCallerIdentity"
      ],
      "Resource": "*"
    },
    {
      "Sid": "PassRoleToServices",
      "Effect": "Allow",
      "Action": "iam:PassRole",
      "Resource": "*",
      "Condition": {
        "StringEquals": {
          "iam:PassedToService": [
            "lambda.amazonaws.com",
            "ecs-tasks.amazonaws.com",
            "ec2.amazonaws.com",
            "cloudformation.amazonaws.com",
            "apigateway.amazonaws.com",
            "events.amazonaws.com",
            "elasticloadbalancing.amazonaws.com",
            "kinesis.amazonaws.com",
            "cognito-idp.amazonaws.com",
            "sns.amazonaws.com",
            "codedeploy.amazonaws.com"
          ]
        }
      }
    },
    {
      "Sid": "CDKBootstrapVersionCheck",
      "Effect": "Allow",
      "Action": [
        "ssm:GetParameter"
      ],
      "Resource": "arn:aws:ssm:ap-northeast-1:*:parameter/cdk-bootstrap/*"
    },
    {
      "Sid": "CDKDeployedResources",
      "Effect": "Allow",
      "Action": [
        "lambda:*",
        "apigateway:*",
        "dynamodb:*",
        "sqs:*",
        "s3:*",
        "cloudfront:*",
        "events:*",
        "kinesis:*",
        "logs:*",
        "ec2:*",
        "ecs:*",
        "elasticache:*",
        "rds:*",
        "cognito-idp:*",
        "ses:*",
        "sns:*",
        "kms:Decrypt",
        "kms:DescribeKey"
      ],
      "Resource": "*",
      "Condition": {
        "StringEquals": {
          "aws:RequestedRegion": "ap-northeast-1"
        }
      }
    }
  ]
}
```

---

## 設定手順

1. **IAM コンソール** → **ユーザー** → `github-actions-aws-playground` を選択
2. **許可の追加** → **インラインポリシーを作成**（または新しいマネージドポリシーを作成してアタッチ）
3. **JSON** タブに上記を貼り付け
4. ポリシー名を付けて保存（例: `CDKDeployPolicy`）

複数リージョンにデプロイする場合は、`CDKBootstrapVersionCheck` の `Resource` を  
`arn:aws:ssm:*:*:parameter/cdk-bootstrap/*` に変更し、  
`CDKDeployedResources` の `Condition` を削除またはリージョン追加してください。

---

## 今回のエラーを直すだけなら

既存ポリシーに **次の 1 ブロックだけ** 追加しても構いません。

```json
{
  "Sid": "CDKBootstrapVersionCheck",
  "Effect": "Allow",
  "Action": [
    "ssm:GetParameter"
  ],
  "Resource": "arn:aws:ssm:ap-northeast-1:*:parameter/cdk-bootstrap/*"
}
```

保存後、GitHub Actions のワークフローを再実行してください。
