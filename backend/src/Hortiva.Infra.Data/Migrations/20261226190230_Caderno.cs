using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace Hortiva.Infra.Data.Migrations
{
    /// <inheritdoc />
    public partial class Caderno : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "cadernos",
                columns: table => new
                {
                    projeto_id = table.Column<Guid>(type: "uuid", nullable: false),
                    situacao = table.Column<int>(type: "integer", nullable: false),
                    passo_texto = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: true),
                    passo_data = table.Column<DateOnly>(type: "date", nullable: true),
                    revisao = table.Column<int>(type: "integer", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_cadernos", x => x.projeto_id);
                    table.ForeignKey(
                        name: "fk_cadernos_projetos_projeto_id",
                        column: x => x.projeto_id,
                        principalTable: "projetos",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "registros_do_caderno",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    projeto_id = table.Column<Guid>(type: "uuid", nullable: false),
                    ordem = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityAlwaysColumn),
                    tipo = table.Column<int>(type: "integer", nullable: false),
                    texto = table.Column<string>(type: "character varying(4000)", maxLength: 4000, nullable: true),
                    motivo = table.Column<string>(type: "character varying(2000)", maxLength: 2000, nullable: true),
                    url = table.Column<string>(type: "character varying(2000)", maxLength: 2000, nullable: true),
                    situacao_anterior = table.Column<int>(type: "integer", nullable: true),
                    situacao_nova = table.Column<int>(type: "integer", nullable: true),
                    passo_anterior = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: true),
                    data_anterior = table.Column<DateOnly>(type: "date", nullable: true),
                    passo_novo = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: true),
                    data_nova = table.Column<DateOnly>(type: "date", nullable: true),
                    origem = table.Column<int>(type: "integer", nullable: false),
                    origem_nome = table.Column<string>(type: "character varying(60)", maxLength: 60, nullable: true),
                    criado_em = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    desfeito_em = table.Column<DateTime>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_registros_do_caderno", x => x.id);
                    table.ForeignKey(
                        name: "fk_registros_do_caderno_projetos_projeto_id",
                        column: x => x.projeto_id,
                        principalTable: "projetos",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "ix_registros_do_caderno_projeto_id_ordem",
                table: "registros_do_caderno",
                columns: new[] { "projeto_id", "ordem" });

            // Os projetos que já existiam ganham um caderno vazio, na situação "ativo" (2).
            migrationBuilder.Sql("INSERT INTO cadernos (projeto_id, situacao, revisao) SELECT id, 2, 1 FROM projetos;");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "cadernos");

            migrationBuilder.DropTable(
                name: "registros_do_caderno");
        }
    }
}
