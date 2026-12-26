using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Hortiva.Infra.Data.Migrations
{
    /// <inheritdoc />
    public partial class Lembretes : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "configuracao_de_email",
                columns: table => new
                {
                    id = table.Column<int>(type: "integer", nullable: false),
                    servidor = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    porta = table.Column<int>(type: "integer", nullable: false),
                    conexao_segura = table.Column<bool>(type: "boolean", nullable: false),
                    usuario = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: true),
                    senha_cifrada = table.Column<string>(type: "character varying(4000)", maxLength: 4000, nullable: true),
                    remetente = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    nome_do_remetente = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: true),
                    destinatario = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    atualizado_em = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_configuracao_de_email", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "lembretes",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    projeto_id = table.Column<Guid>(type: "uuid", nullable: false),
                    texto = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: false),
                    do_passo = table.Column<bool>(type: "boolean", nullable: false),
                    quando = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    estado = table.Column<int>(type: "integer", nullable: false),
                    tentativas = table.Column<int>(type: "integer", nullable: false),
                    proxima_tentativa_em = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    reservado_em = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    enviado_em = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    erro = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: true),
                    criado_em = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_lembretes", x => x.id);
                    table.ForeignKey(
                        name: "fk_lembretes_projetos_projeto_id",
                        column: x => x.projeto_id,
                        principalTable: "projetos",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "ix_lembretes_estado_proxima_tentativa_em",
                table: "lembretes",
                columns: new[] { "estado", "proxima_tentativa_em" });

            migrationBuilder.CreateIndex(
                name: "ix_lembretes_projeto_id",
                table: "lembretes",
                column: "projeto_id");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "configuracao_de_email");

            migrationBuilder.DropTable(
                name: "lembretes");
        }
    }
}
