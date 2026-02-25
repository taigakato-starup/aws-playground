# ネットワーク・セキュリティ設計

プロダクトレベルで運用しやすいネットワークとセキュリティの具体案です。

---

## 1. VPC 設計

### 1.1 基本方針

- **1 環境 = 1 VPC** とする（dev / staging / prod で別 VPC）。
- 各 VPC は **2 AZ 以上** を使用し、サブネットも AZ ごとに分ける。
- CIDR は環境間で重複しないようにする（例: dev 10.0.0.0/16, staging 10.1.0.0/16, prod 10.2.0.0/16）。

### 1.2 サブネット分割例（/16 を /20 で分割）

| サブネット種別 | 用途 | CIDR 例 (prod) | パブリックIP |
|----------------|------|----------------|--------------|
| Public | ALB, NAT GW | 10.2.0.0/20 (AZ-a), 10.2.16.0/20 (AZ-b) | あり |
| Private (App) | ECS, Lambda, App Runner | 10.2.32.0/20 (AZ-a), 10.2.48.0/20 (AZ-b) | なし |
| Private (Data) | RDS, ElastiCache | 10.2.64.0/20 (AZ-a), 10.2.80.0/20 (AZ-b) | なし |

- **Public**: インターネットゲートウェイへのルートあり。ALB と NAT のみ配置。
- **Private (App)**: 外向きは NAT 経由。アプリケーションのみ。
- **Private (Data)**: アプリサブネットからのみアクセス可能。DB 専用。

### 1.3 ルートテーブル

- **Public**: 0.0.0.0/0 → IGW。
- **Private (App)**: 0.0.0.0/0 → NAT Gateway（同一 AZ 推奨）。
- **Private (Data)**: 0.0.0.0/0 は設定しない（必要なら VPC エンドポイントで AWS API に到達）。

### 1.4 VPC エンドポイント（Private サブネットからの AWS API 用）

NAT を減らしてコスト・経路をシンプルにする場合に推奨。

- **Interface エンドポイント**: ECR (api + dkr), CloudWatch Logs, Secrets Manager, SSM（Session Manager 用）など。
- **Gateway エンドポイント**: S3, DynamoDB（必要なら）。

---

## 2. セキュリティグループ設計

### 2.1 命名規則

`{Environment}-{Layer}-{Service}-{Type}` の例:

- `prod-alb-public-in`
- `prod-app-ecs-in`
- `prod-data-rds-in`

### 2.2 ルール例（最小権限）

| SG | インバウンド | アウトバウンド |
|----|--------------|----------------|
| ALB | 0.0.0.0/0 :443 (HTTPS) | App SG :8080 (アプリポート) |
| ECS (App) | ALB SG :8080 のみ | Data SG :5432 (PostgreSQL), 0.0.0.0/0 :443 (NAT 経由で AWS API 等) |
| RDS (Data) | App SG :5432 のみ | なし（RDS はクライアント側なので） |

- アウトバウンドは「必要な宛先・ポートだけ」に絞る。0.0.0.0/0 全開放は避ける。

### 2.3 フロント（S3 + CloudFront）

- S3 バケットは **パブリックアクセス禁止**。CloudFront の OAI/OAC からのみ読み取り許可。
- CloudFront のみがインターネットに露出。WAF を付与する場合は本番で必須に近い。

---

## 3. データベースまわり

- **RDS**
  - Private (Data) サブネットに配置。パブリックアクセス無効。
  - Security Group は App サブネット（ECS 等）からの 5432/3306 のみ許可。
  - 保存時暗号化有効。SSL 接続強制。
- **接続情報**
  - 接続文字列・パスワードは **Secrets Manager** に格納。アプリは IAM で GetSecretValue。
  - IaC やコードに平文で書かない。

---

## 4. IAM 設計（運用しやすさ）

### 4.1 人間のアクセス

- **SSO (IAM Identity Center)** でロールを割り当て。
- 開発: PowerUser 相当 or 必要なサービスだけ許可したカスタムポリシー。
- 本番変更: 原則 CI/CD のみ。やむを得ずコンソールで触る場合は一時的な権限昇格を検討。

### 4.2 ワークロード（ECS / Lambda）

- **タスクロール / 実行ロール** で、そのサービスに必要な権限だけを付与。
  - 例: 対象 S3 バケット・GetObject, 対象 Secrets Manager の GetSecretValue, 特定の DynamoDB テーブルなど。
- インスタンスプロファイルや広い `*` ポリシーは避ける。

### 4.3 CI/CD（GitHub Actions / CodeBuild など）

- **OIDC で AWS に認証** し、デプロイ用ロールを AssumeRole。アクセスキーを長期的に持たない。
- デプロイロールは「該当環境のスタックの更新」「ECR への push」「必要な KMS」に限定。

---

## 5. 暗号化の統一

| リソース | 方式 |
|----------|------|
| RDS | 保存時暗号化 (KMS)、転送時 TLS |
| S3 | バケット全体 SSE-S3 または SSE-KMS |
| EBS (Fargate は不要) | ボリューム暗号化有効 |
| Secrets Manager | デフォルトで KMS 暗号化 |
| CloudWatch Logs | ログの暗号化（KMS）を有効化推奨 |

---

## 6. チェックリスト（プロダクトレベル）

- [ ] 1 環境 1 VPC、サブネットは Public / Private(App) / Private(Data) に分離
- [ ] DB は Private(Data) のみ、パブリックアクセス無効
- [ ] Security Group は必要最小限（ALB→App→Data の一方向のみ）
- [ ] シークレットは Secrets Manager、IaC に平文なし
- [ ] ワークロードはタスクロール/実行ロールで最小権限
- [ ] S3 はパブリックアクセス禁止、CloudFront 経由のみ
- [ ] 本番のフロント/API には WAF を検討

この方針で CDK / Terraform の「ネットワークスタック」と「セキュリティグループ」を定義すると、セキュリティと運用の両方がしやすくなります。
