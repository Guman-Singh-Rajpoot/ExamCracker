"""Management command to sync real knowledge questions and current affairs."""
from django.core.management.base import BaseCommand

from core.services_sync import sync_opentdb_questions, sync_rss_current_affairs


class Command(BaseCommand):
    help = "Fetch real knowledge questions (OpenTDB) and current affairs (RSS feeds)."

    def add_arguments(self, parser):
        parser.add_argument("--questions", type=int, default=20, help="Number of questions to fetch from OpenTDB")
        parser.add_argument("--news", type=int, default=10, help="Number of news items per RSS feed")

    def handle(self, *args, **options):
        q_count = sync_opentdb_questions(amount=options["questions"])
        n_count = sync_rss_current_affairs(limit_per_feed=options["news"])
        self.stdout.write(
            self.style.SUCCESS(
                f"Synced {q_count} real knowledge questions and {n_count} real current affairs items."
            )
        )
