-- 잇자리 첫 스키마. 시간은 모두 UTC, 돈 단위는 칸 이름에 적어 둬요(_won = 원, 나머지 양도대금·매출·임대료 = 만 원).

CREATE TABLE users (
  id               INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  email            VARCHAR(190) NOT NULL,
  password_hash    VARCHAR(255) NOT NULL,
  name             VARCHAR(40)  NOT NULL,
  phone            VARCHAR(20)  NULL,
  role             ENUM('seeker','owner','admin') NOT NULL,
  terms_agreed_at  DATETIME(3)  NOT NULL,
  deleted_at       DATETIME(3)  NULL,
  created_at       DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE KEY uq_users_email (email)
) DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE sessions (
  token_hash  CHAR(64)     NOT NULL PRIMARY KEY,
  user_id     INT UNSIGNED NOT NULL,
  created_at  DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  expires_at  DATETIME(3)  NOT NULL,
  KEY ix_sessions_user (user_id),
  CONSTRAINT fk_sessions_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) DEFAULT CHARSET=utf8mb4;

CREATE TABLE preferences (
  user_id     INT UNSIGNED NOT NULL PRIMARY KEY,
  category    VARCHAR(16)  NOT NULL,
  mode        VARCHAR(16)  NOT NULL,
  budget      VARCHAR(8)   NOT NULL,
  residence   VARCHAR(16)  NOT NULL,
  updated_at  DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  CONSTRAINT fk_prefs_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) DEFAULT CHARSET=utf8mb4;

CREATE TABLE listings (
  id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  owner_id        INT UNSIGNED NOT NULL,
  status          ENUM('pending','active','paused','closed','rejected') NOT NULL DEFAULT 'pending',
  -- 공개
  alias           VARCHAR(40)  NOT NULL,
  category        VARCHAR(16)  NOT NULL,
  convertible_to  JSON         NOT NULL,
  years           SMALLINT UNSIGNED NOT NULL,
  area            VARCHAR(20)  NOT NULL,
  area_detail     VARCHAR(60)  NOT NULL,
  revenue_band    VARCHAR(40)  NOT NULL,
  modes           JSON         NOT NULL,
  transfer_min    INT UNSIGNED NOT NULL,
  transfer_max    INT UNSIGNED NOT NULL,
  handover_when   VARCHAR(4)   NOT NULL,
  owner_note      VARCHAR(200) NOT NULL,
  reason          TEXT         NOT NULL,
  assets          JSON         NOT NULL,
  allowed_use     VARCHAR(200) NOT NULL,
  place           JSON         NULL,
  verification    JSON         NOT NULL,
  -- 비공개
  revenue         JSON         NOT NULL,
  deposit         INT UNSIGNED NULL,
  monthly_rent    INT UNSIGNED NULL,
  landlord_state  VARCHAR(10)  NOT NULL,
  landlord_note   VARCHAR(300) NOT NULL,
  revenue_docs    VARCHAR(8)   NOT NULL,
  -- 운영
  featured_until  DATETIME(3)  NULL,
  view_count      INT UNSIGNED NOT NULL DEFAULT 0,
  reject_reason   VARCHAR(300) NULL,
  approved_at     DATETIME(3)  NULL,
  created_at      DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at      DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  KEY ix_listings_status (status, featured_until),
  KEY ix_listings_owner (owner_id),
  CONSTRAINT fk_listings_owner FOREIGN KEY (owner_id) REFERENCES users(id)
) DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE conversations (
  id               INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  listing_id       INT UNSIGNED NOT NULL,
  seeker_id        INT UNSIGNED NOT NULL,
  owner_id         INT UNSIGNED NOT NULL,
  stage            ENUM('inquiry','disclosed','trial','contract','done','cancelled') NOT NULL DEFAULT 'inquiry',
  deal_price       INT UNSIGNED NULL,
  disclosed_at     DATETIME(3)  NULL,
  seeker_read_id   BIGINT UNSIGNED NOT NULL DEFAULT 0,
  owner_read_id    BIGINT UNSIGNED NOT NULL DEFAULT 0,
  last_message_at  DATETIME(3)  NULL,
  created_at       DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at       DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  UNIQUE KEY uq_conv_listing_seeker (listing_id, seeker_id),
  KEY ix_conv_seeker (seeker_id, last_message_at),
  KEY ix_conv_owner (owner_id, last_message_at),
  CONSTRAINT fk_conv_listing FOREIGN KEY (listing_id) REFERENCES listings(id),
  CONSTRAINT fk_conv_seeker FOREIGN KEY (seeker_id) REFERENCES users(id),
  CONSTRAINT fk_conv_owner FOREIGN KEY (owner_id) REFERENCES users(id)
) DEFAULT CHARSET=utf8mb4;

CREATE TABLE messages (
  id               BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  conversation_id  INT UNSIGNED NOT NULL,
  sender_id        INT UNSIGNED NULL,
  kind             ENUM('text','system') NOT NULL DEFAULT 'text',
  body             TEXT         NOT NULL,
  created_at       DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  KEY ix_messages_conv (conversation_id, id),
  CONSTRAINT fk_messages_conv FOREIGN KEY (conversation_id) REFERENCES conversations(id),
  CONSTRAINT fk_messages_sender FOREIGN KEY (sender_id) REFERENCES users(id)
) DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- 상위 노출 광고 신청. 결제는 아직 없고, 관리자가 입금을 확인하면 active가 돼요.
CREATE TABLE ad_orders (
  id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  listing_id    INT UNSIGNED NOT NULL,
  owner_id      INT UNSIGNED NOT NULL,
  plan          VARCHAR(8)   NOT NULL,
  days          SMALLINT UNSIGNED NOT NULL,
  amount_won    INT UNSIGNED NOT NULL,
  status        ENUM('requested','active','expired','cancelled') NOT NULL DEFAULT 'requested',
  memo          VARCHAR(200) NULL,
  requested_at  DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  confirmed_at  DATETIME(3)  NULL,
  starts_at     DATETIME(3)  NULL,
  ends_at       DATETIME(3)  NULL,
  KEY ix_ads_status (status),
  KEY ix_ads_listing (listing_id),
  CONSTRAINT fk_ads_listing FOREIGN KEY (listing_id) REFERENCES listings(id),
  CONSTRAINT fk_ads_owner FOREIGN KEY (owner_id) REFERENCES users(id)
) DEFAULT CHARSET=utf8mb4;

-- 이어받기 성사 때 생기는 중개료. 쪽(사장님/청년)마다 한 줄.
CREATE TABLE fee_records (
  id               INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  conversation_id  INT UNSIGNED NOT NULL,
  listing_id       INT UNSIGNED NOT NULL,
  payer            ENUM('owner','seeker') NOT NULL,
  payer_id         INT UNSIGNED NOT NULL,
  deal_price       INT UNSIGNED NOT NULL,
  rate_percent     DECIMAL(5,2) NOT NULL,
  amount_won       INT UNSIGNED NOT NULL,
  status           ENUM('pending','invoiced','paid','waived') NOT NULL DEFAULT 'pending',
  memo             VARCHAR(200) NULL,
  created_at       DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at       DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  paid_at          DATETIME(3)  NULL,
  UNIQUE KEY uq_fee_conv_payer (conversation_id, payer),
  KEY ix_fee_status (status),
  CONSTRAINT fk_fee_conv FOREIGN KEY (conversation_id) REFERENCES conversations(id),
  CONSTRAINT fk_fee_listing FOREIGN KEY (listing_id) REFERENCES listings(id),
  CONSTRAINT fk_fee_payer FOREIGN KEY (payer_id) REFERENCES users(id)
) DEFAULT CHARSET=utf8mb4;

-- 화면 클릭 기록(이름 없는 행동 기록). 사업 검증 지표용.
CREATE TABLE track_events (
  id          BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  event       VARCHAR(40)  NOT NULL,
  payload     JSON         NULL,
  user_id     INT UNSIGNED NULL,
  created_at  DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  KEY ix_track_event (event, created_at)
) DEFAULT CHARSET=utf8mb4;
