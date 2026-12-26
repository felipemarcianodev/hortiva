using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace Hortiva.Infra.Data.Migrations
{
    /// <inheritdoc />
    public partial class Agentes : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "tokens_de_agente",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    nome = table.Column<string>(type: "character varying(60)", maxLength: 60, nullable: false),
                    hash = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    prefixo = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    escopo = table.Column<int>(type: "integer", nullable: false),
                    criado_em = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    expira_em = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    ultimo_uso_em = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    revogado_em = table.Column<DateTime>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_tokens_de_agente", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "chamadas_de_agente",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    token_id = table.Column<Guid>(type: "uuid", nullable: false),
                    token_nome = table.Column<string>(type: "character varying(60)", maxLength: 60, nullable: false),
                    ferramenta = table.Column<string>(type: "character varying(60)", maxLength: 60, nullable: false),
                    projeto_id = table.Column<Guid>(type: "uuid", nullable: true),
                    sucesso = table.Column<bool>(type: "boolean", nullable: false),
                    mensagem = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: true),
                    duracao_ms = table.Column<int>(type: "integer", nullable: false),
                    criado_em = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_chamadas_de_agente", x => x.id);
                    table.ForeignKey(
                        name: "fk_chamadas_de_agente_tokens_de_agente_token_id",
                        column: x => x.token_id,
                        principalTable: "tokens_de_agente",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "ix_chamadas_de_agente_token_id_criado_em",
                table: "chamadas_de_agente",
                columns: new[] { "token_id", "criado_em" });

            migrationBuilder.CreateIndex(
                name: "ix_tokens_de_agente_hash",
                table: "tokens_de_agente",
                column: "hash",
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "chamadas_de_agente");

            migrationBuilder.DropTable(
                name: "tokens_de_agente");
        }
    }
}
