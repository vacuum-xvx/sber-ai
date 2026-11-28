"""Add account-owned courses and topic dialogues."""

import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import JSONB

from alembic import op

revision = "0003_personal_learning"
down_revision = "0002_auth"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "personal_courses",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column(
            "owner_id",
            sa.Uuid(),
            sa.ForeignKey("users.user_id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("subject", sa.String(16), nullable=False),
        sa.Column("title", sa.String(120), nullable=False),
        sa.Column("topics", JSONB(), nullable=False),
        sa.Column("revision", sa.Integer(), nullable=False),
    )
    op.create_index(
        "ix_personal_courses_owner_subject", "personal_courses", ["owner_id", "subject"]
    )
    op.create_table(
        "topic_dialogues",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column(
            "owner_id",
            sa.Uuid(),
            sa.ForeignKey("users.user_id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "course_id",
            sa.Uuid(),
            sa.ForeignKey("personal_courses.id", ondelete="SET NULL"),
        ),
        sa.Column("subject", sa.String(16), nullable=False),
        sa.Column("title", sa.String(120), nullable=False),
        sa.Column("start_key", sa.Uuid(), nullable=False),
        sa.Column("start_fingerprint", sa.String(64), nullable=False),
        sa.Column("context", JSONB(), nullable=False),
        sa.Column("messages", JSONB(), nullable=False),
        sa.Column("turn_receipts", JSONB(), nullable=False),
        sa.Column("revision", sa.Integer(), nullable=False),
        sa.UniqueConstraint(
            "owner_id", "start_key", name="uq_topic_dialogues_owner_start"
        ),
    )
    op.create_index(
        "ix_topic_dialogues_owner_subject", "topic_dialogues", ["owner_id", "subject"]
    )


def downgrade() -> None:
    op.drop_table("topic_dialogues")
    op.drop_table("personal_courses")
