from django.db import migrations, models
from django.db.models import Count


def deduplicate_odds_rows(apps, schema_editor):
    OddsBookmaker = apps.get_model("predictions", "OddsBookmaker")
    OddsUpdate = apps.get_model("predictions", "OddsUpdate")
    alias = schema_editor.connection.alias

    duplicate_keys = list(
        OddsBookmaker.objects.using(alias)
        .values("match_id", "bookmaker_name", "market_type", "source_kind")
        .annotate(row_count=Count("id"))
        .filter(row_count__gt=1)
    )
    for key in duplicate_keys:
        rows = list(
            OddsBookmaker.objects.using(alias)
            .filter(
                match_id=key["match_id"],
                bookmaker_name=key["bookmaker_name"],
                market_type=key["market_type"],
                source_kind=key["source_kind"],
            )
            .order_by("-last_updated", "-pk")
        )
        keeper, duplicates = rows[0], rows[1:]
        for duplicate in duplicates:
            # Preserve each duplicate's current prices as a historical point,
            # then attach its existing history to the canonical row.
            snapshot = OddsUpdate.objects.using(alias).create(
                bookmaker_odds_id=keeper.pk,
                source_kind=duplicate.source_kind,
                home_win_odds=duplicate.home_win_odds,
                draw_odds=duplicate.draw_odds,
                away_win_odds=duplicate.away_win_odds,
                over_odds=duplicate.over_odds,
                under_odds=duplicate.under_odds,
                btts_yes_odds=duplicate.btts_yes_odds,
                btts_no_odds=duplicate.btts_no_odds,
            )
            OddsUpdate.objects.using(alias).filter(bookmaker_odds_id=duplicate.pk).exclude(pk=snapshot.pk).update(
                bookmaker_odds_id=keeper.pk
            )
            snapshot.timestamp = duplicate.last_updated
            snapshot.save(using=alias, update_fields=["timestamp"])
            duplicate.delete(using=alias)


class Migration(migrations.Migration):
    dependencies = [
        ("predictions", "0017_match_neutral_venue"),
    ]

    operations = [
        migrations.AddField(
            model_name="oddsbookmaker",
            name="source_kind",
            field=models.CharField(
                choices=[
                    ("UNKNOWN", "Unknown / legacy source"),
                    ("MARKET_AVERAGE", "Market average"),
                    ("BET365", "Bet365"),
                ],
                default="UNKNOWN",
                max_length=20,
            ),
        ),
        migrations.AddField(
            model_name="oddsupdate",
            name="source_kind",
            field=models.CharField(
                choices=[
                    ("UNKNOWN", "Unknown / legacy source"),
                    ("MARKET_AVERAGE", "Market average"),
                    ("BET365", "Bet365"),
                ],
                default="UNKNOWN",
                max_length=20,
            ),
        ),
        migrations.RunPython(deduplicate_odds_rows, migrations.RunPython.noop),
        migrations.AddConstraint(
            model_name="oddsbookmaker",
            constraint=models.UniqueConstraint(
                fields=("match", "bookmaker_name", "market_type", "source_kind"),
                name="uniq_odds_match_provider_market",
            ),
        ),
    ]

