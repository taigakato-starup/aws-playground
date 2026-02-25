# IaC リポジトリ・スタック構成案

プロダクトレベルで運用しやすい CDK / Terraform のディレクトリとスタック分割の案です。

---

## 1. 方針

- **環境ごとにスタック（または workspace）を分ける**。dev / staging / prod でパラメータだけ変え、構成は共通化。
- **レイヤーごとにスタックを分割**し、依存関係を明確に。ネットワーク → データ → アプリ → フロントの順でデプロイ。
- **共通モジュール（VPC、セキュリティグループ、タグ）** をライブラリ化し、重複を避ける。

---

## 2. CDK 構成案

### 2.1 ディレクトリ例

```
aws-playground/
├── docs/
│   └── architecture/          # 今回の設計ドキュメント
├── infra/
│   └── cdk/
│       ├── package.json
│       ├── cdk.json
│       ├── tsconfig.json
│       ├── bin/
│       │   └── app.ts          # 環境ごとにスタックをインスタンス化
│       ├── lib/
│       │   ├── stacks/
│       │   │   ├── network-stack.ts      # VPC, サブネット, NAT, VPC Endpoints
│       │   │   ├── database-stack.ts     # RDS, Secrets Manager
│       │   │   ├── backend-stack.ts      # ECS, ALB, タスク定義
│       │   │   ├── frontend-stack.ts     # S3, CloudFront, (WAF)
│       │   │   └── monitoring-stack.ts   # ロググループ, アラーム, SNS
│       │   ├── constructs/               # 再利用可能なコンストラクト
│       │   │   ├── vpc.ts
│       │   │   ├── ecs-cluster.ts
│       │   │   └── alarms.ts
│       │   └── config/
│       │       └── env.ts                # 環境名 → CIDR, インスタンスサイズ等
│       └── test/
├── services/
│   ├── api/                    # バックエンドアプリ (Dockerfile 等)
│   └── web/                    # フロントエンド (ビルド成果物を S3 へ)
└── .github/
    └── workflows/              # CI/CD (optional)
```

### 2.2 スタックの依存関係（CDK）

```
NetworkStack (VPC, Subnets, NAT, SG の土台)
    ↓
DatabaseStack (RDS, SubnetGroup, SG, Secrets Manager)
    ↓
BackendStack (ECS Cluster, ALB, Fargate Service, タスクロール)
    ↓
FrontendStack (S3, CloudFront, OAI)
MonitoringStack (Log Groups, Alarms, SNS) ← Network や Backend を参照可能
```

### 2.3 環境ごとのパラメータ（config/env.ts の例）

```ts
export const envConfig = {
  dev:     { vpcCidr: '10.0.0.0/16', rdsInstanceClass: 'db.t3.micro', ... },
  staging: { vpcCidr: '10.1.0.0/16', rdsInstanceClass: 'db.t3.small', ... },
  prod:    { vpcCidr: '10.2.0.0/16', rdsInstanceClass: 'db.t3.medium', multiAz: true, ... },
};
```

- `cdk deploy --all -c environment=prod` のように context で環境を切り替え。

---

## 3. Terraform 構成案

### 3.1 ディレクトリ例（環境別ディレクトリ）

```
aws-playground/
├── docs/
│   └── architecture/
├── infra/
│   └── terraform/
│       ├── modules/
│       │   ├── network/        # VPC, subnets, NAT, route tables, SG
│       │   ├── database/       # RDS, subnet group, SG, Secrets Manager
│       │   ├── backend/        # ECS, ALB, task definition, IAM role
│       │   ├── frontend/       # S3, CloudFront, OAC
│       │   └── monitoring/     # CloudWatch log groups, alarms, SNS
│       ├── envs/
│       │   ├── dev/
│       │   │   ├── main.tf     # provider, backend (s3)
│       │   │   ├── variables.tf
│       │   │   ├── terraform.tfvars
│       │   │   └── *.tf        # module 呼び出し
│       │   ├── staging/
│       │   └── prod/
│       └── backend.tf.example # S3 + DynamoDB の backend 例
└── services/
```

### 3.2 モジュールの依存（Terraform）

- `network` の `vpc_id`, `private_subnet_ids`, `alb_sg_id` 等を `database` / `backend` に渡す。
- `database` の `endpoint` や Secrets Manager の ARN を `backend` に渡す。
- `backend` の ALB の DNS 名などを `frontend` に渡す（API のオリジンにする場合）。

### 3.3 実行順序

- `terraform apply` はモジュール間の `depends_on` とデータ参照で順序が決まる。
- 初回は `network` → `database` → `backend` → `frontend` → `monitoring` の順で apply するか、1 つの root モジュールにまとめて一度に apply するかは好みで選択可能。
- **Remote state**: 各環境で S3 backend を使い、state のロックに DynamoDB を利用する。

---

## 4. 共通で推奨すること

- **タグの統一**: すべてのリソースに `Environment`, `Project`, `ManagedBy` を付与。
- **Secrets**: DB パスワード等は IaC に書かず、Secrets Manager の名前だけ参照。初回は手動または別ジョブで作成。
- **出力の共有**: VPC ID、サブネット ID、ALB の URL、CloudFront の URL などを Output で export し、他のスタックや CI/CD から参照できるようにする。
- **ドリフト検知**: 定期的に `cdk diff` / `terraform plan` を実行し、手動変更の有無を確認する。

---

## 5. まず作るなら

1. **NetworkStack / network モジュール**: VPC、Public/Private サブネット、NAT、基本の SG。
2. **DatabaseStack / database モジュール**: RDS（小さいインスタンス）、Private サブネット、SG。
3. **BackendStack / backend モジュール**: ECS Fargate + ALB、または Lambda + API Gateway の最小構成。
4. **FrontendStack / frontend モジュール**: S3 + CloudFront の静的サイト。
5. **MonitoringStack / monitoring モジュール**: ロググループとアラーム 1 本。

この順で実装すると、プロダクトレベルに近い構成を段階的に練習できます。
