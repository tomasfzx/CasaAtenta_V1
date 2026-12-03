DROP DATABASE IF EXISTS casaatenta;
CREATE DATABASE casaatenta CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE casaatenta;

CREATE TABLE utilizadores (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  nome        VARCHAR(100) NOT NULL,
  email       VARCHAR(150) NOT NULL UNIQUE,
  senha_hash  VARCHAR(255) NOT NULL,
  criado_em   DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE casas (
  id                VARCHAR(30) PRIMARY KEY,
  dono_id           INT NULL,
  nome              VARCHAR(100) NOT NULL,
  tratamento        VARCHAR(60) NOT NULL,
  idade             INT NULL,
  localidade        VARCHAR(80) NULL,
  codigo_kit        VARCHAR(12) NOT NULL UNIQUE,
  demo              TINYINT(1) DEFAULT 0,
  semente           INT NOT NULL,
  perfil            TEXT NULL,
  consentimento_em  DATETIME NULL,
  criada_em         DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (dono_id) REFERENCES utilizadores(id) ON DELETE SET NULL
);

CREATE TABLE contactos (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  casa_id    VARCHAR(30) NOT NULL,
  nome       VARCHAR(100) NOT NULL,
  email      VARCHAR(150) NOT NULL,
  relacao    VARCHAR(30) NOT NULL,
  nivel      TINYINT NOT NULL,
  permissao  VARCHAR(10) NOT NULL,
  canais     VARCHAR(30) NOT NULL,
  ativo      TINYINT(1) DEFAULT 1,
  FOREIGN KEY (casa_id) REFERENCES casas(id) ON DELETE CASCADE
);

CREATE TABLE alertas (
  id             INT AUTO_INCREMENT PRIMARY KEY,
  casa_id        VARCHAR(30) NOT NULL,
  codigo         VARCHAR(40) NOT NULL,
  tipo           VARCHAR(30) NOT NULL,
  gravidade      VARCHAR(10) NOT NULL,
  aprendizagem   TINYINT(1) DEFAULT 0,
  data_hora      DATETIME NOT NULL,
  estado         VARCHAR(10) DEFAULT 'novo',
  visto_por      VARCHAR(100) NULL,
  resolvido_por  VARCHAR(100) NULL,
  atualizado_em  DATETIME NULL,
  UNIQUE (casa_id, codigo),
  FOREIGN KEY (casa_id) REFERENCES casas(id) ON DELETE CASCADE
);

CREATE TABLE registo_acessos (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  casa_id     VARCHAR(30) NOT NULL,
  utilizador  VARCHAR(100) NOT NULL,
  acao        VARCHAR(30) NOT NULL,
  detalhe     VARCHAR(150) DEFAULT '',
  data_hora   DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (casa_id) REFERENCES casas(id) ON DELETE CASCADE
);

CREATE TABLE mensagens (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  nome       VARCHAR(100) NOT NULL,
  email      VARCHAR(150) NOT NULL,
  tipo       VARCHAR(30) NOT NULL,
  texto      TEXT NOT NULL,
  enviada_em DATETIME DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO utilizadores (nome, email, senha_hash) VALUES
  ('Ana Ferreira',     'ana@casaatenta.pt',  '$2y$10$gBMxzyUX5mEQ1wVZWPSQ.OWjyUQj0yXmtCSLFV0B/Rr2xcpTni4oG'),
  ('Rui Costa',        'rui@casaatenta.pt',  '$2y$10$hEsV8YL8ZByue/12ouoxOuafFVloEedkDJcfKfpY9y3mc2o0Fttn2'),
  ('IPSS Santa Maria', 'ipss@casaatenta.pt', '$2y$10$FAiqvgkN7rZrCRh7WLqzMuPe2staLGMH3Iv3wQHBG3CQaSMuzUKpi');

INSERT INTO casas (id, dono_id, nome, tratamento, idade, localidade, codigo_kit, demo, semente, consentimento_em) VALUES
  ('casa01', 1, 'Maria Ferreira', 'D. Maria', 82, 'Viseu', 'CA-DEMO-01', 1, 2026, NOW());

INSERT INTO contactos (casa_id, nome, email, relacao, nivel, permissao, canais) VALUES
  ('casa01', 'Ana Ferreira',     'ana@casaatenta.pt',  'rel.filha',   1, 'tudo',    'push,sms,email'),
  ('casa01', 'Rui Costa',        'rui@casaatenta.pt',  'rel.vizinho', 2, 'alertas', 'push,sms'),
  ('casa01', 'IPSS Santa Maria', 'ipss@casaatenta.pt', 'rel.ipss',    3, 'alertas', 'sms,email');
