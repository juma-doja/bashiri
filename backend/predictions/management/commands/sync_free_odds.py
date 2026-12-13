"""python manage.py sync_free_odds — pull free market odds now."""
from django.core.management.base import BaseCommand

from predictions.free_odds_service import sync_free_odds


class Command(BaseCommand):
    help = "Download free pre-match market odds (football-data.co.uk) and attach them to upcoming matches."

    def handle(self, *args, **options):
        summary = sync_free_odds()
        self.stdout.write(self.style.SUCCESS(
            f"Rows: {summary['rows']} | matched: {summary['matched']} "
            f"(new {summary['created']}, changed {summary['updated']}, "
            f"unchanged {summary['unchanged']}) | "
            f"unmatched: {len(summary['unmatched'])} {summary['unmatched_reasons']}"
        ))
        for line in summary["unmatched"][:30]:
            self.stdout.write(f"  - {line}")
