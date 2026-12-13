from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("predictions", "0018_odds_source_and_uniqueness"),
    ]

    operations = [
        migrations.AddField(
            model_name="match",
            name="regular_time_home_score",
            field=models.PositiveSmallIntegerField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name="match",
            name="regular_time_away_score",
            field=models.PositiveSmallIntegerField(blank=True, null=True),
        ),
    ]
