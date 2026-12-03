"""Track resumable per-episode operator imports."""
from alembic import op
import sqlalchemy as sa

revision = 'fa123001abcd'
down_revision = 'a3c9f1e28b70'
branch_labels = None
depends_on = None


def upgrade():
    op.create_table('episode_import_jobs',
        sa.Column('id', sa.Integer, primary_key=True),
        sa.Column('episode_id', sa.BigInteger, sa.ForeignKey('episodes.id', ondelete='CASCADE'), nullable=False, unique=True),
        sa.Column('source_id', sa.String(11), nullable=False), sa.Column('actor_id', sa.Integer, nullable=False),
        sa.Column('stage', sa.String(24), nullable=False), sa.Column('error', sa.Text, nullable=False),
        sa.Column('video_id', sa.String(64), nullable=False), sa.Column('subtitle', sa.String(64), nullable=False),
        sa.Column('next_run', sa.Integer, nullable=False))


def downgrade():
    op.drop_table('episode_import_jobs')
