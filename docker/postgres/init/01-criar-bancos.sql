-- O PostgreSQL roda este arquivo sozinho, só na primeira subida, com o volume vazio.
-- O banco hortiva vem do POSTGRES_DB; aqui nasce o do Keycloak (ADR-009).
CREATE DATABASE keycloak;
GRANT ALL PRIVILEGES ON DATABASE keycloak TO hortiva;
