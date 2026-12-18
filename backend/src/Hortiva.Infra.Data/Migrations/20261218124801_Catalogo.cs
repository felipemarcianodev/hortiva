using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

#pragma warning disable CA1814 // Prefer jagged arrays over multidimensional

namespace Hortiva.Infra.Data.Migrations
{
    /// <inheritdoc />
    public partial class Catalogo : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "itens_catalogo",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    chave = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    nome = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    unidade = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_itens_catalogo", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "lojas",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    nome = table.Column<string>(type: "character varying(60)", maxLength: 60, nullable: false),
                    ordem = table.Column<int>(type: "integer", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_lojas", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "precos",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    item_id = table.Column<Guid>(type: "uuid", nullable: false),
                    loja_id = table.Column<Guid>(type: "uuid", nullable: false),
                    valor = table.Column<decimal>(type: "numeric(12,2)", nullable: false),
                    atualizado_em = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_precos", x => x.id);
                    table.ForeignKey(
                        name: "fk_precos_itens_catalogo_item_id",
                        column: x => x.item_id,
                        principalTable: "itens_catalogo",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "fk_precos_lojas_loja_id",
                        column: x => x.loja_id,
                        principalTable: "lojas",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.InsertData(
                table: "lojas",
                columns: new[] { "id", "nome", "ordem" },
                values: new object[,]
                {
                    { new Guid("a1b2c3d4-0001-4000-8000-000000000001"), "Loja 1", 1 },
                    { new Guid("a1b2c3d4-0001-4000-8000-000000000002"), "Loja 2", 2 },
                    { new Guid("a1b2c3d4-0001-4000-8000-000000000003"), "Loja 3", 3 }
                });

            migrationBuilder.CreateIndex(
                name: "ix_itens_catalogo_chave",
                table: "itens_catalogo",
                column: "chave",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_lojas_ordem",
                table: "lojas",
                column: "ordem",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_precos_item_id_loja_id",
                table: "precos",
                columns: new[] { "item_id", "loja_id" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_precos_loja_id",
                table: "precos",
                column: "loja_id");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "precos");

            migrationBuilder.DropTable(
                name: "itens_catalogo");

            migrationBuilder.DropTable(
                name: "lojas");
        }
    }
}
