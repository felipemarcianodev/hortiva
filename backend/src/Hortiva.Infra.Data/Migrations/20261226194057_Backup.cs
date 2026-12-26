using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Hortiva.Infra.Data.Migrations
{
    /// <inheritdoc />
    public partial class Backup : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "configuracao_de_backup",
                columns: table => new
                {
                    id = table.Column<int>(type: "integer", nullable: false),
                    ligado = table.Column<bool>(type: "boolean", nullable: false),
                    horario = table.Column<string>(type: "character varying(5)", maxLength: 5, nullable: false),
                    endereco = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    bucket = table.Column<string>(type: "character varying(63)", maxLength: 63, nullable: false),
                    chave_id = table.Column<string>(type: "character varying(128)", maxLength: 128, nullable: false),
                    chave_cifrada = table.Column<string>(type: "character varying(4000)", maxLength: 4000, nullable: false),
                    senha_cifrada = table.Column<string>(type: "character varying(4000)", maxLength: 4000, nullable: false),
                    criado_em = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    atualizado_em = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_configuracao_de_backup", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "execucoes_de_backup",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    origem = table.Column<int>(type: "integer", nullable: false),
                    estado = table.Column<int>(type: "integer", nullable: false),
                    criada_em = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    terminada_em = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    copia_id = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: true),
                    bytes_novos = table.Column<long>(type: "bigint", nullable: true),
                    bytes_totais = table.Column<long>(type: "bigint", nullable: true),
                    motivo = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_execucoes_de_backup", x => x.id);
                });

            migrationBuilder.CreateIndex(
                name: "ix_execucoes_de_backup_criada_em",
                table: "execucoes_de_backup",
                column: "criada_em");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "configuracao_de_backup");

            migrationBuilder.DropTable(
                name: "execucoes_de_backup");
        }
    }
}
