"""Store provider accounts, browser logins, and learning session ownership."""

import sqlalchemy as sa

from alembic import op

revision = "0002_auth"
down_revision = "0001_initial"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "users",
        sa.Column("user_id", sa.Uuid(), primary_key=True),
        sa.Column("provider", sa.String(16), nullable=False),
        sa.Column("issuer", sa.String(255), nullable=False),
        sa.Column("subject", sa.String(255), nullable=False),
        sa.UniqueConstraint("provider", "issuer", "subject", name="uq_users_identity"),
    )
    op.create_table(
        "login_attempts",
        sa.Column("state_hash", sa.String(64), primary_key=True),
        sa.Column("browser_hash", sa.String(64), nullable=False),
        sa.Column("provider", sa.String(16), nullable=False),
        sa.Column("verifier", sa.String(128), nullable=False),
        sa.Column("nonce", sa.String(64)),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_login_attempts_expires_at", "login_attempts", ["expires_at"])
    op.create_table(
        "login_sessions",
        sa.Column("token_hash", sa.String(64), primary_key=True),
        sa.Column(
            "user_id",
            sa.Uuid(),
            sa.ForeignKey("users.user_id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_login_sessions_expires_at", "login_sessions", ["expires_at"])
    op.add_column("sessions", sa.Column("owner_id", sa.Uuid()))
    op.create_foreign_key(
        "fk_sessions_owner", "sessions", "users", ["owner_id"], ["user_id"]
    )


def downgrade() -> None:
    # Preserve ownership on rollback by refusing to reopen private sessions as guest sessions.
    op.execute("""
        DO $$ BEGIN
            IF EXISTS (SELECT 1 FROM sessions WHERE owner_id IS NOT NULL) THEN
                RAISE EXCEPTION 'Cannot downgrade while private learning sessions exist';
            END IF;
        END $$;
    """)
    op.drop_constraint("fk_sessions_owner", "sessions", type_="foreignkey")
    op.drop_column("sessions", "owner_id")
    op.drop_table("login_sessions")
    op.drop_table("login_attempts")
    op.drop_table("users")
