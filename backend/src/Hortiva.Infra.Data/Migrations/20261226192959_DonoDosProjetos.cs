using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Hortiva.Infra.Data.Migrations
{
    /// <inheritdoc />
    public partial class DonoDosProjetos : Migration
    {
        private const string IdDoDono = "b6a1f0c2-7d3e-4c58-9a41-2f8e5d7c1a90";

        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // Até aqui o Hortiva tinha uma pessoa só: o que já existe passa a ser do usuário de ID fixo do realm do Keycloak.
            migrationBuilder.AddColumn<Guid>(name: "dono_id", table: "tokens_de_agente", type: "uuid", nullable: true);
            migrationBuilder.Sql($"UPDATE projetos SET dono_id = '{IdDoDono}' WHERE dono_id IS NULL;");
            migrationBuilder.Sql($"UPDATE tokens_de_agente SET dono_id = '{IdDoDono}';");
            migrationBuilder.Sql("ALTER TABLE projetos ALTER COLUMN dono_id SET NOT NULL;");
            migrationBuilder.Sql("ALTER TABLE tokens_de_agente ALTER COLUMN dono_id SET NOT NULL;");

            migrationBuilder.CreateIndex(
                name: "ix_tokens_de_agente_dono_id",
                table: "tokens_de_agente",
                column: "dono_id");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "ix_tokens_de_agente_dono_id",
                table: "tokens_de_agente");

            migrationBuilder.DropColumn(
                name: "dono_id",
                table: "tokens_de_agente");

            migrationBuilder.AlterColumn<Guid>(
                name: "dono_id",
                table: "projetos",
                type: "uuid",
                nullable: true,
                oldClrType: typeof(Guid),
                oldType: "uuid");
        }
    }
}
